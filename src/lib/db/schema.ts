import { sql } from "drizzle-orm";
import {
  boolean,
  customType,
  check,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const communityType = pgEnum("community_type", [
  "CLUSTER",
  "RT_RW",
  "APARTMENT",
  "GROUP",
]);
export const membershipRole = pgEnum("membership_role", ["MEMBER", "COORDINATOR"]);
export const membershipStatus = pgEnum("membership_status", [
  "PENDING",
  "ACTIVE",
  "SUSPENDED",
]);
export const contactVia = pgEnum("contact_via", [
  "SELF",
  "COORDINATOR",
  "CAREGIVER",
]);
export const consentStatus = pgEnum("consent_status", ["NONE", "RECORDED"]);
export const consentMethod = pgEnum("consent_method", [
  "SELF_IN_APP",
  "VERBAL_TO_COORDINATOR",
  "CAREGIVER",
]);
export const requestKind = pgEnum("request_kind", [
  "FOOD",
  "ERRAND",
  "CHECKIN",
  "REPAIR",
  "LABOR",
]);
export const requestCategory = pgEnum("request_category", [
  "STAPLE_FOOD",
  "COOKED_MEAL",
  "BABY_OR_SPECIAL_FOOD",
]);
export const urgency = pgEnum("urgency", ["NORMAL", "IMPORTANT", "URGENT"]);
export const handoverMode = pgEnum("handover_mode", [
  "PICKUP_POINT",
  "DOOR_DELIVERY",
]);
export const requestState = pgEnum("request_state", [
  "SUBMITTED",
  "NEEDS_INFO",
  "VERIFIED",
  "CLAIMED",
  "HANDED_OVER",
  "DELIVERED",
  "CLOSED",
  "DECLINED",
  "CANCELLED",
  "EXPIRED",
]);
export const closeOutcome = pgEnum("close_outcome", [
  "FULFILLED",
  "CANCELLED",
  "DECLINED",
  "EXPIRED",
]);
export const claimStatus = pgEnum("claim_status", [
  "ACTIVE",
  "RELEASED",
  "EXPIRED",
  "COMPLETED",
]);
export const offerStatus = pgEnum("offer_status", [
  "OPEN",
  "MATCHED",
  "CLOSED",
  "EXPIRED",
]);
export const tipStatus = pgEnum("tip_status", [
  "NEW",
  "CHECKING",
  "CONVERTED",
  "DISMISSED",
]);
export const otpKind = pgEnum("otp_kind", ["LOGIN", "COORDINATOR_ISSUED"]);

export const communities = pgTable("communities", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  type: communityType("type").notNull(),
  timezone: text("timezone").notNull().default("Asia/Jakarta"),
  settings: jsonb("settings").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    phoneEnc: text("phone_enc").notNull(),
    phoneHash: text("phone_hash").notNull(),
    displayName: text("display_name").notNull(),
    position: text("position"),
    locale: text("locale").notNull().default("id"),
    textSize: text("text_size").notNull().default("normal"),
    highContrast: boolean("high_contrast").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (table) => [uniqueIndex("users_phone_hash_unique").on(table.phoneHash)],
);

export const memberships = pgTable(
  "memberships",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    communityId: uuid("community_id")
    .notNull()
    .references(() => communities.id),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    role: membershipRole("role").notNull().default("MEMBER"),
    status: membershipStatus("status").notNull().default("PENDING"),
    joinedAt: timestamp("joined_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("memberships_community_user_unique").on(table.communityId, table.userId),
    index("memberships_community_idx").on(table.communityId),
  ],
);

export const invites = pgTable(
  "invites",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    communityId: uuid("community_id")
    .notNull()
    .references(() => communities.id),
    phoneHash: text("phone_hash"),
    codeHash: text("code_hash"),
    createdBy: uuid("created_by")
      .notNull()
      .references(() => users.id),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
  },
  (table) => [index("invites_community_idx").on(table.communityId)],
);

export const needers = pgTable(
  "needers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    communityId: uuid("community_id")
    .notNull()
    .references(() => communities.id),
    userId: uuid("user_id").references(() => users.id),
    privateLabel: text("private_label").notNull(),
    cannotLeaveHome: boolean("cannot_leave_home").notNull().default(false),
    contactVia: contactVia("contact_via").notNull().default("SELF"),
    caregiverUserId: uuid("caregiver_user_id").references(() => users.id),
    consentStatus: consentStatus("consent_status").notNull().default("NONE"),
    consentMethod: consentMethod("consent_method"),
    consentAt: timestamp("consent_at", { withTimezone: true }),
  },
  (table) => [index("needers_community_idx").on(table.communityId)],
);

export const handoverPoints = pgTable(
  "handover_points",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    communityId: uuid("community_id")
    .notNull()
    .references(() => communities.id),
    name: text("name").notNull(),
    instructions: text("instructions").notNull(),
    active: boolean("active").notNull().default(true),
  },
  (table) => [index("handover_points_community_idx").on(table.communityId)],
);

export const requests = pgTable(
  "requests",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    communityId: uuid("community_id")
    .notNull()
    .references(() => communities.id),
    neederId: uuid("needer_id")
      .notNull()
      .references(() => needers.id),
    createdByUserId: uuid("created_by_user_id")
      .notNull()
      .references(() => users.id),
    kind: requestKind("kind").notNull().default("FOOD"),
    category: requestCategory("category").notNull(),
    householdSize: integer("household_size").notNull(),
    days: integer("days").notNull(),
    fitTags: text("fit_tags").array().notNull().default([]),
    urgency: urgency("urgency").notNull().default("NORMAL"),
    handoverMode: handoverMode("handover_mode").notNull().default("PICKUP_POINT"),
    handoverPointId: uuid("handover_point_id").references(() => handoverPoints.id),
    privateNote: text("private_note"),
    publicCard: jsonb("public_card"),
    state: requestState("state").notNull().default("SUBMITTED"),
    closeOutcome: closeOutcome("close_outcome"),
    submittedAt: timestamp("submitted_at", { withTimezone: true }).notNull().defaultNow(),
    verifiedAt: timestamp("verified_at", { withTimezone: true }),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
  },
  (table) => [
    index("requests_community_state_idx").on(table.communityId, table.state),
    check(
      "requests_public_card_required_when_visible",
      sql`NOT (${table.state} IN ('VERIFIED','CLAIMED','HANDED_OVER','DELIVERED','CLOSED') AND ${table.publicCard} IS NULL)`,
    ),
  ],
);

export const claims = pgTable(
  "claims",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    requestId: uuid("request_id")
      .notNull()
      .references(() => requests.id),
    helperUserId: uuid("helper_user_id")
      .notNull()
      .references(() => users.id),
    status: claimStatus("status").notNull().default("ACTIVE"),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    droppedOffAt: timestamp("dropped_off_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("claims_one_live")
      .on(table.requestId)
      .where(sql`${table.status} IN ('ACTIVE','COMPLETED')`),
    index("claims_request_idx").on(table.requestId),
  ],
);

export const offers = pgTable(
  "offers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    communityId: uuid("community_id")
    .notNull()
    .references(() => communities.id),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    summary: text("summary").notNull(),
    quantityText: text("quantity_text").notNull(),
    availableUntil: timestamp("available_until", { withTimezone: true }).notNull(),
    dropOffNote: text("drop_off_note"),
    status: offerStatus("status").notNull().default("OPEN"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("offers_community_idx").on(table.communityId)],
);

export const tips = pgTable(
  "tips",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    communityId: uuid("community_id")
    .notNull()
    .references(() => communities.id),
    fromUserId: uuid("from_user_id")
      .notNull()
      .references(() => users.id),
    body: text("body").notNull(),
    locationHint: text("location_hint"),
    status: tipStatus("status").notNull().default("NEW"),
    handledBy: uuid("handled_by").references(() => users.id),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("tips_community_idx").on(table.communityId)],
);

export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    communityId: uuid("community_id")
    .notNull()
    .references(() => communities.id),
    type: text("type").notNull(),
    payload: jsonb("payload").notNull(),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("notifications_user_idx").on(table.userId)],
);

export const events = pgTable(
  "events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    communityId: uuid("community_id")
    .notNull()
    .references(() => communities.id),
    entityType: text("entity_type").notNull(),
    entityId: uuid("entity_id").notNull(),
    type: text("type").notNull(),
    actorUserId: uuid("actor_user_id").references(() => users.id),
    at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
    meta: jsonb("meta").notNull().default({}),
  },
  (table) => [index("events_community_type_idx").on(table.communityId, table.type)],
);

export const otpCodes = pgTable(
  "otp_codes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    phoneHash: text("phone_hash").notNull(),
    kind: otpKind("kind").notNull().default("LOGIN"),
    codeHash: text("code_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    attempts: integer("attempts").notNull().default(0),
    consumedAt: timestamp("consumed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("otp_codes_phone_idx").on(table.phoneHash)],
);

export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tokenHash: text("token_hash").notNull(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("sessions_token_hash_unique").on(table.tokenHash)],
);

export const coordinatorApplicationStatus = pgEnum("coordinator_application_status", [
  "SUBMITTED",
  "APPROVED",
  "REJECTED",
]);

/**
 * A request for coordinator access.
 *
 * The phone is stored the same way a user's phone is: hashed for lookup and
 * encrypted for the one place that has to read it back. Nothing here is public:
 * only whoever approves applications sees a row.
 */
export const coordinatorApplications = pgTable(
  "coordinator_applications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    fullName: text("full_name").notNull(),
    phoneEnc: text("phone_enc").notNull(),
    phoneHash: text("phone_hash").notNull(),
    position: text("position").notNull(),
    communityName: text("community_name").notNull(),
    status: coordinatorApplicationStatus("status").notNull().default("SUBMITTED"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("coordinator_applications_phone_idx").on(table.phoneHash)],
);

/**
 * One uploaded supporting document.
 *
 * The bytes are not stored here. A row records what was uploaded and where the
 * file lives, so the database never holds a blob and the files can be swept
 * independently. `byteSize` exists so the limit is enforced on both sides.
 */
export const coordinatorApplicationFiles = pgTable(
  "coordinator_application_files",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    applicationId: uuid("application_id")
      .notNull()
      .references(() => coordinatorApplications.id, { onDelete: "cascade" }),
    fileName: text("file_name").notNull(),
    mimeType: text("mime_type").notNull(),
    byteSize: integer("byte_size").notNull(),
    checksum: text("checksum").notNull(),
    bytes: customType<{ data: Buffer; driverData: Buffer }>({
      dataType() { return "bytea"; },
    })("bytes"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("coordinator_application_files_application_idx").on(table.applicationId)],
);
/**
 * A member's saved requests.
 *
 * One row per (user, request): saving twice is a no-op rather than a duplicate,
 * and the composite unique makes that a database guarantee instead of app code.
 */
export const savedRequests = pgTable(
  "saved_requests",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    requestId: uuid("request_id")
      .notNull()
      .references(() => requests.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("saved_requests_user_request").on(table.userId, table.requestId),
    index("saved_requests_user_idx").on(table.userId),
  ],
);


/** One public photo of the food itself, stored as bytes off-row. */
export const offerPhotos = pgTable(
  "offer_photos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    offerId: uuid("offer_id")
      .notNull()
      .references(() => offers.id, { onDelete: "cascade" }),
    fileName: text("file_name").notNull(),
    mimeType: text("mime_type").notNull(),
    byteSize: integer("byte_size").notNull(),
    checksum: text("checksum").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("offer_photos_offer").on(table.offerId)],
);

export type Community = typeof communities.$inferSelect;
export type User = typeof users.$inferSelect;
export type Request = typeof requests.$inferSelect;
export type Claim = typeof claims.$inferSelect;
export type CoordinatorApplication = typeof coordinatorApplications.$inferSelect;
export type SavedRequest = typeof savedRequests.$inferSelect;
export type OfferPhoto = typeof offerPhotos.$inferSelect;
