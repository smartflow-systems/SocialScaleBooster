import type { Response, NextFunction } from "express";
import { storage } from "./storage";
import type { AuthRequest } from "./middleware/auth";
import type { User } from "@shared/schema";

/**
 * Daily AI generation limit for the free (Starter) plan.
 *
 * The subscribe page sells Starter as "Up to 3 AI generations/day" and
 * Pro/Agency as "Unlimited AI generations". Premium is a single boolean on
 * the user record, so every non-premium signed-in user gets
 * FREE_DAILY_AI_GENERATION_LIMIT successful generations per day across all
 * of the simple AI endpoints (generate-post, generate-caption,
 * generate-hashtags and /api/boost combined), and premium users are not
 * counted at all.
 *
 * Counts live in the ai_generation_usage table (one row per user per day),
 * so they survive restarts and are shared across instances — this is not
 * an in-memory counter. Only successful generations are counted; see
 * recordAiGeneration.
 */
export const FREE_DAILY_AI_GENERATION_LIMIT = 3;

export interface AiGenerationRequest extends AuthRequest {
  aiGenerationUser?: User;
}

/**
 * The current calendar day in Europe/London as YYYY-MM-DD. SSB is a UK
 * product sold to UK businesses, so the daily limit resets at London
 * midnight rather than UTC midnight.
 */
export function aiUsageDate(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/London",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/**
 * Gate for the AI generation endpoints. Runs after authenticateToken:
 * resolves the user record, lets premium users straight through, and
 * rejects free users who have used up today's allowance with a 429 —
 * in every rejection path the paid provider is never called.
 */
export async function aiGenerationLimit(
  req: AiGenerationRequest,
  res: Response,
  next: NextFunction
) {
  try {
    if (!req.userId) {
      res.status(401).json({ message: "Authentication token required" });
      return;
    }

    // Premium status comes from the user record, not the JWT: a token
    // issued before an upgrade or a cancellation can carry a stale
    // isPremium claim for up to 7 days.
    const user = await storage.getUser(req.userId);
    if (!user) {
      res.status(401).json({ message: "Invalid or expired token" });
      return;
    }
    req.aiGenerationUser = user;

    if (user.isPremium) {
      next();
      return;
    }

    const used = await storage.getAiGenerationCount(user.id, aiUsageDate());
    if (used >= FREE_DAILY_AI_GENERATION_LIMIT) {
      res.status(429).json({
        error: `You've reached your daily limit of ${FREE_DAILY_AI_GENERATION_LIMIT} AI generations on the free plan. Upgrade to Pro for unlimited AI generations.`,
        code: "AI_DAILY_LIMIT_REACHED",
        limit: FREE_DAILY_AI_GENERATION_LIMIT,
        used,
        upgradeUrl: "/subscribe",
      });
      return;
    }

    next();
  } catch (error) {
    // Fail closed: if the limit cannot be checked, the paid provider
    // must not be called.
    console.error("AI generation limit check failed:", error);
    res.status(500).json({ error: "Failed to check AI generation limit" });
  }
}

/**
 * Count one successful generation against the user's daily limit.
 * Handlers call this only after the provider has returned a result, so
 * failed generations never consume the allowance. Premium users are
 * unlimited and are not counted.
 */
export async function recordAiGeneration(req: AiGenerationRequest): Promise<void> {
  const user = req.aiGenerationUser;
  if (!user || user.isPremium) {
    return;
  }
  try {
    await storage.incrementAiGenerationCount(user.id, aiUsageDate());
  } catch (error) {
    // The generation already succeeded; a counting failure must not
    // turn it into a user-facing error.
    console.error("Failed to record AI generation:", error);
  }
}
