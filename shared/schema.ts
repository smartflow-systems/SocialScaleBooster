import { pgTable, text, serial, integer, boolean, timestamp, decimal, jsonb, uniqueIndex } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
  email: text("email"),
  orgId: text("org_id"), // SFS-Backend SSO: maps to SFSTokenPayload.orgId
  businessName: text("business_name"),
  isPremium: boolean("is_premium").default(false),
  isAdmin: boolean("is_admin").default(false),
  stripeCustomerId: text("stripe_customer_id"),
  stripeSubscriptionId: text("stripe_subscription_id"),
  botCount: integer("bot_count").default(0),
  notificationPrefs: jsonb("notification_prefs"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const clients = pgTable("clients", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  name: text("name").notNull(),
  businessName: text("business_name").notNull(),
  contactEmail: text("contact_email"),
  contactPhone: text("contact_phone"),
  email: text("email"),
  phone: text("phone"),
  industry: text("industry"),
  monthlyFee: decimal("monthly_fee", { precision: 10, scale: 2 }).notNull(),
  status: text("status").default("active"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Social accounts table for multi-account support
export const socialAccounts = pgTable("social_accounts", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  platform: text("platform").notNull(), // 'instagram', 'tiktok', 'facebook', 'twitter', 'youtube'
  accountName: text("account_name").notNull(), // Display name (e.g., "Main Store", "Personal Brand")
  accountHandle: text("account_handle"), // @handle or username on the platform
  encryptedCredentials: text("encrypted_credentials").notNull(), // AES-256-GCM encrypted
  credentialType: text("credential_type").default("api_key"), // 'api_key', 'oauth', 'access_token'
  status: text("status").default("active"), // 'active', 'disconnected', 'error'
  lastVerified: timestamp("last_verified"),
  lastError: text("last_error"),
  metadata: jsonb("metadata"), // Additional platform-specific data
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const bots = pgTable("bots", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  clientId: integer("client_id").references(() => clients.id), // Link bot to a client
  socialAccountId: integer("social_account_id").references(() => socialAccounts.id), // Link to connected social account
  name: text("name").notNull(),
  description: text("description"),
  platform: text("platform").notNull(),
  status: text("status").default("active"),
  config: jsonb("config"),
  metrics: jsonb("metrics"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const botTemplates = pgTable("bot_templates", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  category: text("category").notNull(),
  platform: text("platform").notNull(),
  isPremium: boolean("is_premium").default(false),
  price: decimal("price", { precision: 10, scale: 2 }),
  rating: decimal("rating", { precision: 3, scale: 2 }).default("0"),
  reviewCount: integer("review_count").default(0),
  config: jsonb("config"),
  imageUrl: text("image_url"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const analytics = pgTable("analytics", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  botId: integer("bot_id").references(() => bots.id),
  date: timestamp("date").defaultNow(),
  revenue: decimal("revenue", { precision: 10, scale: 2 }).default("0"),
  engagement: decimal("engagement", { precision: 5, scale: 2 }).default("0"),
  posts: integer("posts").default(0),
  clicks: integer("clicks").default(0),
  conversions: integer("conversions").default(0),
});

// Insert schemas
export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  createdAt: true,
});

export const insertClientSchema = createInsertSchema(clients).omit({
  id: true,
  createdAt: true,
});

export const insertSocialAccountSchema = createInsertSchema(socialAccounts).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertBotSchema = createInsertSchema(bots).omit({
  id: true,
  createdAt: true,
});

export const insertBotTemplateSchema = createInsertSchema(botTemplates).omit({
  id: true,
  createdAt: true,
});

export const insertAnalyticsSchema = createInsertSchema(analytics).omit({
  id: true,
  date: true,
});

// Scheduled Posts — persisted to DB
export const scheduledPosts = pgTable("scheduled_posts", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  platform: text("platform").notNull(),
  content: text("content").notNull(),
  scheduledAt: text("scheduled_at").notNull(),
  status: text("status").default("scheduled"),
  platformPostId: text("platform_post_id"),
  failureReason: text("failure_reason"),
  sortOrder: integer("sort_order").default(0),
  createdAt: timestamp("created_at").defaultNow(),
});

const _baseInsertScheduledPostSchema = createInsertSchema(scheduledPosts).omit({
  id: true,
  createdAt: true,
});

export const insertScheduledPostSchema = _baseInsertScheduledPostSchema.refine(
  (data) => {
    const d = new Date(data.scheduledAt);
    return !isNaN(d.getTime()) && d > new Date();
  },
  { message: "Scheduled date must be a valid date in the future", path: ["scheduledAt"] }
);

export const baseInsertScheduledPostSchema = _baseInsertScheduledPostSchema;

export type InsertScheduledPost = z.infer<typeof insertScheduledPostSchema>;
export type ScheduledPost = typeof scheduledPosts.$inferSelect;

// Drafts — persisted to DB
export const drafts = pgTable("drafts", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  topic: text("topic").notNull(),
  content: text("content").notNull(),
  platform: text("platform").notNull(),
  tone: text("tone").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertDraftSchema = createInsertSchema(drafts).omit({
  id: true,
  createdAt: true,
});

export type InsertDraft = z.infer<typeof insertDraftSchema>;
export type Draft = typeof drafts.$inferSelect;

// AI generation usage — one row per user per day, backing the free plan's
// daily AI generation limit (the subscribe page sells Starter as "Up to 3
// AI generations/day" and Pro/Agency as "Unlimited AI generations").
// usageDate is the Europe/London calendar day as YYYY-MM-DD text, so the
// limit resets at London midnight. Premium users are unlimited and are
// never counted, so rows only ever exist for free-plan users.
export const aiGenerationUsage = pgTable("ai_generation_usage", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  usageDate: text("usage_date").notNull(),
  generationCount: integer("generation_count").notNull().default(0),
  updatedAt: timestamp("updated_at").defaultNow(),
}, (table) => [
  uniqueIndex("ai_generation_usage_user_date_unique").on(table.userId, table.usageDate),
]);

// Password reset tokens: one row per reset request. Only the SHA-256 hash
// of the token is stored — the raw token exists only in the email link.
// A token is single-use (usedAt set on success) and expires 60 minutes
// after creation; requesting a new reset invalidates the user's other
// outstanding tokens.
export const passwordResetTokens = pgTable("password_reset_tokens", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  tokenHash: text("token_hash").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  usedAt: timestamp("used_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const insertAiGenerationUsageSchema = createInsertSchema(aiGenerationUsage).omit({
  id: true,
  updatedAt: true,
});

export type InsertAiGenerationUsage = z.infer<typeof insertAiGenerationUsageSchema>;
export type AiGenerationUsage = typeof aiGenerationUsage.$inferSelect;

// All pgTable objects — used by the startup health check to verify every
// table exists in the database without maintaining a separate manual list.
export const allTables = [
  users,
  clients,
  socialAccounts,
  bots,
  botTemplates,
  analytics,
  scheduledPosts,
  drafts,
  aiGenerationUsage,
  passwordResetTokens,
] as const;

// Types
export type PasswordResetToken = typeof passwordResetTokens.$inferSelect;
export type InsertPasswordResetToken = typeof passwordResetTokens.$inferInsert;
export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;
export type InsertClient = z.infer<typeof insertClientSchema>;
export type Client = typeof clients.$inferSelect;
export type InsertSocialAccount = z.infer<typeof insertSocialAccountSchema>;
export type SocialAccount = typeof socialAccounts.$inferSelect;
export type InsertBot = z.infer<typeof insertBotSchema>;
export type Bot = typeof bots.$inferSelect;
export type InsertBotTemplate = z.infer<typeof insertBotTemplateSchema>;
export type BotTemplate = typeof botTemplates.$inferSelect;
export type InsertAnalytics = z.infer<typeof insertAnalyticsSchema>;
export type Analytics = typeof analytics.$inferSelect;
