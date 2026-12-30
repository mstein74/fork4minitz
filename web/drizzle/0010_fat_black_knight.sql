ALTER TABLE "minutes" ADD COLUMN "meeting_form" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "minutes" ADD COLUMN "room" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "minutes" ADD COLUMN "video_url" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "minutes" ADD COLUMN "tools" text DEFAULT '' NOT NULL;