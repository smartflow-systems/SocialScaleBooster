import { type InsertBotTemplate } from "@shared/schema";
import { storage } from "./storage";

// Honest starter catalogue: every template is a stored setup for something
// the product actually does today — scheduling posts to a Facebook Page and
// generating captions with AI. No ratings or review counts are seeded (real
// reviews don't exist yet, so the fields stay null and the marketplace does
// not render them), and no template carries a price: templates are included
// with the plans, with premium templates gated on the premium plan.
const DEFAULT_TEMPLATES: InsertBotTemplate[] = [
  {
    name: "Facebook Daily Post Scheduler",
    category: "scheduling",
    platform: "facebook",
    description: "A starter setup for scheduling one post a day to your Facebook Page.",
    isPremium: false,
    price: null,
    imageUrl: "https://images.unsplash.com/photo-1432888498266-38ffec3eaf0a?w=400&h=200&fit=crop",
    config: { postSchedule: "daily", postsPerDay: 1 },
    rating: null,
    reviewCount: null,
  },
  {
    name: "Facebook Weekday Scheduler",
    category: "scheduling",
    platform: "facebook",
    description: "Weekday-only scheduling setup for your Facebook Page — five posts a week, Monday to Friday.",
    isPremium: false,
    price: null,
    imageUrl: "https://images.unsplash.com/photo-1506784983877-45594efa4cbe?w=400&h=200&fit=crop",
    config: { postSchedule: "weekdays", postsPerWeek: 5 },
    rating: null,
    reviewCount: null,
  },
  {
    name: "AI Caption Starter — Everyday Posts",
    category: "content",
    platform: "facebook",
    description: "Caption-generation setup for everyday Facebook posts, written in your business's voice.",
    isPremium: false,
    price: null,
    imageUrl: "https://images.unsplash.com/photo-1499750310107-5fef28a66643?w=400&h=200&fit=crop",
    config: { captionTone: "friendly", hashtagSuggestions: true },
    rating: null,
    reviewCount: null,
  },
  {
    name: "Facebook Community Posts",
    category: "community",
    platform: "facebook",
    description: "Scheduling setup for regular community posts — questions, tips and updates for your followers.",
    isPremium: false,
    price: null,
    imageUrl: "https://images.unsplash.com/photo-1529156069898-49953e39b3ac?w=400&h=200&fit=crop",
    config: { postSchedule: "weekly", postsPerWeek: 3 },
    rating: null,
    reviewCount: null,
  },
  {
    name: "AI Caption Starter — Offers & Promotions",
    category: "content",
    platform: "facebook",
    description: "Caption-generation setup for sales, offers and promotions on your Facebook Page.",
    isPremium: true,
    price: null,
    imageUrl: "https://images.unsplash.com/photo-1607083206968-13611e3d76db?w=400&h=200&fit=crop",
    config: { captionTone: "promotional", hashtagSuggestions: true },
    rating: null,
    reviewCount: null,
  },
  {
    name: "Facebook Launch Week Planner",
    category: "planning",
    platform: "facebook",
    description: "A one-week burst of scheduled Facebook posts for a launch or special offer.",
    isPremium: true,
    price: null,
    imageUrl: "https://images.unsplash.com/photo-1497366216548-37526070297c?w=400&h=200&fit=crop",
    config: { postSchedule: "daily", campaignLengthDays: 7 },
    rating: null,
    reviewCount: null,
  },
];

export async function seedBotTemplates() {
  const existing = await storage.getAllBotTemplates();
  if (existing.length > 0) return;
  for (const tpl of DEFAULT_TEMPLATES) {
    await storage.createBotTemplate(tpl);
  }
  console.log(`[seed] inserted ${DEFAULT_TEMPLATES.length} default bot templates`);
}
