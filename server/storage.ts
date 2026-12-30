import { users, bots, botTemplates, analytics, clients, socialAccounts, scheduledPosts, drafts, aiGenerationUsage, passwordResetTokens, type User, type InsertUser, type Bot, type InsertBot, type BotTemplate, type InsertBotTemplate, type Analytics, type InsertAnalytics, type Client, type InsertClient, type SocialAccount, type InsertSocialAccount, type ScheduledPost, type InsertScheduledPost, type Draft, type InsertDraft, type PasswordResetToken, type InsertPasswordResetToken } from "@shared/schema";
import { eq, and, sql, desc, isNull, ne } from "drizzle-orm";
import { db } from "./db";

export interface IStorage {
  // User methods
  getUser(id: number): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  getUserByStripeSubscriptionId(subscriptionId: string): Promise<User | undefined>;
  getUserByStripeCustomerId(customerId: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: number, updates: Partial<InsertUser>): Promise<User>;
  updateUserPremiumStatus(id: number, isPremium: boolean): Promise<User>;
  updateUserStripeInfo(id: number, stripeCustomerId: string, stripeSubscriptionId: string): Promise<User>;
  incrementUserBotCount(id: number): Promise<User>;
  decrementUserBotCount(id: number): Promise<User>;
  getUserNotificationPrefs(id: number): Promise<Record<string, unknown> | null>;
  updateUserNotificationPrefs(id: number, prefs: Record<string, unknown>): Promise<User>;

  // Client methods
  getClientsByUserId(userId: number): Promise<Client[]>;
  getClient(id: number): Promise<Client | undefined>;
  createClient(client: InsertClient): Promise<Client>;
  updateClient(id: number, updates: Partial<Client>): Promise<Client>;
  deleteClient(id: number): Promise<void>;
  getClientStats(clientId: number): Promise<{ botCount: number; totalRevenue: number }>;
  getClientRevenue(clientId: number): Promise<{ totalRevenue: number; botCount: number }>;

  // Social Account methods
  getSocialAccountsByUserId(userId: number): Promise<SocialAccount[]>;
  getSocialAccountsByPlatform(userId: number, platform: string): Promise<SocialAccount[]>;
  getSocialAccount(id: number): Promise<SocialAccount | undefined>;
  createSocialAccount(account: InsertSocialAccount): Promise<SocialAccount>;
  updateSocialAccount(id: number, updates: Partial<SocialAccount>): Promise<SocialAccount>;
  deleteSocialAccount(id: number): Promise<void>;
  verifySocialAccountOwnership(accountId: number, userId: number): Promise<boolean>;

  // Bot methods
  getBotsByUserId(userId: number): Promise<Bot[]>;
  getBotsByClientId(clientId: number): Promise<Bot[]>;
  getBotsBySocialAccountId(socialAccountId: number): Promise<Bot[]>;
  getBot(id: number): Promise<Bot | undefined>;
  createBot(bot: InsertBot): Promise<Bot>;
  updateBot(id: number, updates: Partial<Bot>): Promise<Bot>;
  updateBotStatus(id: number, status: string): Promise<Bot>;
  deleteBot(id: number): Promise<void>;

  // Bot Template methods
  getAllBotTemplates(): Promise<BotTemplate[]>;
  getBotTemplatesByCategory(category: string): Promise<BotTemplate[]>;
  getBotTemplate(id: number): Promise<BotTemplate | undefined>;
  createBotTemplate(template: InsertBotTemplate): Promise<BotTemplate>;
  updateBotTemplate(id: number, updates: Partial<InsertBotTemplate>): Promise<BotTemplate>;
  deleteBotTemplate(id: number): Promise<void>;

  // Analytics methods
  getAnalyticsByUserId(userId: number): Promise<Analytics[]>;
  getAnalyticsByBotId(botId: number): Promise<Analytics[]>;
  createAnalytics(analytics: InsertAnalytics): Promise<Analytics>;
  getRevenueMetrics(userId: number): Promise<{ totalRevenue: number; monthlyGrowth: number }>;
  getEngagementMetrics(userId: number): Promise<{ avgEngagement: number; totalPosts: number }>;

  // Scheduled Post methods
  getScheduledPostsByUserId(userId: number): Promise<ScheduledPost[]>;
  getDueScheduledPosts(): Promise<ScheduledPost[]>;
  markScheduledPostPublished(id: number, platformPostId?: string): Promise<void>;
  markScheduledPostFailed(id: number, error?: string): Promise<void>;
  retryScheduledPost(id: number, userId: number, scheduledAt?: string): Promise<ScheduledPost | undefined>;
  createScheduledPost(post: InsertScheduledPost): Promise<ScheduledPost>;
  updateScheduledPost(id: number, userId: number, updates: Partial<Pick<ScheduledPost, "platform" | "content" | "scheduledAt">>): Promise<ScheduledPost | undefined>;
  deleteScheduledPost(id: number, userId: number): Promise<boolean>;
  deletePublishedPosts(userId: number): Promise<number>;
  reorderScheduledPosts(userId: number, orderedIds: number[]): Promise<void>;

  // Draft methods
  getDraftsByUserId(userId: number): Promise<Draft[]>;
  createDraft(draft: InsertDraft): Promise<Draft>;
  updateDraft(id: number, userId: number, updates: Partial<Pick<Draft, "topic" | "content" | "platform" | "tone">>): Promise<Draft | undefined>;
  deleteDraft(id: number, userId: number): Promise<boolean>;

  // AI generation usage methods (free-plan daily limit; usageDate is a
  // Europe/London YYYY-MM-DD day string — see server/ai-generation-limit.ts)
  getAiGenerationCount(userId: number, usageDate: string): Promise<number>;
  incrementAiGenerationCount(userId: number, usageDate: string): Promise<number>;

  // Password reset token methods (see server/auth/password-reset.ts).
  // Only SHA-256 token hashes are stored, never the raw token.
  createPasswordResetToken(token: InsertPasswordResetToken): Promise<PasswordResetToken>;
  getPasswordResetTokenByHash(tokenHash: string): Promise<PasswordResetToken | undefined>;
  markPasswordResetTokenUsed(id: number): Promise<void>;
  invalidatePasswordResetTokensForUser(userId: number, exceptId?: number): Promise<void>;
}

export class DatabaseStorage implements IStorage {

  // User methods
  async getUser(id: number): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user || undefined;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user || undefined;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user || undefined;
  }

  async getUserByStripeSubscriptionId(subscriptionId: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.stripeSubscriptionId, subscriptionId));
    return user || undefined;
  }

  async getUserByStripeCustomerId(customerId: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.stripeCustomerId, customerId));
    return user || undefined;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db.insert(users).values(insertUser).returning();
    return user;
  }

  async updateUser(id: number, updates: Partial<InsertUser>): Promise<User> {
    const [user] = await db.update(users).set(updates).where(eq(users.id, id)).returning();
    if (!user) throw new Error("User not found");
    return user;
  }

  async updateUserPremiumStatus(id: number, isPremium: boolean): Promise<User> {
    const [user] = await db
      .update(users)
      .set({ isPremium })
      .where(eq(users.id, id))
      .returning();
    return user;
  }

  async updateUserStripeInfo(id: number, stripeCustomerId: string, stripeSubscriptionId: string): Promise<User> {
    const [user] = await db
      .update(users)
      .set({ stripeCustomerId, stripeSubscriptionId })
      .where(eq(users.id, id))
      .returning();
    return user;
  }

  async incrementUserBotCount(id: number): Promise<User> {
    const [user] = await db
      .update(users)
      .set({ botCount: sql`${users.botCount} + 1` })
      .where(eq(users.id, id))
      .returning();
    return user;
  }

  async decrementUserBotCount(id: number): Promise<User> {
    const [user] = await db
      .update(users)
      .set({ botCount: sql`${users.botCount} - 1` })
      .where(eq(users.id, id))
      .returning();
    return user;
  }

  async getUserNotificationPrefs(id: number): Promise<Record<string, unknown> | null> {
    const [user] = await db.select({ notificationPrefs: users.notificationPrefs }).from(users).where(eq(users.id, id));
    if (!user) return null;
    return (user.notificationPrefs as Record<string, unknown>) ?? null;
  }

  async updateUserNotificationPrefs(id: number, prefs: Record<string, unknown>): Promise<User> {
    const [user] = await db
      .update(users)
      .set({ notificationPrefs: prefs })
      .where(eq(users.id, id))
      .returning();
    if (!user) throw new Error("User not found");
    return user;
  }

  // Client methods
  async getClientsByUserId(userId: number): Promise<Client[]> {
    return await db.select().from(clients).where(eq(clients.userId, userId));
  }

  async getClient(id: number): Promise<Client | undefined> {
    const [client] = await db.select().from(clients).where(eq(clients.id, id));
    return client || undefined;
  }

  async createClient(insertClient: InsertClient): Promise<Client> {
    const [client] = await db.insert(clients).values(insertClient).returning();
    return client;
  }

  async updateClient(id: number, updates: Partial<Client>): Promise<Client> {
    const [client] = await db
      .update(clients)
      .set(updates)
      .where(eq(clients.id, id))
      .returning();
    return client;
  }

  async deleteClient(id: number): Promise<void> {
    // Unlink bots first
    await db.update(bots).set({ clientId: null }).where(eq(bots.clientId, id));
    await db.delete(clients).where(eq(clients.id, id));
  }

  async getClientStats(clientId: number): Promise<{ botCount: number; totalRevenue: number }> {
    const clientBots = await this.getBotsByClientId(clientId);
    const botCount = clientBots.length;

    let totalRevenue = 0;
    for (const bot of clientBots) {
      const botAnalytics = await this.getAnalyticsByBotId(bot.id);
      totalRevenue += botAnalytics.reduce((sum, a) => sum + parseFloat(a.revenue || "0"), 0);
    }

    return { botCount, totalRevenue };
  }

  async getClientRevenue(clientId: number): Promise<{ totalRevenue: number; botCount: number }> {
    const clientBots = await db.select().from(bots).where(eq(bots.clientId, clientId));
    const botIds = clientBots.map((b: Bot) => b.id);

    let totalRevenue = 0;
    for (const botId of botIds) {
      const botAnalytics = await db.select().from(analytics).where(eq(analytics.botId, botId));
      totalRevenue += botAnalytics.reduce((sum: number, a: Analytics) => sum + parseFloat(a.revenue || "0"), 0);
    }

    return { totalRevenue, botCount: clientBots.length };
  }

  // Social Account methods
  async getSocialAccountsByUserId(userId: number): Promise<SocialAccount[]> {
    return await db.select().from(socialAccounts).where(eq(socialAccounts.userId, userId));
  }

  async getSocialAccountsByPlatform(userId: number, platform: string): Promise<SocialAccount[]> {
    return await db.select().from(socialAccounts).where(
      and(eq(socialAccounts.userId, userId), eq(socialAccounts.platform, platform))
    );
  }

  async getSocialAccount(id: number): Promise<SocialAccount | undefined> {
    const [account] = await db.select().from(socialAccounts).where(eq(socialAccounts.id, id));
    return account || undefined;
  }

  async createSocialAccount(account: InsertSocialAccount): Promise<SocialAccount> {
    const [created] = await db.insert(socialAccounts).values(account).returning();
    return created;
  }

  async updateSocialAccount(id: number, updates: Partial<SocialAccount>): Promise<SocialAccount> {
    const [updated] = await db
      .update(socialAccounts)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(socialAccounts.id, id))
      .returning();
    return updated;
  }

  async deleteSocialAccount(id: number): Promise<void> {
    // Unlink any bots using this account
    await db.update(bots).set({ socialAccountId: null }).where(eq(bots.socialAccountId, id));
    await db.delete(socialAccounts).where(eq(socialAccounts.id, id));
  }

  async verifySocialAccountOwnership(accountId: number, userId: number): Promise<boolean> {
    const [account] = await db.select().from(socialAccounts).where(
      and(eq(socialAccounts.id, accountId), eq(socialAccounts.userId, userId))
    );
    return !!account;
  }

  // Bot methods
  async getBotsByUserId(userId: number): Promise<Bot[]> {
    return await db.select().from(bots).where(eq(bots.userId, userId));
  }

  async getBotsByClientId(clientId: number): Promise<Bot[]> {
    return await db.select().from(bots).where(eq(bots.clientId, clientId));
  }

  async getBotsBySocialAccountId(socialAccountId: number): Promise<Bot[]> {
    return await db.select().from(bots).where(eq(bots.socialAccountId, socialAccountId));
  }

  async getBot(id: number): Promise<Bot | undefined> {
    const [bot] = await db.select().from(bots).where(eq(bots.id, id));
    return bot || undefined;
  }

  async createBot(insertBot: InsertBot): Promise<Bot> {
    const [bot] = await db.insert(bots).values(insertBot).returning();
    return bot;
  }

  async updateBot(id: number, updates: Partial<Bot>): Promise<Bot> {
    const [bot] = await db
      .update(bots)
      .set(updates)
      .where(eq(bots.id, id))
      .returning();
    return bot;
  }

  async updateBotStatus(id: number, status: string): Promise<Bot> {
    const [bot] = await db.update(bots).set({ status }).where(eq(bots.id, id)).returning();
    return bot;
  }

  async deleteBot(id: number): Promise<void> {
    await db.delete(bots).where(eq(bots.id, id));
  }

  // Bot Template methods
  async getAllBotTemplates(): Promise<BotTemplate[]> {
    return await db.select().from(botTemplates);
  }

  async getBotTemplatesByCategory(category: string): Promise<BotTemplate[]> {
    return await db.select().from(botTemplates).where(eq(botTemplates.category, category));
  }

  async getBotTemplate(id: number): Promise<BotTemplate | undefined> {
    const [template] = await db.select().from(botTemplates).where(eq(botTemplates.id, id));
    return template || undefined;
  }

  async createBotTemplate(insertTemplate: InsertBotTemplate): Promise<BotTemplate> {
    const [template] = await db.insert(botTemplates).values(insertTemplate).returning();
    return template;
  }

  async updateBotTemplate(id: number, updates: Partial<InsertBotTemplate>): Promise<BotTemplate> {
    const [template] = await db.update(botTemplates).set(updates).where(eq(botTemplates.id, id)).returning();
    if (!template) throw new Error("Template not found");
    return template;
  }

  async deleteBotTemplate(id: number): Promise<void> {
    await db.delete(botTemplates).where(eq(botTemplates.id, id));
  }

  // Analytics methods
  async getAnalyticsByUserId(userId: number): Promise<Analytics[]> {
    return await db.select().from(analytics).where(eq(analytics.userId, userId));
  }

  async getAnalyticsByBotId(botId: number): Promise<Analytics[]> {
    return await db.select().from(analytics).where(eq(analytics.botId, botId));
  }

  async createAnalytics(insertAnalytics: InsertAnalytics): Promise<Analytics> {
    const [analytic] = await db.insert(analytics).values(insertAnalytics).returning();
    return analytic;
  }

  async getRevenueMetrics(userId: number): Promise<{ totalRevenue: number; monthlyGrowth: number }> {
    // monthlyGrowth is the real month-over-month change in recorded
    // revenue (current calendar month vs the previous one). It used to be
    // a hardcoded SQL literal. When there is no previous-month
    // revenue to compare against, growth is reported as 0 rather than
    // invented.
    const result = await db
      .select({
        totalRevenue: sql<number>`COALESCE(SUM(${analytics.revenue}), 0)`,
        currentMonthRevenue: sql<number>`COALESCE(SUM(CASE WHEN ${analytics.date} >= date_trunc('month', now()) THEN ${analytics.revenue} ELSE 0 END), 0)`,
        previousMonthRevenue: sql<number>`COALESCE(SUM(CASE WHEN ${analytics.date} >= date_trunc('month', now()) - interval '1 month' AND ${analytics.date} < date_trunc('month', now()) THEN ${analytics.revenue} ELSE 0 END), 0)`
      })
      .from(analytics)
      .where(eq(analytics.userId, userId));

    const row = result[0];
    if (!row) return { totalRevenue: 0, monthlyGrowth: 0 };
    const previous = Number(row.previousMonthRevenue) || 0;
    const current = Number(row.currentMonthRevenue) || 0;
    const monthlyGrowth = previous > 0 ? ((current - previous) / previous) * 100 : 0;
    return { totalRevenue: Number(row.totalRevenue) || 0, monthlyGrowth };
  }

  async getEngagementMetrics(userId: number): Promise<{ avgEngagement: number; totalPosts: number }> {
    const result = await db
      .select({
        avgEngagement: sql<number>`COALESCE(AVG(${analytics.engagement}), 0)`,
        totalPosts: sql<number>`COALESCE(SUM(${analytics.posts}), 0)`
      })
      .from(analytics)
      .where(eq(analytics.userId, userId));

    return result[0] || { avgEngagement: 0, totalPosts: 0 };
  }

  // Scheduled Post methods — DB-backed
  async getScheduledPostsByUserId(userId: number): Promise<ScheduledPost[]> {
    return await db.select().from(scheduledPosts).where(eq(scheduledPosts.userId, userId)).orderBy(scheduledPosts.sortOrder, scheduledPosts.createdAt);
  }

  async getDueScheduledPosts(): Promise<ScheduledPost[]> {
    const now = new Date().toISOString();
    const all = await db
      .select()
      .from(scheduledPosts)
      .where(eq(scheduledPosts.status, "scheduled"));
    return all.filter(p => new Date(p.scheduledAt) <= new Date(now));
  }

  async markScheduledPostPublished(id: number, platformPostId?: string): Promise<void> {
    await db
      .update(scheduledPosts)
      .set({ status: "published", failureReason: null, ...(platformPostId ? { platformPostId } : {}) })
      .where(eq(scheduledPosts.id, id));
  }

  async markScheduledPostFailed(id: number, error?: string): Promise<void> {
    await db
      .update(scheduledPosts)
      .set({ status: "failed", failureReason: error ?? null })
      .where(eq(scheduledPosts.id, id));
  }

  async retryScheduledPost(id: number, userId: number, scheduledAt?: string): Promise<ScheduledPost | undefined> {
    const setClause: { status: string; scheduledAt?: string; failureReason: null } = { status: "scheduled", failureReason: null };
    if (scheduledAt) setClause.scheduledAt = scheduledAt;
    const [updated] = await db
      .update(scheduledPosts)
      .set(setClause)
      .where(and(eq(scheduledPosts.id, id), eq(scheduledPosts.userId, userId), eq(scheduledPosts.status, "failed")))
      .returning();
    return updated || undefined;
  }

  async createScheduledPost(post: InsertScheduledPost): Promise<ScheduledPost> {
    const existing = await db.select({ sortOrder: scheduledPosts.sortOrder }).from(scheduledPosts).where(eq(scheduledPosts.userId, post.userId));
    const maxOrder = existing.reduce((max, p) => Math.max(max, p.sortOrder ?? 0), -1);
    const [created] = await db.insert(scheduledPosts).values({ ...post, sortOrder: maxOrder + 1 }).returning();
    return created;
  }

  async updateScheduledPost(id: number, userId: number, updates: Partial<Pick<ScheduledPost, "platform" | "content" | "scheduledAt">>): Promise<ScheduledPost | undefined> {
    const [updated] = await db
      .update(scheduledPosts)
      .set(updates)
      .where(and(eq(scheduledPosts.id, id), eq(scheduledPosts.userId, userId)))
      .returning();
    return updated || undefined;
  }

  async deleteScheduledPost(id: number, userId: number): Promise<boolean> {
    const [post] = await db.select().from(scheduledPosts).where(and(eq(scheduledPosts.id, id), eq(scheduledPosts.userId, userId)));
    if (!post) return false;
    await db.delete(scheduledPosts).where(eq(scheduledPosts.id, id));
    return true;
  }

  async deletePublishedPosts(userId: number): Promise<number> {
    const posts = await db.select({ id: scheduledPosts.id }).from(scheduledPosts).where(and(eq(scheduledPosts.userId, userId), eq(scheduledPosts.status, "published")));
    if (posts.length === 0) return 0;
    await db.delete(scheduledPosts).where(and(eq(scheduledPosts.userId, userId), eq(scheduledPosts.status, "published")));
    return posts.length;
  }

  async reorderScheduledPosts(userId: number, orderedIds: number[]): Promise<void> {
    for (let i = 0; i < orderedIds.length; i++) {
      await db
        .update(scheduledPosts)
        .set({ sortOrder: i })
        .where(and(eq(scheduledPosts.id, orderedIds[i]), eq(scheduledPosts.userId, userId)));
    }
  }

  // Draft methods — DB-backed
  async getDraftsByUserId(userId: number): Promise<Draft[]> {
    return await db.select().from(drafts).where(eq(drafts.userId, userId)).orderBy(desc(drafts.createdAt));
  }

  async createDraft(draft: InsertDraft): Promise<Draft> {
    const [created] = await db.insert(drafts).values(draft).returning();
    return created;
  }

  async updateDraft(id: number, userId: number, updates: Partial<Pick<Draft, "topic" | "content" | "platform" | "tone">>): Promise<Draft | undefined> {
    const [updated] = await db
      .update(drafts)
      .set(updates)
      .where(and(eq(drafts.id, id), eq(drafts.userId, userId)))
      .returning();
    return updated || undefined;
  }

  async deleteDraft(id: number, userId: number): Promise<boolean> {
    const [draft] = await db.select().from(drafts).where(and(eq(drafts.id, id), eq(drafts.userId, userId)));
    if (!draft) return false;
    await db.delete(drafts).where(eq(drafts.id, id));
    return true;
  }

  // AI generation usage methods — DB-backed. The counter row is the
  // durable record: one row per user per day in ai_generation_usage.
  async getAiGenerationCount(userId: number, usageDate: string): Promise<number> {
    const [row] = await db
      .select()
      .from(aiGenerationUsage)
      .where(and(eq(aiGenerationUsage.userId, userId), eq(aiGenerationUsage.usageDate, usageDate)));
    return row?.generationCount ?? 0;
  }

  async incrementAiGenerationCount(userId: number, usageDate: string): Promise<number> {
    const [row] = await db
      .insert(aiGenerationUsage)
      .values({ userId, usageDate, generationCount: 1 })
      .onConflictDoUpdate({
        target: [aiGenerationUsage.userId, aiGenerationUsage.usageDate],
        set: {
          generationCount: sql`${aiGenerationUsage.generationCount} + 1`,
          updatedAt: new Date(),
        },
      })
      .returning();
    return row.generationCount;
  }

  // Password reset token methods — DB-backed.
  async createPasswordResetToken(token: InsertPasswordResetToken): Promise<PasswordResetToken> {
    const [row] = await db.insert(passwordResetTokens).values(token).returning();
    return row;
  }

  async getPasswordResetTokenByHash(tokenHash: string): Promise<PasswordResetToken | undefined> {
    const [row] = await db
      .select()
      .from(passwordResetTokens)
      .where(eq(passwordResetTokens.tokenHash, tokenHash));
    return row || undefined;
  }

  async markPasswordResetTokenUsed(id: number): Promise<void> {
    await db
      .update(passwordResetTokens)
      .set({ usedAt: new Date() })
      .where(eq(passwordResetTokens.id, id));
  }

  async invalidatePasswordResetTokensForUser(userId: number, exceptId?: number): Promise<void> {
    const outstanding = and(
      eq(passwordResetTokens.userId, userId),
      isNull(passwordResetTokens.usedAt),
    );
    await db
      .update(passwordResetTokens)
      .set({ usedAt: new Date() })
      .where(exceptId === undefined ? outstanding : and(outstanding, ne(passwordResetTokens.id, exceptId)));
  }
}

export class MemStorage implements IStorage {
  private users: Map<number, User>;
  private clients: Map<number, Client>;
  private socialAccounts: Map<number, SocialAccount>;
  private bots: Map<number, Bot>;
  private botTemplates: Map<number, BotTemplate>;
  private analytics: Map<number, Analytics>;
  private scheduledPosts: Map<number, ScheduledPost>;
  private currentUserId: number;
  private currentClientId: number;
  private currentSocialAccountId: number;
  private currentBotId: number;
  private currentTemplateId: number;
  private currentAnalyticsId: number;
  private currentScheduledPostId: number;

  constructor() {
    this.users = new Map();
    this.clients = new Map();
    this.socialAccounts = new Map();
    this.bots = new Map();
    this.botTemplates = new Map();
    this.analytics = new Map();
    this.scheduledPosts = new Map();
    this.currentUserId = 1;
    this.currentClientId = 1;
    this.currentSocialAccountId = 1;
    this.currentBotId = 1;
    this.currentTemplateId = 1;
    this.currentAnalyticsId = 1;
    this.currentScheduledPostId = 1;

    this.initializeSampleTemplates();
    this.initializeSampleUser();
  }

  private initializeSampleTemplates() {
    const templates: BotTemplate[] = [
      {
        id: this.currentTemplateId++,
        name: "TikTok Product Booster Pro",
        description: "Advanced viral video creator with AI-powered trend analysis and auto-posting for maximum e-commerce conversions",
        category: "E-commerce",
        platform: "tiktok",
        isPremium: true,
        price: "29.00",
        rating: "4.9",
        reviewCount: 127,
        config: { autoPosting: true, trendAnalysis: true, viralOptimization: true, ecommerceTracking: true },
        imageUrl: "https://images.unsplash.com/photo-1441986300917-64674bd600d8?ixlib=rb-4.0.3&auto=format&fit=crop&w=400&h=200",
        createdAt: new Date(),
      },
      {
        id: this.currentTemplateId++,
        name: "Instagram Story Scheduler",
        description: "Automated daily story posts with product highlights and swipe-up links for sales conversion",
        category: "E-commerce",
        platform: "instagram",
        isPremium: false,
        price: "0.00",
        rating: "4.6",
        reviewCount: 89,
        config: { storyScheduling: true, productHighlights: true, swipeUpLinks: true },
        imageUrl: "https://images.unsplash.com/photo-1468495244123-6c6c332eeece?ixlib=rb-4.0.3&auto=format&fit=crop&w=400&h=200",
        createdAt: new Date(),
      },
      {
        id: this.currentTemplateId++,
        name: "Beauty Brand Amplifier",
        description: "Multi-platform posting with influencer-style content and auto-engagement for beauty products",
        category: "Beauty",
        platform: "multi",
        isPremium: true,
        price: "39.00",
        rating: "4.8",
        reviewCount: 203,
        config: { multiPlatform: true, influencerStyle: true, autoEngagement: true, beautyFocused: true },
        imageUrl: "https://images.unsplash.com/photo-1596462502278-27bfdc403348?ixlib=rb-4.0.3&auto=format&fit=crop&w=400&h=200",
        createdAt: new Date(),
      },
      {
        id: this.currentTemplateId++,
        name: "Fashion Trend Hunter",
        description: "AI-driven fashion content creator that spots trends and creates viral fashion posts automatically",
        category: "Fashion",
        platform: "instagram",
        isPremium: true,
        price: "35.00",
        rating: "4.7",
        reviewCount: 156,
        config: { trendHunting: true, fashionAI: true, outfitGeneration: true, seasonalContent: true },
        imageUrl: "https://images.unsplash.com/photo-1445205170230-053b83016050?ixlib=rb-4.0.3&auto=format&fit=crop&w=400&h=200",
        createdAt: new Date(),
      },
      {
        id: this.currentTemplateId++,
        name: "Tech Product Showcase",
        description: "Showcase tech products with detailed specs, demos, and customer testimonials across platforms",
        category: "Technology",
        platform: "multi",
        isPremium: true,
        price: "45.00",
        rating: "4.9",
        reviewCount: 234,
        config: { techFocused: true, productDemos: true, testimonials: true, specsHighlight: true },
        imageUrl: "https://images.unsplash.com/photo-1518770660439-4636190af475?ixlib=rb-4.0.3&auto=format&fit=crop&w=400&h=200",
        createdAt: new Date(),
      },
      {
        id: this.currentTemplateId++,
        name: "E-commerce Flash Sales",
        description: "Create urgency with flash sale announcements, countdown timers, and limited-time offers",
        category: "E-commerce",
        platform: "multi",
        isPremium: false,
        price: "0.00",
        rating: "4.5",
        reviewCount: 98,
        config: { flashSales: true, countdownTimers: true, urgencyMarketing: true, multiPlatform: true },
        imageUrl: "https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?ixlib=rb-4.0.3&auto=format&fit=crop&w=400&h=200",
        createdAt: new Date(),
      }
    ];

    templates.forEach(template => {
      this.botTemplates.set(template.id, template);
    });
  }

  private initializeSampleUser() {
    const mockUser: User = {
      id: 1,
      username: "demo_user",
      password: "password",
      email: "demo@smartflowai.com",
      orgId: null,
      businessName: null,
      isPremium: false,
      isAdmin: false,
      botCount: 0,
      notificationPrefs: null,
      stripeCustomerId: null,
      stripeSubscriptionId: null,
      createdAt: new Date()
    };
    this.users.set(1, mockUser);

    const sampleAnalytics = [
      {
        id: this.currentAnalyticsId++,
        userId: 1,
        botId: null,
        date: new Date(),
        revenue: "2450.00",
        engagement: "4.7",
        posts: 48,
        clicks: 1240,
        conversions: 67
      },
      {
        id: this.currentAnalyticsId++,
        userId: 1,
        botId: null,
        date: new Date(Date.now() - 24 * 60 * 60 * 1000),
        revenue: "2100.00",
        engagement: "4.2",
        posts: 42,
        clicks: 1150,
        conversions: 58
      }
    ];

    sampleAnalytics.forEach(analytic => {
      this.analytics.set(analytic.id, analytic);
    });
  }

  // User methods
  async getUser(id: number): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(user => user.username === username);
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(user => user.email === email);
  }

  async getUserByStripeSubscriptionId(subscriptionId: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(user => user.stripeSubscriptionId === subscriptionId);
  }

  async getUserByStripeCustomerId(customerId: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(user => user.stripeCustomerId === customerId);
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = this.currentUserId++;
    const user: User = {
      ...insertUser,
      id,
      email: insertUser.email || null,
      isPremium: false,
      isAdmin: false,
      botCount: 0,
      stripeCustomerId: null,
      stripeSubscriptionId: null,
      createdAt: new Date()
    };
    this.users.set(id, user);
    return user;
  }

  async updateUser(id: number, updates: Partial<InsertUser>): Promise<User> {
    const user = this.users.get(id);
    if (!user) throw new Error("User not found");
    const updatedUser = { ...user, ...updates };
    this.users.set(id, updatedUser);
    return updatedUser;
  }

  async updateUserPremiumStatus(id: number, isPremium: boolean): Promise<User> {
    const user = this.users.get(id);
    if (!user) throw new Error("User not found");
    const updatedUser = { ...user, isPremium };
    this.users.set(id, updatedUser);
    return updatedUser;
  }

  async updateUserStripeInfo(id: number, stripeCustomerId: string, stripeSubscriptionId: string): Promise<User> {
    const user = this.users.get(id);
    if (!user) throw new Error("User not found");
    const updatedUser = { ...user, stripeCustomerId, stripeSubscriptionId };
    this.users.set(id, updatedUser);
    return updatedUser;
  }

  async incrementUserBotCount(id: number): Promise<User> {
    const user = this.users.get(id);
    if (!user) throw new Error("User not found");
    const updatedUser = { ...user, botCount: (user.botCount || 0) + 1 };
    this.users.set(id, updatedUser);
    return updatedUser;
  }

  async decrementUserBotCount(id: number): Promise<User> {
    const user = this.users.get(id);
    if (!user) throw new Error("User not found");
    const updatedUser = { ...user, botCount: Math.max(0, (user.botCount || 0) - 1) };
    this.users.set(id, updatedUser);
    return updatedUser;
  }

  async getUserNotificationPrefs(id: number): Promise<Record<string, unknown> | null> {
    const user = this.users.get(id);
    if (!user) return null;
    return (user.notificationPrefs as Record<string, unknown>) ?? null;
  }

  async updateUserNotificationPrefs(id: number, prefs: Record<string, unknown>): Promise<User> {
    const user = this.users.get(id);
    if (!user) throw new Error("User not found");
    const updatedUser = { ...user, notificationPrefs: prefs };
    this.users.set(id, updatedUser);
    return updatedUser;
  }

  // Client methods
  async getClientsByUserId(userId: number): Promise<Client[]> {
    return Array.from(this.clients.values()).filter(client => client.userId === userId);
  }

  async getClient(id: number): Promise<Client | undefined> {
    return this.clients.get(id);
  }

  async createClient(insertClient: InsertClient): Promise<Client> {
    const id = this.currentClientId++;
    const client: Client = {
      ...insertClient,
      id,
      businessName: insertClient.businessName || null,
      contactEmail: insertClient.contactEmail || null,
      contactPhone: insertClient.contactPhone || null,
      email: insertClient.email || null,
      phone: insertClient.phone || null,
      industry: insertClient.industry || null,
      monthlyFee: insertClient.monthlyFee || "0",
      status: insertClient.status || "active",
      notes: insertClient.notes || null,
      createdAt: new Date()
    };
    this.clients.set(id, client);
    return client;
  }

  async updateClient(id: number, updates: Partial<Client>): Promise<Client> {
    const client = this.clients.get(id);
    if (!client) throw new Error("Client not found");
    const updatedClient = { ...client, ...updates };
    this.clients.set(id, updatedClient);
    return updatedClient;
  }

  async deleteClient(id: number): Promise<void> {
    // Unlink bots
    const clientBots = Array.from(this.bots.values()).filter(bot => bot.clientId === id);
    clientBots.forEach(bot => {
      this.bots.set(bot.id, { ...bot, clientId: null });
    });
    this.clients.delete(id);
  }

  async getClientStats(clientId: number): Promise<{ botCount: number; totalRevenue: number }> {
    const clientBots = await this.getBotsByClientId(clientId);
    const botCount = clientBots.length;

    let totalRevenue = 0;
    for (const bot of clientBots) {
      const botAnalytics = await this.getAnalyticsByBotId(bot.id);
      totalRevenue += botAnalytics.reduce((sum, a) => sum + parseFloat(a.revenue || "0"), 0);
    }

    return { botCount, totalRevenue };
  }

  async getClientRevenue(clientId: number): Promise<{ totalRevenue: number; botCount: number }> {
    const clientBots = Array.from(this.bots.values()).filter(bot => bot.clientId === clientId);
    let totalRevenue = 0;
    for (const bot of clientBots) {
      const botAnalytics = Array.from(this.analytics.values()).filter(a => a.botId === bot.id);
      totalRevenue += botAnalytics.reduce((sum, a) => sum + parseFloat(a.revenue || "0"), 0);
    }
    return { totalRevenue, botCount: clientBots.length };
  }

  // Social Account methods
  async getSocialAccountsByUserId(userId: number): Promise<SocialAccount[]> {
    return Array.from(this.socialAccounts.values()).filter(account => account.userId === userId);
  }

  async getSocialAccountsByPlatform(userId: number, platform: string): Promise<SocialAccount[]> {
    return Array.from(this.socialAccounts.values()).filter(
      account => account.userId === userId && account.platform === platform
    );
  }

  async getSocialAccount(id: number): Promise<SocialAccount | undefined> {
    return this.socialAccounts.get(id);
  }

  async createSocialAccount(insertAccount: InsertSocialAccount): Promise<SocialAccount> {
    const id = this.currentSocialAccountId++;
    const account: SocialAccount = {
      ...insertAccount,
      id,
      accountHandle: insertAccount.accountHandle || null,
      credentialType: insertAccount.credentialType || "api_key",
      status: insertAccount.status || "active",
      lastVerified: insertAccount.lastVerified || null,
      lastError: insertAccount.lastError || null,
      metadata: insertAccount.metadata || null,
      createdAt: new Date(),
      updatedAt: new Date()
    };
    this.socialAccounts.set(id, account);
    return account;
  }

  async updateSocialAccount(id: number, updates: Partial<SocialAccount>): Promise<SocialAccount> {
    const account = this.socialAccounts.get(id);
    if (!account) throw new Error("Social account not found");
    const updatedAccount = { ...account, ...updates, updatedAt: new Date() };
    this.socialAccounts.set(id, updatedAccount);
    return updatedAccount;
  }

  async deleteSocialAccount(id: number): Promise<void> {
    // Unlink any bots using this account
    const linkedBots = Array.from(this.bots.values()).filter(bot => bot.socialAccountId === id);
    linkedBots.forEach(bot => {
      this.bots.set(bot.id, { ...bot, socialAccountId: null });
    });
    this.socialAccounts.delete(id);
  }

  async verifySocialAccountOwnership(accountId: number, userId: number): Promise<boolean> {
    const account = this.socialAccounts.get(accountId);
    return account?.userId === userId;
  }

  // Bot methods
  async getBotsByUserId(userId: number): Promise<Bot[]> {
    return Array.from(this.bots.values()).filter(bot => bot.userId === userId);
  }

  async getBotsByClientId(clientId: number): Promise<Bot[]> {
    return Array.from(this.bots.values()).filter(bot => bot.clientId === clientId);
  }

  async getBotsBySocialAccountId(socialAccountId: number): Promise<Bot[]> {
    return Array.from(this.bots.values()).filter(bot => bot.socialAccountId === socialAccountId);
  }

  async getBot(id: number): Promise<Bot | undefined> {
    return this.bots.get(id);
  }

  async createBot(insertBot: InsertBot): Promise<Bot> {
    const id = this.currentBotId++;
    const bot: Bot = {
      ...insertBot,
      id,
      clientId: insertBot.clientId || null,
      socialAccountId: insertBot.socialAccountId || null,
      description: insertBot.description || null,
      config: insertBot.config || null,
      status: "active",
      metrics: { posts: 0, engagement: 0, conversions: 0 },
      createdAt: new Date()
    };
    this.bots.set(id, bot);
    return bot;
  }

  async updateBot(id: number, updates: Partial<Bot>): Promise<Bot> {
    const bot = this.bots.get(id);
    if (!bot) throw new Error("Bot not found");
    const updatedBot = { ...bot, ...updates };
    this.bots.set(id, updatedBot);
    return updatedBot;
  }

  async updateBotStatus(id: number, status: string): Promise<Bot> {
    const bot = this.bots.get(id);
    if (!bot) throw new Error("Bot not found");
    const updatedBot = { ...bot, status };
    this.bots.set(id, updatedBot);
    return updatedBot;
  }

  async deleteBot(id: number): Promise<void> {
    this.bots.delete(id);
  }

  // Bot Template methods
  async getAllBotTemplates(): Promise<BotTemplate[]> {
    return Array.from(this.botTemplates.values());
  }

  async getBotTemplatesByCategory(category: string): Promise<BotTemplate[]> {
    return Array.from(this.botTemplates.values()).filter(template => template.category === category);
  }

  async getBotTemplate(id: number): Promise<BotTemplate | undefined> {
    return this.botTemplates.get(id);
  }

  async createBotTemplate(insertTemplate: InsertBotTemplate): Promise<BotTemplate> {
    const id = this.currentTemplateId++;
    const template: BotTemplate = {
      ...insertTemplate,
      id,
      description: insertTemplate.description || null,
      isPremium: insertTemplate.isPremium || false,
      price: insertTemplate.price || null,
      imageUrl: insertTemplate.imageUrl || null,
      config: insertTemplate.config || null,
      rating: insertTemplate.rating ?? null,
      reviewCount: insertTemplate.reviewCount ?? null,
      createdAt: new Date()
    };
    this.botTemplates.set(id, template);
    return template;
  }

  async updateBotTemplate(id: number, updates: Partial<InsertBotTemplate>): Promise<BotTemplate> {
    const existing = this.botTemplates.get(id);
    if (!existing) throw new Error("Template not found");
    const updated: BotTemplate = { ...existing, ...updates };
    this.botTemplates.set(id, updated);
    return updated;
  }

  async deleteBotTemplate(id: number): Promise<void> {
    this.botTemplates.delete(id);
  }

  // Analytics methods
  async getAnalyticsByUserId(userId: number): Promise<Analytics[]> {
    return Array.from(this.analytics.values()).filter(analytic => analytic.userId === userId);
  }

  async getAnalyticsByBotId(botId: number): Promise<Analytics[]> {
    return Array.from(this.analytics.values()).filter(analytic => analytic.botId === botId);
  }

  async createAnalytics(insertAnalytics: InsertAnalytics): Promise<Analytics> {
    const id = this.currentAnalyticsId++;
    const analytic: Analytics = {
      ...insertAnalytics,
      id,
      botId: insertAnalytics.botId || null,
      revenue: insertAnalytics.revenue || "0",
      engagement: insertAnalytics.engagement || "0",
      posts: insertAnalytics.posts || 0,
      clicks: insertAnalytics.clicks || 0,
      conversions: insertAnalytics.conversions || 0,
      date: new Date()
    };
    this.analytics.set(id, analytic);
    return analytic;
  }

  async getRevenueMetrics(userId: number): Promise<{ totalRevenue: number; monthlyGrowth: number }> {
    const userAnalytics = await this.getAnalyticsByUserId(userId);
    const totalRevenue = userAnalytics.reduce((sum, a) => sum + parseFloat(a.revenue || "0"), 0);
    // Real month-over-month revenue growth, matching DatabaseStorage.
    // (This used to return a hardcoded constant.) 0 when there is no
    // previous-month revenue to compare against.
    const now = new Date();
    const thisMonth = now.getMonth();
    const thisYear = now.getFullYear();
    const prevMonth = thisMonth === 0 ? 11 : thisMonth - 1;
    const prevYear = thisMonth === 0 ? thisYear - 1 : thisYear;
    let current = 0;
    let previous = 0;
    for (const a of userAnalytics) {
      if (!a.date) continue;
      const d = new Date(a.date);
      const revenue = parseFloat(a.revenue || "0");
      if (d.getFullYear() === thisYear && d.getMonth() === thisMonth) current += revenue;
      else if (d.getFullYear() === prevYear && d.getMonth() === prevMonth) previous += revenue;
    }
    const monthlyGrowth = previous > 0 ? ((current - previous) / previous) * 100 : 0;
    return { totalRevenue, monthlyGrowth };
  }

  async getEngagementMetrics(userId: number): Promise<{ avgEngagement: number; totalPosts: number }> {
    const userAnalytics = await this.getAnalyticsByUserId(userId);
    const totalPosts = userAnalytics.reduce((sum, a) => sum + (a.posts || 0), 0);
    const avgEngagement = userAnalytics.length > 0
      ? userAnalytics.reduce((sum, a) => sum + parseFloat(a.engagement || "0"), 0) / userAnalytics.length
      : 0;
    return { avgEngagement, totalPosts };
  }

  // Scheduled Post methods
  async getScheduledPostsByUserId(userId: number): Promise<ScheduledPost[]> {
    return Array.from(this.scheduledPosts.values())
      .filter(post => post.userId === userId)
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  }

  async getDueScheduledPosts(): Promise<ScheduledPost[]> {
    const now = new Date();
    return Array.from(this.scheduledPosts.values()).filter(
      post => post.status === "scheduled" && new Date(post.scheduledAt) <= now
    );
  }

  async markScheduledPostPublished(id: number, platformPostId?: string): Promise<void> {
    const post = this.scheduledPosts.get(id);
    if (post) {
    this.scheduledPosts.set(id, { ...post, status: "published", failureReason: null, ...(platformPostId ? { platformPostId } : {}) });
    }
  }

  async markScheduledPostFailed(id: number, error?: string): Promise<void> {
    const post = this.scheduledPosts.get(id);
    if (post) {
      this.scheduledPosts.set(id, { ...post, status: "failed", failureReason: error ?? null });
    }
  }

  async retryScheduledPost(id: number, userId: number, scheduledAt?: string): Promise<ScheduledPost | undefined> {
    const post = this.scheduledPosts.get(id);
    if (!post || post.userId !== userId || post.status !== "failed") return undefined;
    const updated = { ...post, status: "scheduled" as const, failureReason: null, ...(scheduledAt ? { scheduledAt } : {}) };
    this.scheduledPosts.set(id, updated);
    return updated;
  }

  async createScheduledPost(post: InsertScheduledPost): Promise<ScheduledPost> {
    const id = this.currentScheduledPostId++;
    const userPosts = Array.from(this.scheduledPosts.values()).filter(p => p.userId === post.userId);
    const maxOrder = userPosts.reduce((max, p) => Math.max(max, p.sortOrder ?? 0), -1);
    const newPost: ScheduledPost = { ...post, id, status: post.status || "scheduled", failureReason: post.failureReason ?? null, sortOrder: maxOrder + 1, createdAt: new Date() };
    this.scheduledPosts.set(id, newPost);
    return newPost;
  }

  async updateScheduledPost(id: number, userId: number, updates: Partial<Pick<ScheduledPost, "platform" | "content" | "scheduledAt">>): Promise<ScheduledPost | undefined> {
    const post = this.scheduledPosts.get(id);
    if (!post || post.userId !== userId) return undefined;
    const updatedPost = { ...post, ...updates };
    this.scheduledPosts.set(id, updatedPost);
    return updatedPost;
  }

  async deleteScheduledPost(id: number, userId: number): Promise<boolean> {
    const post = this.scheduledPosts.get(id);
    if (!post || post.userId !== userId) return false;
    this.scheduledPosts.delete(id);
    return true;
  }

  async deletePublishedPosts(userId: number): Promise<number> {
    const toDelete = Array.from(this.scheduledPosts.values()).filter(p => p.userId === userId && p.status === "published");
    toDelete.forEach(p => this.scheduledPosts.delete(p.id));
    return toDelete.length;
  }

  async reorderScheduledPosts(userId: number, orderedIds: number[]): Promise<void> {
    for (let i = 0; i < orderedIds.length; i++) {
      const post = this.scheduledPosts.get(orderedIds[i]);
      if (post && post.userId === userId) {
        this.scheduledPosts.set(orderedIds[i], { ...post, sortOrder: i });
      }
    }
  }

  // Draft methods (in-memory)
  private draftsMap: Map<number, Draft> = new Map();
  private aiGenerationUsageMap: Map<string, number> = new Map();
  private currentDraftId: number = 1;

  async getDraftsByUserId(userId: number): Promise<Draft[]> {
    return Array.from(this.draftsMap.values()).filter(d => d.userId === userId);
  }

  async createDraft(draft: InsertDraft): Promise<Draft> {
    const id = this.currentDraftId++;
    const newDraft: Draft = { ...draft, id, createdAt: new Date() };
    this.draftsMap.set(id, newDraft);
    return newDraft;
  }

  async updateDraft(id: number, userId: number, updates: Partial<Pick<Draft, "topic" | "content" | "platform" | "tone">>): Promise<Draft | undefined> {
    const draft = this.draftsMap.get(id);
    if (!draft || draft.userId !== userId) return undefined;
    const updated: Draft = { ...draft, ...updates };
    this.draftsMap.set(id, updated);
    return updated;
  }

  async deleteDraft(id: number, userId: number): Promise<boolean> {
    const draft = this.draftsMap.get(id);
    if (!draft || draft.userId !== userId) return false;
    this.draftsMap.delete(id);
    return true;
  }

  // AI generation usage methods (in-memory fallback, used only when the
  // app runs without a database; with a database configured the counts
  // live in the ai_generation_usage table via DatabaseStorage)
  async getAiGenerationCount(userId: number, usageDate: string): Promise<number> {
    return this.aiGenerationUsageMap.get(`${userId}:${usageDate}`) ?? 0;
  }

  async incrementAiGenerationCount(userId: number, usageDate: string): Promise<number> {
    const key = `${userId}:${usageDate}`;
    const next = (this.aiGenerationUsageMap.get(key) ?? 0) + 1;
    this.aiGenerationUsageMap.set(key, next);
    return next;
  }

  // Password reset token methods (in-memory fallback)
  private passwordResetTokensMap: Map<number, PasswordResetToken> = new Map();
  private currentPasswordResetTokenId: number = 1;

  async createPasswordResetToken(token: InsertPasswordResetToken): Promise<PasswordResetToken> {
    const id = this.currentPasswordResetTokenId++;
    const row: PasswordResetToken = {
      id,
      userId: token.userId,
      tokenHash: token.tokenHash,
      expiresAt: token.expiresAt,
      usedAt: token.usedAt ?? null,
      createdAt: new Date(),
    };
    this.passwordResetTokensMap.set(id, row);
    return row;
  }

  async getPasswordResetTokenByHash(tokenHash: string): Promise<PasswordResetToken | undefined> {
    return Array.from(this.passwordResetTokensMap.values()).find((t) => t.tokenHash === tokenHash);
  }

  async markPasswordResetTokenUsed(id: number): Promise<void> {
    const row = this.passwordResetTokensMap.get(id);
    if (row) {
      this.passwordResetTokensMap.set(id, { ...row, usedAt: new Date() });
    }
  }

  async invalidatePasswordResetTokensForUser(userId: number, exceptId?: number): Promise<void> {
    for (const [id, row] of this.passwordResetTokensMap) {
      if (row.userId === userId && row.usedAt === null && id !== exceptId) {
        this.passwordResetTokensMap.set(id, { ...row, usedAt: new Date() });
      }
    }
  }
}

// Use DatabaseStorage when any database credentials are configured.
// This mirrors the connection-string logic in server/db.ts: either DATABASE_URL
// or the individual PG* variables (PGHOST + PGUSER + PGPASSWORD + PGDATABASE)
// are sufficient to attempt a connection.
const hasDatabaseConfig =
  !!process.env.DATABASE_URL ||
  !!(process.env.PGHOST && process.env.PGUSER && process.env.PGPASSWORD && process.env.PGDATABASE);

export const storage = hasDatabaseConfig ? new DatabaseStorage() : new MemStorage();
