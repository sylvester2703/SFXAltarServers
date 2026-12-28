ALTER TABLE "website_settings" ALTER COLUMN "parish_name" SET DEFAULT 'St. Francis Xavier''s Church, Chinchwad';--> statement-breakpoint
ALTER TABLE "website_settings" ALTER COLUMN "ministry_name" SET DEFAULT 'SFX ALTAR SERVERS';--> statement-breakpoint
ALTER TABLE "altar_server_profiles" ADD COLUMN "father_email" text;--> statement-breakpoint
ALTER TABLE "altar_server_profiles" ADD COLUMN "mother_email" text;--> statement-breakpoint
ALTER TABLE "registration_applications" ADD COLUMN "father_email" text;--> statement-breakpoint
ALTER TABLE "registration_applications" ADD COLUMN "mother_email" text;