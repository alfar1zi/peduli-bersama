CREATE TYPE "public"."claim_status" AS ENUM('ACTIVE', 'RELEASED', 'EXPIRED', 'COMPLETED');--> statement-breakpoint
CREATE TYPE "public"."close_outcome" AS ENUM('FULFILLED', 'CANCELLED', 'DECLINED', 'EXPIRED');--> statement-breakpoint
CREATE TYPE "public"."community_type" AS ENUM('CLUSTER', 'RT_RW', 'APARTMENT', 'GROUP');--> statement-breakpoint
CREATE TYPE "public"."consent_method" AS ENUM('SELF_IN_APP', 'VERBAL_TO_COORDINATOR', 'CAREGIVER');--> statement-breakpoint
CREATE TYPE "public"."consent_status" AS ENUM('NONE', 'RECORDED');--> statement-breakpoint
CREATE TYPE "public"."contact_via" AS ENUM('SELF', 'COORDINATOR', 'CAREGIVER');--> statement-breakpoint
CREATE TYPE "public"."handover_mode" AS ENUM('PICKUP_POINT', 'DOOR_DELIVERY');--> statement-breakpoint
CREATE TYPE "public"."membership_role" AS ENUM('MEMBER', 'COORDINATOR');--> statement-breakpoint
CREATE TYPE "public"."membership_status" AS ENUM('PENDING', 'ACTIVE', 'SUSPENDED');--> statement-breakpoint
CREATE TYPE "public"."offer_status" AS ENUM('OPEN', 'MATCHED', 'CLOSED', 'EXPIRED');--> statement-breakpoint
CREATE TYPE "public"."otp_kind" AS ENUM('LOGIN', 'COORDINATOR_ISSUED');--> statement-breakpoint
CREATE TYPE "public"."request_category" AS ENUM('STAPLE_FOOD', 'COOKED_MEAL', 'BABY_OR_SPECIAL_FOOD');--> statement-breakpoint
CREATE TYPE "public"."request_kind" AS ENUM('FOOD', 'ERRAND', 'CHECKIN', 'REPAIR', 'LABOR');--> statement-breakpoint
CREATE TYPE "public"."request_state" AS ENUM('SUBMITTED', 'NEEDS_INFO', 'VERIFIED', 'CLAIMED', 'HANDED_OVER', 'DELIVERED', 'CLOSED', 'DECLINED', 'CANCELLED', 'EXPIRED');--> statement-breakpoint
CREATE TYPE "public"."tip_status" AS ENUM('NEW', 'CHECKING', 'CONVERTED', 'DISMISSED');--> statement-breakpoint
CREATE TYPE "public"."urgency" AS ENUM('NORMAL', 'URGENT');--> statement-breakpoint
CREATE TABLE "claims" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"request_id" uuid NOT NULL,
	"helper_user_id" uuid NOT NULL,
	"status" "claim_status" DEFAULT 'ACTIVE' NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"dropped_off_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "communities" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"type" "community_type" NOT NULL,
	"timezone" text DEFAULT 'Asia/Jakarta' NOT NULL,
	"settings" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"community_id" uuid NOT NULL,
	"entity_type" text NOT NULL,
	"entity_id" uuid NOT NULL,
	"type" text NOT NULL,
	"actor_user_id" uuid,
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	"meta" jsonb DEFAULT '{}'::jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "handover_points" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"community_id" uuid NOT NULL,
	"name" text NOT NULL,
	"instructions" text NOT NULL,
	"active" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "invites" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"community_id" uuid NOT NULL,
	"phone_hash" text,
	"code_hash" text,
	"created_by" uuid NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "memberships" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"community_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"role" "membership_role" DEFAULT 'MEMBER' NOT NULL,
	"status" "membership_status" DEFAULT 'PENDING' NOT NULL,
	"joined_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "needers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"community_id" uuid NOT NULL,
	"user_id" uuid,
	"private_label" text NOT NULL,
	"cannot_leave_home" boolean DEFAULT false NOT NULL,
	"contact_via" "contact_via" DEFAULT 'SELF' NOT NULL,
	"caregiver_user_id" uuid,
	"consent_status" "consent_status" DEFAULT 'NONE' NOT NULL,
	"consent_method" "consent_method",
	"consent_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "notifications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"community_id" uuid NOT NULL,
	"type" text NOT NULL,
	"payload" jsonb NOT NULL,
	"read_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "offers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"community_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"summary" text NOT NULL,
	"quantity_text" text NOT NULL,
	"available_until" timestamp with time zone NOT NULL,
	"drop_off_note" text,
	"status" "offer_status" DEFAULT 'OPEN' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "otp_codes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"phone_hash" text NOT NULL,
	"kind" "otp_kind" DEFAULT 'LOGIN' NOT NULL,
	"code_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"consumed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"community_id" uuid NOT NULL,
	"needer_id" uuid NOT NULL,
	"created_by_user_id" uuid NOT NULL,
	"kind" "request_kind" DEFAULT 'FOOD' NOT NULL,
	"category" "request_category" NOT NULL,
	"household_size" integer NOT NULL,
	"days" integer NOT NULL,
	"fit_tags" text[] DEFAULT '{}' NOT NULL,
	"urgency" "urgency" DEFAULT 'NORMAL' NOT NULL,
	"handover_mode" "handover_mode" DEFAULT 'PICKUP_POINT' NOT NULL,
	"handover_point_id" uuid,
	"private_note" text,
	"public_card" jsonb,
	"state" "request_state" DEFAULT 'SUBMITTED' NOT NULL,
	"close_outcome" "close_outcome",
	"submitted_at" timestamp with time zone DEFAULT now() NOT NULL,
	"verified_at" timestamp with time zone,
	"closed_at" timestamp with time zone,
	"expires_at" timestamp with time zone,
	CONSTRAINT "requests_public_card_required_when_visible" CHECK (NOT ("requests"."state" IN ('VERIFIED','CLAIMED','HANDED_OVER','DELIVERED','CLOSED') AND "requests"."public_card" IS NULL))
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"token_hash" text NOT NULL,
	"user_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"last_seen_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tips" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"community_id" uuid NOT NULL,
	"from_user_id" uuid NOT NULL,
	"body" text NOT NULL,
	"location_hint" text,
	"status" "tip_status" DEFAULT 'NEW' NOT NULL,
	"handled_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"phone_enc" text NOT NULL,
	"phone_hash" text NOT NULL,
	"display_name" text NOT NULL,
	"locale" text DEFAULT 'id' NOT NULL,
	"text_size" text DEFAULT 'normal' NOT NULL,
	"high_contrast" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "claims" ADD CONSTRAINT "claims_request_id_requests_id_fk" FOREIGN KEY ("request_id") REFERENCES "public"."requests"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "claims" ADD CONSTRAINT "claims_helper_user_id_users_id_fk" FOREIGN KEY ("helper_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_community_id_communities_id_fk" FOREIGN KEY ("community_id") REFERENCES "public"."communities"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_actor_user_id_users_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "handover_points" ADD CONSTRAINT "handover_points_community_id_communities_id_fk" FOREIGN KEY ("community_id") REFERENCES "public"."communities"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invites" ADD CONSTRAINT "invites_community_id_communities_id_fk" FOREIGN KEY ("community_id") REFERENCES "public"."communities"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invites" ADD CONSTRAINT "invites_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "memberships" ADD CONSTRAINT "memberships_community_id_communities_id_fk" FOREIGN KEY ("community_id") REFERENCES "public"."communities"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "memberships" ADD CONSTRAINT "memberships_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "needers" ADD CONSTRAINT "needers_community_id_communities_id_fk" FOREIGN KEY ("community_id") REFERENCES "public"."communities"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "needers" ADD CONSTRAINT "needers_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "needers" ADD CONSTRAINT "needers_caregiver_user_id_users_id_fk" FOREIGN KEY ("caregiver_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_community_id_communities_id_fk" FOREIGN KEY ("community_id") REFERENCES "public"."communities"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "offers" ADD CONSTRAINT "offers_community_id_communities_id_fk" FOREIGN KEY ("community_id") REFERENCES "public"."communities"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "offers" ADD CONSTRAINT "offers_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "requests" ADD CONSTRAINT "requests_community_id_communities_id_fk" FOREIGN KEY ("community_id") REFERENCES "public"."communities"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "requests" ADD CONSTRAINT "requests_needer_id_needers_id_fk" FOREIGN KEY ("needer_id") REFERENCES "public"."needers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "requests" ADD CONSTRAINT "requests_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "requests" ADD CONSTRAINT "requests_handover_point_id_handover_points_id_fk" FOREIGN KEY ("handover_point_id") REFERENCES "public"."handover_points"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tips" ADD CONSTRAINT "tips_community_id_communities_id_fk" FOREIGN KEY ("community_id") REFERENCES "public"."communities"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tips" ADD CONSTRAINT "tips_from_user_id_users_id_fk" FOREIGN KEY ("from_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tips" ADD CONSTRAINT "tips_handled_by_users_id_fk" FOREIGN KEY ("handled_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "claims_one_live" ON "claims" USING btree ("request_id") WHERE "claims"."status" IN ('ACTIVE','COMPLETED');--> statement-breakpoint
CREATE INDEX "claims_request_idx" ON "claims" USING btree ("request_id");--> statement-breakpoint
CREATE INDEX "events_community_type_idx" ON "events" USING btree ("community_id","type");--> statement-breakpoint
CREATE INDEX "handover_points_community_idx" ON "handover_points" USING btree ("community_id");--> statement-breakpoint
CREATE INDEX "invites_community_idx" ON "invites" USING btree ("community_id");--> statement-breakpoint
CREATE UNIQUE INDEX "memberships_community_user_unique" ON "memberships" USING btree ("community_id","user_id");--> statement-breakpoint
CREATE INDEX "memberships_community_idx" ON "memberships" USING btree ("community_id");--> statement-breakpoint
CREATE INDEX "needers_community_idx" ON "needers" USING btree ("community_id");--> statement-breakpoint
CREATE INDEX "notifications_user_idx" ON "notifications" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "offers_community_idx" ON "offers" USING btree ("community_id");--> statement-breakpoint
CREATE INDEX "otp_codes_phone_idx" ON "otp_codes" USING btree ("phone_hash");--> statement-breakpoint
CREATE INDEX "requests_community_state_idx" ON "requests" USING btree ("community_id","state");--> statement-breakpoint
CREATE UNIQUE INDEX "sessions_token_hash_unique" ON "sessions" USING btree ("token_hash");--> statement-breakpoint
CREATE INDEX "tips_community_idx" ON "tips" USING btree ("community_id");--> statement-breakpoint
CREATE UNIQUE INDEX "users_phone_hash_unique" ON "users" USING btree ("phone_hash");