CREATE TYPE "public"."coordinator_application_status" AS ENUM('SUBMITTED', 'APPROVED', 'REJECTED');--> statement-breakpoint
CREATE TABLE "coordinator_application_files" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"application_id" uuid NOT NULL,
	"file_name" text NOT NULL,
	"mime_type" text NOT NULL,
	"byte_size" integer NOT NULL,
	"checksum" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "coordinator_applications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"full_name" text NOT NULL,
	"phone_enc" text NOT NULL,
	"phone_hash" text NOT NULL,
	"position" text NOT NULL,
	"community_name" text NOT NULL,
	"status" "coordinator_application_status" DEFAULT 'SUBMITTED' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "coordinator_application_files" ADD CONSTRAINT "coordinator_application_files_application_id_coordinator_applications_id_fk" FOREIGN KEY ("application_id") REFERENCES "public"."coordinator_applications"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "coordinator_application_files_application_idx" ON "coordinator_application_files" USING btree ("application_id");--> statement-breakpoint
CREATE INDEX "coordinator_applications_phone_idx" ON "coordinator_applications" USING btree ("phone_hash");