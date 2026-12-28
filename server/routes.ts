import type { Express } from "express";
import { createServer, type Server } from "http";
import Stripe from "stripe";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { AnalyticsWebSocketServer, setAnalyticsWS } from "./websocket";
import { storage } from "./storage";
import { insertBotSchema, insertBotTemplateSchema, insertAnalyticsSchema, insertClientSchema, insertSocialAccountSchema, insertScheduledPostSchema, baseInsertScheduledPostSchema, insertDraftSchema, type InsertUser } from "@shared/schema";
import { authenticateToken, optionalAuth, type AuthRequest } from "./middleware/auth";
import { registerAuthRoutes } from "./auth";
import { applyUserSubscriptionState, getPlanFromEnvPriceId } from "./billing-live";
import { encrypt, decrypt, validateEncryption } from "./utils/encryption";
import { formatSafeSocialAccount, getTokenHealth } from "./utils/token-health";
import aiStudioRoutes from "./routes/ai-studio";
import { buildAuthUrl, verifyStateToken, exchangeCodeForToken, getLongLivedToken, getUserInfo, saveMetaAccount, MetaNotConfiguredError, META_CONNECT_UNAVAILABLE_MESSAGE } from "./oauth/meta";
import { generatePost, generateCaption, generateHashtags } from "./services/openai";
import { aiGenerationLimit, recordAiGeneration, type AiGenerationRequest } from "./ai-generation-limit";

// Running count of posts generated via the public /api/boost endpoint
let boostCount = 47_312;

// Rate limiter for public boost endpoint - 5 per minute per IP
const boostLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 5,
  message: { error: "Too many requests. Try again in a minute." },
  standardHeaders: true,
  legacyHeaders: false,
});

// Rate limiter for bot management operations (create, update, delete)
const botActionsLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  message: { error: "Too many bot operations. Please try again later." },
  standardHeaders: true,
  legacyHeaders: false,
});

// Rate limiter for social account operations (more sensitive - involves credentials)
const accountActionsLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  message: { error: "Too many account operations. Please try again later." },
  standardHeaders: true,
  legacyHeaders: false,
});

// Strict rate limiter for admin claim endpoint to prevent brute-force attacks
const adminClaimLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: { error: "Too many admin claim attempts. Please try again later." },
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
});

// Initialize Stripe
let stripe: Stripe | null = null;
if (process.env.STRIPE_SECRET_KEY) {
  stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
}

export async function registerRoutes(app: Express): Promise<Server> {
  app.get("/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.get("/api/boost/count", (_req, res) => {
    res.json({ count: boostCount });
  });

  app.post("/api/boost", boostLimiter, authenticateToken, aiGenerationLimit, async (req: AiGenerationRequest, res) => {
    try {
      if (!process.env.OPENAI_API_KEY) {
        return res.status(500).json({ error: "AI service not configured" });
      }
      const { niche, platform = "instagram", topic } = req.body;
      if (!niche) {
        return res.status(400).json({ error: "niche is required" });
      }
      const result = await generatePost({
        topic: topic || `${niche} business social media post`,
        platform: platform as any,
        tone: "friendly",
        industry: niche,
        targetAudience: `${niche} customers`,
      });
      await recordAiGeneration(req);
      boostCount++;
      res.json({ content: result.content, count: boostCount });
    } catch (error: any) {
      res.status(500).json({ error: error.message || "Failed to generate content" });
    }
  });

  // Register authentication routes
  registerAuthRoutes(app);
  
  // Register AI Studio routes
  app.use("/api/ai", aiStudioRoutes);

  // Simple Stripe checkout — the one live checkout (Step 6: joined to the
  // webhook). Buying requires a signed-in account: the payment is tied to
  // the user through subscription metadata, so the Stripe webhook can apply
  // the plan to the right account. The account's email is used, never an
  // email supplied in the request body.
  app.post("/api/billing/simple/create-checkout", authenticateToken, async (req: AuthRequest, res) => {
    try {
      if (!stripe) {
        return res.status(500).json({ error: "Stripe is not configured" });
      }
      const { plan } = req.body;
      if (!plan || !["pro", "agency"].includes(plan)) {
        return res.status(400).json({ error: "Invalid plan. Choose 'pro' or 'agency'" });
      }

      const userId = req.userId!;
      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }

      const priceId = plan === "pro"
        ? process.env.STRIPE_PRICE_ID_PRO
        : process.env.STRIPE_PRICE_ID_ENTERPRISE;

      if (!priceId) {
        return res.status(500).json({ error: `Stripe price ID not configured for plan: ${plan}` });
      }

      const origin = req.headers.origin || `https://${req.headers.host}`;
      const session = await stripe.checkout.sessions.create({
        payment_method_types: ["card"],
        mode: "subscription",
        line_items: [{ price: priceId, quantity: 1 }],
        // Repeat purchases consolidate on the customer's existing Stripe
        // customer; a first purchase pre-fills the account email instead.
        ...(user.stripeCustomerId
          ? { customer: user.stripeCustomerId }
          : user.email
            ? { customer_email: user.email }
            : {}),
        success_url: `${origin}/checkout?success=true&session_id={CHECKOUT_SESSION_ID}&plan=${plan}`,
        cancel_url: `${origin}/checkout?canceled=true`,
        subscription_data: {
          trial_period_days: 14,
          // Critical: Stripe copies this onto the subscription, and the
          // subscription object is what the webhook receives.
          metadata: { userId: String(userId), plan },
        },
        metadata: { userId: String(userId), plan },
      });

      res.json({ url: session.url });
    } catch (error: any) {
      console.error("Stripe checkout error:", error);
      res.status(500).json({ error: error.message || "Failed to create checkout session" });
    }
  });

  // Verify a completed checkout server-side. The return URL is never
  // trusted: the session is loaded from Stripe and must belong to the
  // signed-in caller before anything is applied or reported.
  app.get("/api/billing/simple/verify-session", authenticateToken, async (req: AuthRequest, res) => {
    try {
      if (!stripe) {
        return res.status(500).json({ error: "Stripe is not configured" });
      }
      const sessionId = req.query.session_id;
      if (typeof sessionId !== "string" || !sessionId) {
        return res.status(400).json({ error: "session_id is required" });
      }

      const session = await stripe.checkout.sessions.retrieve(sessionId);
      if (session.metadata?.userId !== String(req.userId)) {
        return res.status(403).json({ error: "This checkout session does not belong to your account" });
      }

      let subscription: Stripe.Subscription | null = null;
      if (typeof session.subscription === "string" && session.subscription) {
        subscription = await stripe.subscriptions.retrieve(session.subscription);
      } else if (session.subscription) {
        subscription = session.subscription as Stripe.Subscription;
      }

      const subscriptionStatus = subscription?.status ?? null;
      // With a 14-day trial, payment_status is typically
      // "no_payment_required" at return, so the subscription status is the
      // operative check alongside a paid session.
      const verified =
        session.status === "complete" &&
        (session.payment_status === "paid" ||
          subscriptionStatus === "trialing" ||
          subscriptionStatus === "active");

      // Apply the same state the webhook applies, so premium lands on
      // return even if the webhook delivery lags. Both paths write the
      // same state, so order does not matter.
      if (verified && subscription) {
        await applyUserSubscriptionState(subscription);
      }

      res.json({
        verified,
        plan: getPlanFromEnvPriceId(subscription?.items.data[0]?.price.id),
        subscriptionStatus,
      });
    } catch (error: any) {
      console.error("Checkout verification error:", error);
      res.status(500).json({ error: error.message || "Failed to verify checkout session" });
    }
  });

  app.post("/api/ai/simple/generate-post", authenticateToken, aiGenerationLimit, async (req: AiGenerationRequest, res) => {
    try {
      if (!process.env.OPENAI_API_KEY) {
        return res.status(500).json({ error: "OpenAI API key not configured" });
      }
      const { topic, platform, tone, industry, targetAudience } = req.body;
      if (!topic || !platform || !tone) {
        return res.status(400).json({ error: "Missing required fields: topic, platform, tone" });
      }
      const result = await generatePost({ topic, platform, tone, industry, targetAudience });
      await recordAiGeneration(req);
      res.json(result);
    } catch (error: any) {
      console.error("AI generate post error:", error);
      res.status(500).json({ error: error.message || "Failed to generate post" });
    }
  });

  app.post("/api/ai/simple/generate-caption", authenticateToken, aiGenerationLimit, async (req: AiGenerationRequest, res) => {
    try {
      if (!process.env.OPENAI_API_KEY) {
        return res.status(500).json({ error: "OpenAI API key not configured" });
      }
      const { description, platform, tone, maxLength } = req.body;
      if (!description || !platform) {
        return res.status(400).json({ error: "Missing required fields: description, platform" });
      }
      const result = await generateCaption({ description, platform, tone, maxLength });
      await recordAiGeneration(req);
      res.json(result);
    } catch (error: any) {
      console.error("AI generate caption error:", error);
      res.status(500).json({ error: error.message || "Failed to generate caption" });
    }
  });

  app.post("/api/ai/simple/generate-hashtags", authenticateToken, aiGenerationLimit, async (req: AiGenerationRequest, res) => {
    try {
      if (!process.env.OPENAI_API_KEY) {
        return res.status(500).json({ error: "OpenAI API key not configured" });
      }
      const { topic, count, platform, industry } = req.body;
      if (!topic || !count) {
        return res.status(400).json({ error: "Missing required fields: topic, count" });
      }
      const result = await generateHashtags({ topic, count: Number(count), platform, industry });
      await recordAiGeneration(req);
      res.json(result);
    } catch (error: any) {
      console.error("AI generate hashtags error:", error);
      res.status(500).json({ error: error.message || "Failed to generate hashtags" });
    }
  });

  // Server-side rendered landing page for SEO crawlability
  app.get("/landing-ssr", (req, res) => {
    const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>SmartFlow AI - 10x E-Com Sales with AI Bots | Premium Automation Platform</title>
  <meta name="description" content="SmartFlow AI: 10x E-Com Sales with AI Bots. Premium no-code platform for e-commerce automation. Boost revenue, engagement, and conversions across all social platforms." />
  <meta name="keywords" content="SmartFlow AI, e-commerce automation, AI sales bots, social media automation, no-code platform" />
  <meta property="og:title" content="SmartFlow AI - 10x E-Com Sales with AI Bots" />
  <meta property="og:description" content="Premium AI-powered e-commerce automation platform. 10x your sales with intelligent social media bots." />
  <meta property="og:type" content="website" />
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet">
  <style>
    body {
      margin: 0;
      font-family: 'Inter', sans-serif;
      background: #000000;
      color: #FFFFFF;
      line-height: 1.6;
    }
    .hero {
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      text-align: center;
      padding: 2rem;
      background: linear-gradient(135deg, #000000 0%, #1a1a1a 100%);
    }
    .hero h1 {
      font-size: 4rem;
      font-weight: 800;
      margin-bottom: 1.5rem;
      color: #FFD700;
      text-shadow: 0 0 30px rgba(255, 215, 0, 0.5);
    }
    .hero p {
      font-size: 1.5rem;
      margin-bottom: 2rem;
      color: #808080;
      max-width: 600px;
    }
    .cta {
      background: #FFD700;
      color: #000000;
      padding: 1rem 2rem;
      font-size: 1.2rem;
      font-weight: 700;
      border: none;
      border-radius: 8px;
      cursor: pointer;
      box-shadow: 0 0 20px rgba(255, 215, 0, 0.3);
      transition: all 0.3s ease;
    }
    .cta:hover {
      box-shadow: 0 0 30px rgba(255, 215, 0, 0.5);
      transform: translateY(-2px);
    }
    .features {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
      gap: 2rem;
      margin: 4rem 0;
      max-width: 1200px;
    }
    .feature {
      background: #1a1a1a;
      padding: 2rem;
      border-radius: 12px;
      border: 1px solid #3E2723;
      transition: border-color 0.3s ease;
    }
    .feature:hover {
      border-color: #FFD700;
    }
    .feature h3 {
      color: #FFD700;
      font-size: 1.5rem;
      margin-bottom: 1rem;
    }
    @media (max-width: 768px) {
      .hero h1 { font-size: 2.5rem; }
      .hero p { font-size: 1.2rem; }
    }
  </style>
</head>
<body>
  <div class="hero">
    <div>
      <h1>SmartFlow AI: 10x E-Com Sales with AI Bots</h1>
      <p>Premium no-code platform for e-commerce automation. Boost revenue, engagement, and conversions across all social platforms with intelligent AI-powered bots.</p>
      <button class="cta" onclick="window.location.href='/dashboard'">Start Free Trial</button>

      <div class="features">
        <div class="feature">
          <h3>AI-Powered Automation</h3>
          <p>Advanced AI algorithms optimize your social media presence for maximum e-commerce conversions and revenue growth.</p>
        </div>
        <div class="feature">
          <h3>Analytics & ROI Tracking</h3>
          <p>Real-time analytics dashboard with revenue tracking, engagement metrics, and ROI calculations for data-driven decisions.</p>
        </div>
        <div class="feature">
          <h3>E-Commerce Templates</h3>
          <p>Pre-built automation templates specifically designed for e-commerce success across TikTok, Instagram, Facebook, and more.</p>
        </div>
      </div>
    </div>
  </div>
</body>
</html>`;
    res.send(html);
  });

  // ============================================
  // Meta OAuth Routes
  // =================

  // Initiate Meta OAuth — authenticated, redirects to Facebook dialog
  app.get("/api/oauth/meta/connect", authenticateToken, (req: AuthRequest, res) => {
    try {
      const userId = req.userId!;
      const baseUrl = `${req.protocol}://${req.get("host")}`;
      const authUrl = buildAuthUrl(userId, baseUrl);
      res.json({ url: authUrl });
    } catch (error: any) {
      // Keep the real reason in the server log; the customer only ever sees
      // a plain message — never raw configuration detail (e.g. which
      // environment variables are unset).
      console.error("[Meta OAuth] Connect error:", error);
      if (error instanceof MetaNotConfiguredError) {
        return res.status(503).json({ message: META_CONNECT_UNAVAILABLE_MESSAGE });
      }
      res.status(503).json({ message: "Something went wrong while starting the Facebook connection. Please try again later." });
    }
  });

  // Meta OAuth callback — no auth middleware (arrives from Meta redirect)
  app.get("/api/oauth/meta/callback", async (req, res) => {
    const { code, state, error: oauthError, error_description } = req.query as Record<string, string>;

    if (oauthError) {
      console.error("[Meta OAuth] Error from Meta:", oauthError, error_description);
      return res.redirect(`/accounts?oauth_error=${encodeURIComponent(error_description ?? oauthError)}`);
    }

    if (!code || !state) {
      return res.redirect("/accounts?oauth_error=Missing+code+or+state");
    }

    const stateData = verifyStateToken(state);
    if (!stateData) {
      return res.redirect("/accounts?oauth_error=Invalid+or+expired+state+token");
    }

    try {
      const baseUrl = `${req.protocol}://${req.get("host")}`;
      const { accessToken: shortToken } = await exchangeCodeForToken(code, baseUrl);
      const { accessToken, expiresIn } = await getLongLivedToken(shortToken);
      const userInfo = await getUserInfo(accessToken);

      const accounts: Array<{ id: string; name: string; access_token: string }> =
        userInfo.accounts?.data ?? [];

      if (accounts.length === 0) {
        // No pages — save as personal Facebook account
        await saveMetaAccount({
          userId: stateData.userId,
          accessToken,
          expiresIn,
          userInfo,
          platform: "facebook",
        });
      } else {
        // Save each connected page as an account
        for (const page of accounts) {
          await saveMetaAccount({
            userId: stateData.userId,
            accessToken,
            expiresIn,
            userInfo,
            platform: "facebook",
            pageInfo: page,
          });
        }
      }

      res.redirect("/accounts?oauth_success=meta");
    } catch (error: any) {
      console.error("[Meta OAuth] Callback error:", error);
      // As in the connect route: configuration detail stays in the log
      // above; the redirect carries only the plain unavailable message.
      const userMessage = error instanceof MetaNotConfiguredError
        ? META_CONNECT_UNAVAILABLE_MESSAGE
        : error.message;
      res.redirect(`/accounts?oauth_error=${encodeURIComponent(userMessage)}`);
    }
  });

  // Social Account Routes (Multi-Account Support)
  // ============================================

  // Get all social accounts for user
  app.get("/api/social-accounts", authenticateToken, async (req: AuthRequest, res) => {
    try {
      const userId = req.userId!;
      const accounts = await storage.getSocialAccountsByUserId(userId);

      // Don't return encrypted credentials; include computed token health
      const safeAccounts = accounts.map(account => formatSafeSocialAccount(account));

      res.json(safeAccounts);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Get social accounts filtered by platform
  app.get("/api/social-accounts/platform/:platform", authenticateToken, async (req: AuthRequest, res) => {
    try {
      const userId = req.userId!;
      const { platform } = req.params;

      const accounts = await storage.getSocialAccountsByPlatform(userId, platform);

      const safeAccounts = accounts.map(account => formatSafeSocialAccount(account));

      res.json(safeAccounts);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Create a new social account
  app.post("/api/social-accounts", authenticateToken, accountActionsLimiter, async (req: AuthRequest, res) => {
    try {
      const userId = req.userId!;
      const { platform, accountName, accountHandle, apiKey, accessToken, credentialType, metadata } = req.body;

      // Validate required fields
      if (!platform || !accountName) {
        return res.status(400).json({ message: "Platform and account name are required" });
      }

      // Only Facebook Pages can be connected for now. Other platforms are
      // fenced off in the UI; reject them here too so a direct API call
      // cannot create an account the UI forbids.
      if (platform !== "facebook") {
        return res.status(400).json({ message: "Only Facebook Pages can be connected. Other platforms are not yet available." });
      }

      // Get the credential to encrypt
      const credential = apiKey || accessToken;
      if (!credential) {
        return res.status(400).json({ message: "API key or access token is required" });
      }

      // Validate encryption is configured. The check's detail names
      // server configuration, so it stays in the server log — the
      // client gets a plain message.
      const encryptionCheck = validateEncryption();
      if (!encryptionCheck.valid) {
        console.error("[Social Accounts] Encryption not configured:", encryptionCheck.error);
        return res.status(500).json({ message: "Something went wrong while saving that account. Please try again later." });
      }

      // Encrypt the credentials
      const encryptedCredentials = encrypt(credential);

      const accountData = insertSocialAccountSchema.parse({
        userId,
        platform,
        accountName,
        accountHandle: accountHandle || null,
        encryptedCredentials,
        credentialType: credentialType || (apiKey ? "api_key" : "access_token"),
        status: "active",
        metadata: metadata || null
      });

      const account = await storage.createSocialAccount(accountData);

      res.json(formatSafeSocialAccount(account));
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  // Update a social account
  app.put("/api/social-accounts/:id", authenticateToken, accountActionsLimiter, async (req: AuthRequest, res) => {
    try {
      const userId = req.userId!;
      const accountId = parseInt(req.params.id);
      const { accountName, accountHandle, apiKey, accessToken, status, metadata } = req.body;

      // Verify ownership
      const isOwner = await storage.verifySocialAccountOwnership(accountId, userId);
      if (!isOwner) {
        return res.status(403).json({ message: "Not authorized to update this account" });
      }

      const updates: any = {};

      if (accountName) updates.accountName = accountName;
      if (accountHandle !== undefined) updates.accountHandle = accountHandle;
      if (status) updates.status = status;
      if (metadata !== undefined) updates.metadata = metadata;

      // If new credentials provided, encrypt them
      const credential = apiKey || accessToken;
      if (credential) {
        const encryptionCheck = validateEncryption();
        if (!encryptionCheck.valid) {
          return res.status(500).json({ message: "Encryption not configured" });
        }
        updates.encryptedCredentials = encrypt(credential);
        updates.credentialType = apiKey ? "api_key" : "access_token";
      }

      const account = await storage.updateSocialAccount(accountId, updates);

      res.json(formatSafeSocialAccount(account));
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  // Delete a social account
  app.delete("/api/social-accounts/:id", authenticateToken, accountActionsLimiter, async (req: AuthRequest, res) => {
    try {
      const userId = req.userId!;
      const accountId = parseInt(req.params.id);

      // Verify ownership
      const isOwner = await storage.verifySocialAccountOwnership(accountId, userId);
      if (!isOwner) {
        return res.status(403).json({ message: "Not authorized to delete this account" });
      }

      await storage.deleteSocialAccount(accountId);
      res.json({ success: true, message: "Account deleted and bots unlinked" });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  // Verify/test a social account connection
  app.post("/api/social-accounts/:id/verify", authenticateToken, accountActionsLimiter, async (req: AuthRequest, res) => {
    try {
      const userId = req.userId!;
      const accountId = parseInt(req.params.id);

      // Verify ownership
      const isOwner = await storage.verifySocialAccountOwnership(accountId, userId);
      if (!isOwner) {
        return res.status(403).json({ message: "Not authorized to verify this account" });
      }

      const account = await storage.getSocialAccount(accountId);
      if (!account) {
        return res.status(404).json({ message: "Account not found" });
      }

      res.json({
        success: true,
        verified: false,
        demo: true,
        message: "Demo check completed. Live platform verification is not enabled.",
      });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Get bots linked to a social account
  app.get("/api/social-accounts/:id/bots", authenticateToken, async (req: AuthRequest, res) => {
    try {
      const userId = req.userId!;
      const accountId = parseInt(req.params.id);

      // Verify ownership
      const isOwner = await storage.verifySocialAccountOwnership(accountId, userId);
      if (!isOwner) {
        return res.status(403).json({ message: "Not authorized to view this account's bots" });
      }

      const bots = await storage.getBotsBySocialAccountId(accountId);
      res.json(bots);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // ============================================
  // Client Routes
  // ============================================

  app.get("/api/clients", authenticateToken, async (req: AuthRequest, res) => {
    try {
      const userId = req.userId!;
      const clients = await storage.getClientsByUserId(userId);

      const clientsWithStats = await Promise.all(
        clients.map(async (client) => {
          const stats = await storage.getClientStats(client.id);
          return {
            ...client,
            botCount: stats.botCount,
            totalRevenue: stats.totalRevenue
          };
        })
      );

      res.json(clientsWithStats);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/clients/:id", authenticateToken, async (req: AuthRequest, res) => {
    try {
      const id = parseInt(req.params.id);
      const client = await storage.getClient(id);

      if (!client) {
        return res.status(404).json({ message: "Client not found" });
      }

      const stats = await storage.getClientStats(id);
      const bots = await storage.getBotsByClientId(id);

      res.json({
        ...client,
        botCount: stats.botCount,
        totalRevenue: stats.totalRevenue,
        bots
      });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/clients", authenticateToken, async (req: AuthRequest, res) => {
    try {
      const userId = req.userId!;
      const clientData = insertClientSchema.parse({ ...req.body, userId });
      const client = await storage.createClient(clientData);
      res.json(client);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.put("/api/clients/:id", authenticateToken, async (req: AuthRequest, res) => {
    try {
      const id = parseInt(req.params.id);
      const client = await storage.updateClient(id, req.body);
      res.json(client);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.delete("/api/clients/:id", authenticateToken, async (req: AuthRequest, res) => {
    try {
      const id = parseInt(req.params.id);
      await storage.deleteClient(id);
      res.json({ success: true });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.get("/api/clients/:id/bots", authenticateToken, async (req: AuthRequest, res) => {
    try {
      const clientId = parseInt(req.params.id);
      const bots = await storage.getBotsByClientId(clientId);
      res.json(bots);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // ============================================
  // Bot Routes
  // ============================================

  app.get("/api/bots", authenticateToken, async (req: AuthRequest, res) => {
    try {
      const userId = req.userId!;
      const bots = await storage.getBotsByUserId(userId);

      // Include linked social account info
      const botsWithAccounts = await Promise.all(
        bots.map(async (bot) => {
          let socialAccount = null;
          if (bot.socialAccountId) {
            const account = await storage.getSocialAccount(bot.socialAccountId);
            if (account) {
              const tokenHealth = getTokenHealth(account);
              const reconnectRequired = tokenHealth === "expired";
              socialAccount = {
                id: account.id,
                accountName: account.accountName,
                accountHandle: account.accountHandle,
                platform: account.platform,
                status: reconnectRequired ? "needs_reconnect" : account.status,
                tokenHealth,
                reconnectRequired,
              };
            }
          }
          return { ...bot, socialAccount };
        })
      );

      res.json(botsWithAccounts);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/bots/:id/stats", authenticateToken, async (req: AuthRequest, res) => {
    try {
      const botId = parseInt(req.params.id);
      const bot = await storage.getBot(botId);

      if (!bot) {
        return res.status(404).json({ error: "Bot not found" });
      }

      // Honest stats only. Every figure below is aggregated from this
      // bot's own stored analytics rows; fields with no real source
      // (engagement totals, reach, impressions, followers/following, a
      // per-weekday series, top-post content) are reported as zero/empty.
      // This handler used to generate every number at random
      // whenever the bot was active.
      const botAnalytics = await storage.getAnalyticsByBotId(botId);
      const sumBy = (pick: (a: (typeof botAnalytics)[number]) => number) =>
        botAnalytics.reduce((sum, a) => sum + pick(a), 0);
      const totalPosts = sumBy(a => a.posts || 0);
      const totalClicks = sumBy(a => a.clicks || 0);
      const totalConversions = sumBy(a => a.conversions || 0);
      const totalRevenue = sumBy(a => parseFloat(a.revenue || "0"));
      const avgEngagement = botAnalytics.length > 0
        ? sumBy(a => parseFloat(a.engagement || "0")) / botAnalytics.length
        : 0;

      const stats = {
        botId: botId,
        name: bot.name,
        platform: bot.platform,
        status: bot.status,
        createdAt: bot.createdAt,
        totalPosts,
        totalEngagement: 0,
        totalReach: 0,
        conversionRate: totalClicks > 0 ? ((totalConversions / totalClicks) * 100).toFixed(1) : "0.0",
        revenue: totalRevenue.toFixed(2),
        impressions: 0,
        clicks: totalClicks,
        weeklyData: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(day => ({
          day,
          posts: 0,
          engagement: 0,
          revenue: "0.00"
        })),
        topPosts: [] as Array<{ content: string; engagement: number; revenue: string }>,
        platformMetrics: {
          followers: 0,
          following: 0,
          avgEngagementRate: botAnalytics.length > 0 ? avgEngagement.toFixed(1) + "%" : "0%"
        }
      };

      res.json(stats);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/bots", authenticateToken, botActionsLimiter, async (req: AuthRequest, res) => {
    try {
      const userId = req.userId!;
      const user = await storage.getUser(userId);

      // Check bot limit for free users
      if (!user?.isPremium && (user?.botCount || 0) >= 3) {
        return res.status(403).json({ message: "Free plan limited to 3 bots. Upgrade to Pro for unlimited bots." });
      }

      // Validate socialAccountId ownership if provided
      const { socialAccountId } = req.body;
      if (socialAccountId) {
        const isOwner = await storage.verifySocialAccountOwnership(socialAccountId, userId);
        if (!isOwner) {
          return res.status(403).json({ message: "Not authorized to use this social account" });
        }
      }

      const botData = insertBotSchema.parse({ ...req.body, userId });
      const bot = await storage.createBot(botData);
      await storage.incrementUserBotCount(userId);

      // Return with social account info
      let socialAccount = null;
      if (bot.socialAccountId) {
        const account = await storage.getSocialAccount(bot.socialAccountId);
        if (account) {
          const tokenHealth = getTokenHealth(account);
          const reconnectRequired = tokenHealth === "expired";
          socialAccount = {
            id: account.id,
            accountName: account.accountName,
            accountHandle: account.accountHandle,
            platform: account.platform,
            status: reconnectRequired ? "needs_reconnect" : account.status,
            tokenHealth,
            reconnectRequired,
          };
        }
      }

      res.json({ ...bot, socialAccount });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.put("/api/bots/:id", authenticateToken, botActionsLimiter, async (req: AuthRequest, res) => {
    try {
      const userId = req.userId!;
      const id = parseInt(req.params.id);

      // Validate socialAccountId ownership if provided
      const { socialAccountId } = req.body;
      if (socialAccountId) {
        const isOwner = await storage.verifySocialAccountOwnership(socialAccountId, userId);
        if (!isOwner) {
          return res.status(403).json({ message: "Not authorized to use this social account" });
        }
      }

      const bot = await storage.updateBot(id, req.body);
      res.json(bot);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.patch("/api/bots/:id", authenticateToken, botActionsLimiter, async (req: AuthRequest, res) => {
    try {
      const botId = parseInt(req.params.id);
      const { status } = req.body;

      if (!status || !['active', 'paused', 'stopped'].includes(status)) {
        return res.status(400).json({ message: "Invalid status" });
      }

      const bot = await storage.updateBotStatus(botId, status);
      res.json(bot);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.delete("/api/bots/:id", authenticateToken, botActionsLimiter, async (req: AuthRequest, res) => {
    try {
      const id = parseInt(req.params.id);
      const bot = await storage.getBot(id);
      if (bot) {
        await storage.deleteBot(id);
        await storage.decrementUserBotCount(bot.userId);
      }
      res.json({ success: true });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  // ============================================
  // Bot Template Routes
  // ============================================

  app.get("/api/templates", async (req, res) => {
    try {
      const category = req.query.category as string;
      const templates = category
        ? await storage.getBotTemplatesByCategory(category)
        : await storage.getAllBotTemplates();
      res.json(templates);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/templates", authenticateToken, async (req: AuthRequest, res) => {
    try {
      if (!req.user?.isAdmin) {
        return res.status(403).json({ message: "Admin access required" });
      }
      const templateData = insertBotTemplateSchema.parse(req.body);
      const template = await storage.createBotTemplate(templateData);
      res.json(template);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.put("/api/templates/:id", authenticateToken, async (req: AuthRequest, res) => {
    try {
      if (!req.user?.isAdmin) {
        return res.status(403).json({ message: "Admin access required" });
      }
      const id = parseInt(req.params.id);
      if (isNaN(id)) return res.status(400).json({ message: "Invalid template id" });
      const updates = insertBotTemplateSchema.partial().parse(req.body);
      const template = await storage.updateBotTemplate(id, updates);
      res.json(template);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  app.delete("/api/templates/:id", authenticateToken, async (req: AuthRequest, res) => {
    try {
      if (!req.user?.isAdmin) {
        return res.status(403).json({ message: "Admin access required" });
      }
      const id = parseInt(req.params.id);
      if (isNaN(id)) return res.status(400).json({ message: "Invalid template id" });
      await storage.deleteBotTemplate(id);
      res.json({ success: true });
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  // Admin — claim admin status using ADMIN_SECRET env variable
  app.post("/api/admin/claim", adminClaimLimiter, authenticateToken, async (req: AuthRequest, res) => {
    try {
      const adminSecret = process.env.ADMIN_SECRET;
      if (!adminSecret) {
        return res.status(503).json({ message: "Admin secret not configured" });
      }
      const { secret } = req.body;
      if (secret !== adminSecret) {
        return res.status(403).json({ message: "Invalid admin secret" });
      }
      const userId = req.userId!;
      const updatedUser = await storage.updateUser(userId, { isAdmin: true });
      const { generateToken } = await import('./middleware/auth');
      const newToken = generateToken({
        userId: updatedUser.id,
        username: updatedUser.username,
        email: updatedUser.email || "",
        isPremium: updatedUser.isPremium ?? false,
        isAdmin: true,
      });
      res.json({ success: true, message: "Admin access granted", token: newToken });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // ============================================
  // Analytics Routes
  // ============================================

  app.get("/api/analytics", authenticateToken, async (req: AuthRequest, res) => {
    try {
      const userId = req.userId!;
      const analytics = await storage.getAnalyticsByUserId(userId);
      res.json(analytics);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/analytics/metrics", authenticateToken, async (req: AuthRequest, res) => {
    try {
      const userId = req.userId!;
      const [revenueMetrics, engagementMetrics] = await Promise.all([
        storage.getRevenueMetrics(userId),
        storage.getEngagementMetrics(userId)
      ]);

      // Honest metrics only: every figure below is derived from the
      // signed-in user's own stored analytics rows (zeros when they have
      // none). This handler used to return hardcoded chart series, a
      // fixed engagement rate and ROI, and invented fallback totals.
      // There is no cost/spend data anywhere in the model, so ROI has no
      // real source and is reported as null (not available) rather than
      // invented; likewise there is no per-month or per-platform series
      // to chart yet, so the chart data is an explicit empty state.
      res.json({
        totalRevenue: Number(revenueMetrics.totalRevenue) || 0,
        monthlyGrowth: revenueMetrics.monthlyGrowth,
        engagementRate: Number(engagementMetrics.avgEngagement) || 0,
        totalPosts: Number(engagementMetrics.totalPosts) || 0,
        roi: null,
        chartData: {
          revenue: { labels: [], data: [] },
          engagement: { labels: [], data: [] }
        }
      });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/analytics", authenticateToken, async (req: AuthRequest, res) => {
    try {
      const analyticsData = insertAnalyticsSchema.parse(req.body);
      const analytics = await storage.createAnalytics(analyticsData);
      res.json(analytics);
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  });

  // ============================================
  // User Status Routes
  // ============================================

  app.get("/api/user/status", authenticateToken, async (req: AuthRequest, res) => {
    try {
      const userId = req.userId!;
      const user = await storage.getUser(userId);
      res.json({
        isPremium: user?.isPremium || false,
        botCount: user?.botCount || 0,
        maxBots: user?.isPremium ? "unlimited" : 3
      });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.get("/api/user/preferences", authenticateToken, async (req: AuthRequest, res) => {
    try {
      const userId = req.userId!;
      const prefs = await storage.getUserNotificationPrefs(userId);
      res.json({ notificationPrefs: prefs });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  const notificationPrefsSchema = z.object({
    badgePulse: z.boolean().optional(),
    toastNotifications: z.boolean().optional(),
  });

  app.patch("/api/user/preferences", authenticateToken, async (req: AuthRequest, res) => {
    try {
      const userId = req.userId!;
      const parsed = notificationPrefsSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: "Invalid preferences", errors: parsed.error.errors });
      }
      const existing = await storage.getUserNotificationPrefs(userId);
      const merged = { ...existing, ...parsed.data };
      const user = await storage.updateUserNotificationPrefs(userId, merged);
      res.json({ notificationPrefs: user.notificationPrefs });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  const profileUpdateSchema = z.object({
    username: z.string().min(2, "Username must be at least 2 characters").max(50).optional(),
    email: z.string().email("Invalid email address").optional().or(z.literal("")),
    businessName: z.string().max(100).optional().or(z.literal("")),
  });

  app.get("/api/user/profile", authenticateToken, async (req: AuthRequest, res) => {
    try {
      const userId = req.userId!;
      const user = await storage.getUser(userId);
      if (!user) return res.status(404).json({ message: "User not found" });
      res.json({
        id: user.id,
        username: user.username,
        email: user.email ?? "",
        businessName: user.businessName ?? "",
        isPremium: user.isPremium,
        isAdmin: user.isAdmin,
      });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Internal server error";
      res.status(500).json({ message });
    }
  });

  app.patch("/api/user/profile", authenticateToken, async (req: AuthRequest, res) => {
    try {
      const userId = req.userId!;
      const parsed = profileUpdateSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: "Validation failed", errors: parsed.error.errors });
      }
      const { username, email, businessName } = parsed.data;
      if (username) {
        const existing = await storage.getUserByUsername(username);
        if (existing && existing.id !== userId) {
          return res.status(409).json({ message: "Username is already taken" });
        }
      }
      if (email) {
        const existing = await storage.getUserByEmail(email);
        if (existing && existing.id !== userId) {
          return res.status(409).json({ message: "Email address is already in use" });
        }
      }
      const updates: Partial<InsertUser> = {};
      if (username !== undefined) updates.username = username;
      if (email !== undefined) updates.email = email || null;
      if (businessName !== undefined) updates.businessName = businessName || null;
      const user = await storage.updateUser(userId, updates);
      res.json({
        id: user.id,
        username: user.username,
        email: user.email ?? "",
        businessName: user.businessName ?? "",
        isPremium: user.isPremium,
        isAdmin: user.isAdmin,
      });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Internal server error";
      res.status(500).json({ message });
    }
  });

  const passwordChangeSchema = z.object({
    currentPassword: z.string().min(1, "Current password is required"),
    newPassword: z.string().min(8, "New password must be at least 8 characters"),
  });

  app.patch("/api/user/password", authenticateToken, async (req: AuthRequest, res) => {
    try {
      const userId = req.userId!;
      const parsed = passwordChangeSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: "Validation failed", errors: parsed.error.errors });
      }
      const { currentPassword, newPassword } = parsed.data;
      const user = await storage.getUser(userId);
      if (!user) return res.status(404).json({ message: "User not found" });
      const valid = await bcrypt.compare(currentPassword, user.password);
      if (!valid) {
        return res.status(401).json({ message: "Current password is incorrect" });
      }
      const hashed = await bcrypt.hash(newPassword, 10);
      await storage.updateUser(userId, { password: hashed });
      res.json({ message: "Password updated successfully" });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Internal server error";
      res.status(500).json({ message });
    }
  });

  // ============================================
  // Stripe Payment Routes
  // ============================================

  app.post("/api/cancel-subscription", authenticateToken, async (req: AuthRequest, res) => {
    if (!stripe) {
      return res.status(500).json({ message: "Stripe not configured" });
    }

    try {
      const userId = req.userId!;
      const user = await storage.getUser(userId);

      if (!user || !user.stripeSubscriptionId) {
        return res.status(404).json({ message: "No active subscription found" });
      }

      const subscription = await stripe.subscriptions.update(user.stripeSubscriptionId, {
        cancel_at_period_end: true,
      });

      res.json({
        message: "Subscription will be cancelled at the end of the billing period",
        cancelAtPeriodEnd: subscription.cancel_at_period_end,
        currentPeriodEnd: subscription.current_period_end,
      });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Scheduled Posts routes (require authentication)
  app.get("/api/scheduled-posts", authenticateToken, async (req: AuthRequest, res) => {
    try {
      const userId = req.user!.id;
      const posts = await storage.getScheduledPostsByUserId(userId);
      res.json(posts);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Scheduled posts count (for sidebar badge) — MUST be before /:id routes
  app.get("/api/scheduled-posts/count", authenticateToken, async (req: AuthRequest, res) => {
    try {
      const userId = req.user!.id;
      const posts = await storage.getScheduledPostsByUserId(userId);
      const upcoming = posts.filter(p => p.status === "scheduled" && new Date(p.scheduledAt) > new Date());
      const breakdown: Record<string, number> = {};
      for (const post of upcoming) {
        if (post.platform) {
          breakdown[post.platform] = (breakdown[post.platform] || 0) + 1;
        }
      }
      res.json({ count: upcoming.length, breakdown });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/scheduled-posts", authenticateToken, async (req: AuthRequest, res) => {
    try {
      const userId = req.user!.id;
      const parsed = insertScheduledPostSchema.safeParse({ ...req.body, userId });
      if (!parsed.success) {
        return res.status(400).json({ message: "Invalid data", errors: parsed.error.errors });
      }
      if (new Date(parsed.data.scheduledAt) <= new Date()) {
        return res.status(400).json({ message: "Scheduled date must be in the future" });
      }
      const post = await storage.createScheduledPost(parsed.data);
      res.status(201).json(post);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.patch("/api/scheduled-posts/reorder", authenticateToken, async (req: AuthRequest, res) => {
    try {
      const userId = req.user!.id;
      const { orderedIds } = req.body;
      if (!Array.isArray(orderedIds) || orderedIds.some(id => typeof id !== "number")) {
        return res.status(400).json({ message: "orderedIds must be an array of numbers" });
      }
      await storage.reorderScheduledPosts(userId, orderedIds);
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  const patchScheduledPostSchema = baseInsertScheduledPostSchema.pick({ platform: true, content: true, scheduledAt: true }).partial();

  app.patch("/api/scheduled-posts/:id", authenticateToken, async (req: AuthRequest, res) => {
    try {
      const id = parseInt(req.params.id);
      const userId = req.user!.id;
      if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
      const parsed = patchScheduledPostSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ message: "Invalid data", errors: parsed.error.errors });
      }
      if (Object.keys(parsed.data).length === 0) {
        return res.status(400).json({ message: "No fields provided to update" });
      }
      if (parsed.data.scheduledAt !== undefined) {
        const d = new Date(parsed.data.scheduledAt);
        if (isNaN(d.getTime())) {
          return res.status(400).json({ message: "Scheduled date must be a valid date" });
        }
        if (d <= new Date()) {
          return res.status(400).json({ message: "Scheduled date must be in the future" });
        }
      }
      const updated = await storage.updateScheduledPost(id, userId, parsed.data);
      if (!updated) return res.status(404).json({ message: "Post not found or not owned by you" });
      res.json(updated);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.delete("/api/scheduled-posts/published", authenticateToken, async (req: AuthRequest, res) => {
    try {
      const userId = req.user!.id;
      const count = await storage.deletePublishedPosts(userId);
      res.json({ deleted: count });
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.delete("/api/scheduled-posts/:id", authenticateToken, async (req: AuthRequest, res) => {
    try {
      const id = parseInt(req.params.id);
      const userId = req.user!.id;
      if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
      const deleted = await storage.deleteScheduledPost(id, userId);
      if (!deleted) return res.status(404).json({ message: "Post not found or not owned by you" });
      res.status(204).send();
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/scheduled-posts/:id/retry", authenticateToken, async (req: AuthRequest, res) => {
    try {
      const id = parseInt(req.params.id);
      const userId = req.user!.id;
      if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });

      let scheduledAt: string | undefined;
      if (req.body?.scheduledAt) {
        const parsed = new Date(req.body.scheduledAt);
        if (isNaN(parsed.getTime())) {
          return res.status(400).json({ message: "Invalid scheduledAt date" });
        }
        if (parsed <= new Date()) {
          return res.status(400).json({ message: "scheduledAt must be in the future" });
        }
        scheduledAt = parsed.toISOString();
      }

      const updated = await storage.retryScheduledPost(id, userId, scheduledAt);
      if (!updated) return res.status(404).json({ message: "Post not found, not owned by you, or not in failed state" });
      res.json(updated);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  // Draft routes
  app.get("/api/drafts", authenticateToken, async (req: AuthRequest, res) => {
    try {
      const userId = req.user!.id;
      const userDrafts = await storage.getDraftsByUserId(userId);
      res.json(userDrafts);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.post("/api/drafts", authenticateToken, async (req: AuthRequest, res) => {
    try {
      const userId = req.user!.id;
      const parsed = insertDraftSchema.safeParse({ ...req.body, userId });
      if (!parsed.success) {
        return res.status(400).json({ message: "Invalid data", errors: parsed.error.errors });
      }
      const draft = await storage.createDraft(parsed.data);
      res.status(201).json(draft);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.put("/api/drafts/:id", authenticateToken, async (req: AuthRequest, res) => {
    try {
      const id = parseInt(req.params.id);
      const userId = req.user!.id;
      if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
      const parsed = insertDraftSchema.omit({ userId: true }).partial().safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ message: parsed.error.message });
      if (Object.keys(parsed.data).length === 0) return res.status(400).json({ message: "No fields to update" });
      const updated = await storage.updateDraft(id, userId, parsed.data);
      if (!updated) return res.status(404).json({ message: "Draft not found" });
      res.json(updated);
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  app.delete("/api/drafts/:id", authenticateToken, async (req: AuthRequest, res) => {
    try {
      const id = parseInt(req.params.id);
      const userId = req.user!.id;
      if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
      const deleted = await storage.deleteDraft(id, userId);
      if (!deleted) return res.status(404).json({ message: "Draft not found" });
      res.status(204).send();
    } catch (error: any) {
      res.status(500).json({ message: error.message });
    }
  });

  const httpServer = createServer(app);

  // Initialize WebSocket server for real-time analytics
  const analyticsWS = new AnalyticsWebSocketServer(httpServer);
  setAnalyticsWS(analyticsWS);

  // Handle server shutdown
  process.on('SIGTERM', () => {
    analyticsWS.close();
  });

  return httpServer;
}
