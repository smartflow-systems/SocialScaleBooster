-- Marketplace honesty: the originally seeded bot templates carried invented
-- star ratings, review counts and price tags that were never charged.
-- Neutralise those fields on the seeded rows (matched by their exact seeded
-- names). Idempotent: re-running leaves the rows unchanged.
UPDATE "bot_templates" SET "rating" = NULL, "review_count" = NULL, "price" = NULL WHERE "name" IN ('Instagram Growth Bot', 'Twitter Engagement Assistant', 'LinkedIn Lead Generator', 'TikTok Trend Rider', 'Facebook Community Manager', 'Agency White-Label Suite');
