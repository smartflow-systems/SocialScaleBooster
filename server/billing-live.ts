import Stripe from "stripe";
import { stripe } from "./stripe";
import { storage } from "./storage";

/**
 * Live-user billing (Step 6): applies Stripe subscription state to the live
 * `users` table.
 *
 * Subscriptions created by the simple checkout carry `metadata.userId`
 * (set via `subscription_data.metadata` at checkout creation). Those events
 * are handled here; organisation-keyed subscriptions (metadata.organizationId,
 * no userId) are handled by the org handlers in ./stripe and never reach this
 * module.
 *
 * Every function here is state-setting and idempotent, and none of them
 * throw: a webhook handler that throws makes Stripe retry the delivery for
 * days and can get the endpoint auto-disabled, so failures are logged loudly
 * and swallowed.
 */

/**
 * Derive the plan name from a Stripe price ID using the same env price IDs
 * the checkout uses — one source of truth. Never reuse the org module's
 * getPlanFromPriceId (its map contains prices from a different context).
 */
export function getPlanFromEnvPriceId(
  priceId: string | undefined | null
): "pro" | "agency" | null {
  if (!priceId) return null;
  if (priceId === process.env.STRIPE_PRICE_ID_PRO) return "pro";
  if (priceId === process.env.STRIPE_PRICE_ID_ENTERPRISE) return "agency";
  return null;
}

/**
 * Apply a subscription's current state to its live user:
 * - records the Stripe customer/subscription IDs on the user row,
 * - premium ON while the subscription is active or trialing,
 * - premium OFF for every other status (canceled, past_due, unpaid, ...),
 *   which covers customer.subscription.deleted (status "canceled").
 *
 * No-ops when the subscription carries no usable metadata.userId.
 */
export async function applyUserSubscriptionState(
  subscription: Stripe.Subscription
): Promise<void> {
  const rawUserId = subscription.metadata?.userId;
  const userId = rawUserId ? parseInt(rawUserId, 10) : NaN;
  if (!rawUserId || Number.isNaN(userId)) {
    return; // Not a live-user subscription — the org handlers' job, or noise.
  }

  try {
    const user = await storage.getUser(userId);
    if (!user) {
      console.error(
        `[billing-live] No user ${userId} for subscription ${subscription.id} — skipping state apply`
      );
      return;
    }

    const customerId =
      typeof subscription.customer === "string"
        ? subscription.customer
        : subscription.customer?.id;
    if (customerId) {
      // Records the IDs only — updateUserStripeInfo never touches isPremium
      // on either storage backend (see the MemStorage fix in storage.ts).
      await storage.updateUserStripeInfo(userId, customerId, subscription.id);
    }

    const isPremium =
      subscription.status === "active" || subscription.status === "trialing";
    await storage.updateUserPremiumStatus(userId, isPremium);
  } catch (error) {
    console.error(
      `[billing-live] Failed to apply subscription ${subscription.id} state:`,
      error
    );
  }
}

/**
 * Apply an invoice event to a live user, resolving the user from the stored
 * Stripe IDs (invoice objects carry no subscription metadata).
 *
 * Returns true when the invoice belongs to a live user (handled here, even
 * if the state apply itself failed), false when no live user matches — in
 * which case the caller should fall through to the organisation handlers.
 *
 * Policy (approved 2026-12-28): a failed payment suspends premium
 * immediately; a succeeded payment re-applies the subscription's current
 * status (retrieved from Stripe rather than trusting the invoice's fields).
 */
export async function applyUserInvoiceState(
  invoice: Stripe.Invoice,
  paymentFailed: boolean
): Promise<boolean> {
  const subscriptionId =
    typeof invoice.subscription === "string"
      ? invoice.subscription
      : invoice.subscription?.id;
  if (!subscriptionId) return false;

  let resolvedToLiveUser = false;
  try {
    let user = await storage.getUserByStripeSubscriptionId(subscriptionId);
    if (!user) {
      const customerId =
        typeof invoice.customer === "string"
          ? invoice.customer
          : invoice.customer?.id;
      if (customerId) {
        user = await storage.getUserByStripeCustomerId(customerId);
      }
    }
    if (!user) return false; // Not a live-user invoice — org handlers' job.
    resolvedToLiveUser = true;

    if (paymentFailed) {
      await storage.updateUserPremiumStatus(user.id, false);
      return true;
    }

    const subscription = await stripe.subscriptions.retrieve(subscriptionId);
    await applyUserSubscriptionState(subscription);
    return true;
  } catch (error) {
    console.error(
      `[billing-live] Failed to apply invoice ${invoice.id} state:`,
      error
    );
    return resolvedToLiveUser;
  }
}
