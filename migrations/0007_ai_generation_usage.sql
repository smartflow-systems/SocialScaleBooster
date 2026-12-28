CREATE TABLE IF NOT EXISTS "ai_generation_usage" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"usage_date" text NOT NULL,
	"generation_count" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "ai_generation_usage_user_date_unique" ON "ai_generation_usage" ("user_id","usage_date");
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "ai_generation_usage" ADD CONSTRAINT "ai_generation_usage_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
	WHEN duplicate_object THEN null;
END $$;
