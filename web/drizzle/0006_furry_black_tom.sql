CREATE TABLE "admins" (
	"user_id" text PRIMARY KEY NOT NULL
);
--> statement-breakpoint
CREATE TABLE "series_types" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"drives" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"extensions" text[] DEFAULT '{}'::text[] NOT NULL,
	CONSTRAINT "series_types_name_unique" UNIQUE("name")
);
--> statement-breakpoint
ALTER TABLE "items" ADD COLUMN "tags" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "meeting_series" ADD COLUMN "type_id" uuid;--> statement-breakpoint
ALTER TABLE "topics" ADD COLUMN "tags" text[] DEFAULT '{}'::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "admins" ADD CONSTRAINT "admins_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meeting_series" ADD CONSTRAINT "meeting_series_type_id_series_types_id_fk" FOREIGN KEY ("type_id") REFERENCES "public"."series_types"("id") ON DELETE set null ON UPDATE no action;