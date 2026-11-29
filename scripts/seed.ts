import "dotenv/config";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { encryptPhone, normalizePhone } from "../src/lib/auth/crypto";
import { DEMO_CONTACTS, demoPhoneHash } from "../src/lib/demo";
import { and, eq, ilike, or } from "drizzle-orm";
import * as schema from "../src/lib/db/schema";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set");
  process.exit(1);
}

const pool = new Pool({ connectionString: url, max: 5, connectionTimeoutMillis: 5000 });
const db = drizzle(pool, { schema });

const communityName = "RW 04 Mandiri";


/**
 * Historical rows so the 7/30/90 day filters show real differences. Marked by
 * a private note prefix so a rerun never duplicates them.
 */
async function backfillHistory(communityId: string, neederId: string, authorId: string) {
  const marker = "HISTORI-SEED-";
  const existing = await db
    .select({ id: schema.requests.id })
    .from(schema.requests)
    .where(eq(schema.requests.privateNote, marker + "v1"));
  if (existing.length > 0) return;

  const day = 86_400_000;
  const plan: Array<{ daysAgo: number }> = [
    { daysAgo: 2 }, { daysAgo: 4 }, { daysAgo: 5 },
    { daysAgo: 12 }, { daysAgo: 18 }, { daysAgo: 25 },
    { daysAgo: 40 }, { daysAgo: 55 }, { daysAgo: 70 },
  ];
  for (const { daysAgo } of plan) {
    const submittedAt = new Date(Date.now() - daysAgo * day);
    const closedAt = new Date(submittedAt.getTime() + 2 * day);
    await db.insert(schema.requests).values({
      communityId,
      neederId,
      createdByUserId: authorId,
      category: "STAPLE_FOOD",
      householdSize: 3,
      days: 3,
      fitTags: ["SOFT_FOOD"],
      urgency: "NORMAL",
      handoverMode: "PICKUP_POINT",
      privateNote: marker + "v1",
      state: "CLOSED",
      closeOutcome: "FULFILLED",
      submittedAt,
      verifiedAt: new Date(submittedAt.getTime() + 3600_000),
      closedAt,
      publicCard: {
        category: "STAPLE_FOOD", householdSize: 3, days: 3,
        fitTags: ["SOFT_FOOD"], urgency: "NORMAL",
        handoverMode: "PICKUP_POINT", state: "CLOSED",
      },
    });
  }
  console.log("seed: backfilled 9 historical requests across 7/30/90 days");
}

/**
 * Older local seeds left a raw test label on an offer. Rewrite it in place so
 * the public board never shows test wording. No-op once every row is renamed.
 */
async function cleanLegacyOfferLabels() {
  await db
    .update(schema.offers)
    .set({ summary: "Paket sembako" })
    .where(or(
      ilike(schema.offers.summary, "%uji foto%"),
      ilike(schema.offers.summary, "%test%"),
      ilike(schema.offers.summary, "%audit%"),
      ilike(schema.offers.summary, "%click%"),
    ));
  await db
    .update(schema.requests)
    .set({ privateNote: "Kebutuhan keluarga, mohon ditinjau." })
    .where(or(
      ilike(schema.requests.privateNote, "%uji%"),
      ilike(schema.requests.privateNote, "%simulasi%"),
      ilike(schema.requests.privateNote, "%test%"),
      ilike(schema.requests.privateNote, "%audit%"),
      ilike(schema.requests.privateNote, "%cek alur%"),
      ilike(schema.requests.privateNote, "%rotan%"),
    ));
  await db
    .update(schema.tips)
    .set({ body: "Gotong royong berjalan lancar." })
    .where(or(
      ilike(schema.tips.body, "%uji%"),
      ilike(schema.tips.body, "%simulasi%"),
      ilike(schema.tips.body, "%test%"),
      ilike(schema.tips.body, "%audit%"),
    ));
  await db
    .update(schema.needers)
    .set({ privateLabel: "Warga" })
    .where(eq(schema.needers.privateLabel, "Diri sendiri"));
}

/**
 * Demo board variety, safe to rerun.
 *
 * The detail sheet needs more than one request to be readable in a demo. This
 * only adds rows while the board has none, so a rerun never duplicates them.
 */
async function topUpBoard() {
  const community = (
    await db
      .select()
      .from(schema.communities)
      .where(eq(schema.communities.name, communityName))
      .limit(1)
  )[0];
  if (!community) return;

  const needer = (
    await db.select().from(schema.needers).where(eq(schema.needers.communityId, community.id)).limit(1)
  )[0];
  if (!needer) return;

  const author = needer.userId ?? (await db.select().from(schema.users).limit(1))[0]?.id;
  if (!author) return;

  const boardPlan = [
    {
      category: "COOKED_MEAL",
      householdSize: 5,
      days: 4,
      fitTags: ["NO_SPICY"],
      urgency: "NORMAL",
      handoverMode: "DOOR_DELIVERY",
      note: "Untuk lansia di rumah, makanan tidak pedas.",
    },
    {
      category: "BABY_OR_SPECIAL_FOOD",
      householdSize: 2,
      days: 5,
      fitTags: ["SOFT_FOOD", "EASY_TO_OPEN"],
      urgency: "URGENT",
      handoverMode: "PICKUP_POINT",
      note: "Susu dan makanan bayi 1 tahun.",
    },
    {
      category: "STAPLE_FOOD",
      householdSize: 4,
      days: 7,
      fitTags: ["EASY_TO_OPEN"],
      urgency: "NORMAL",
      handoverMode: "PICKUP_POINT",
      note: null as string | null,
    },
  ] as const;

  for (const plan of boardPlan) {
    // Match on the exact public card, not the category: a category alone is
    // nearly always present and would duplicate the plan on every rerun.
    const alreadyThere = (
      await db
        .select({ id: schema.requests.id })
        .from(schema.requests)
        .where(
          and(
            eq(schema.requests.communityId, community.id),
            eq(schema.requests.category, plan.category),
            eq(schema.requests.householdSize, plan.householdSize),
            eq(schema.requests.days, plan.days),
            eq(schema.requests.urgency, plan.urgency),
            eq(schema.requests.handoverMode, plan.handoverMode),
            eq(schema.requests.state, "VERIFIED"),
          ),
        )
        .limit(1)
    )[0];
    if (alreadyThere) continue;

    await db.insert(schema.requests).values({
      communityId: community.id,
      neederId: needer.id,
      createdByUserId: author,
      category: plan.category,
      householdSize: plan.householdSize,
      days: plan.days,
      fitTags: [...plan.fitTags],
      urgency: plan.urgency,
      handoverMode: plan.handoverMode,
      privateNote: plan.note,
      state: "VERIFIED",
      publicCard: {
        category: plan.category,
        householdSize: plan.householdSize,
        days: plan.days,
        fitTags: [...plan.fitTags],
        urgency: plan.urgency,
        handoverMode: plan.handoverMode,
        state: "VERIFIED",
      },
      verifiedAt: new Date(),
      expiresAt: new Date(Date.now() + 72 * 3_600_000),
    });
  }
    console.log("seed: demo board variety present");
}

async function main() {
  // The community row alone is not proof the demo data exists: a run that
  // failed after creating the community leaves it behind and every later run
  // would report "already present" over empty tables. Require the people.
  const existing = await db
    .select({ id: schema.users.id })
    .from(schema.users)
    .limit(1);
  if (existing.length > 0) {
    console.log("seed: demo data already present");
    await cleanLegacyOfferLabels();
    // Existing databases need the same spread across periods as a fresh seed.
    const existingCommunity = (
      await db.select().from(schema.communities).where(eq(schema.communities.name, communityName)).limit(1)
    )[0];
    if (existingCommunity) {
      const existingNeeder = (
        await db.select().from(schema.needers)
          .where(eq(schema.needers.communityId, existingCommunity.id)).limit(1)
      )[0];
      const existingRequest = (
        await db.select({ createdByUserId: schema.requests.createdByUserId })
          .from(schema.requests)
          .where(eq(schema.requests.communityId, existingCommunity.id)).limit(1)
      )[0];
      if (existingNeeder && existingRequest) {
        await backfillHistory(existingCommunity.id, existingNeeder.id, existingRequest.createdByUserId);
      }
    }
    await topUpBoard();
    return;
  }

  const community = (
    await db
      .insert(schema.communities)
      .values({ name: communityName, type: "CLUSTER", settings: {} })
      .returning()
  )[0];

  async function makeUser(label: string, phone: string, role: "MEMBER" | "COORDINATOR") {
    const normalized = normalizePhone(phone);
    const user = (
      await db
        .insert(schema.users)
        .values({
          phoneEnc: encryptPhone(normalized),
          phoneHash: demoPhoneHash(phone),
          displayName: label,
        })
        .returning()
    )[0];
    await db.insert(schema.memberships).values({
      communityId: community.id,
      userId: user.id,
      role,
      status: "ACTIVE",
    });
    return user;
  }

  const [coordinatorContact, requesterContact, helperContact] = DEMO_CONTACTS;
  const coordinator = await makeUser(
    coordinatorContact.label,
    coordinatorContact.phone,
    coordinatorContact.role,
  );
  const requester = await makeUser(
    requesterContact.label,
    requesterContact.phone,
    requesterContact.role,
  );
  const helper = await makeUser(helperContact.label, helperContact.phone, helperContact.role);

  for (const contact of [requesterContact, helperContact]) {
    await db.insert(schema.invites).values({
      communityId: community.id,
      phoneHash: demoPhoneHash(contact.phone),
      createdBy: coordinator.id,
      expiresAt: new Date(Date.now() + 30 * 86_400_000),
    });
  }

  const needer = (
    await db
      .insert(schema.needers)
      .values({
        communityId: community.id,
        userId: requester.id,
        privateLabel: "Keluarga Pak Tani",
        contactVia: "COORDINATOR",
        consentStatus: "RECORDED",
        consentMethod: "SELF_IN_APP",
        consentAt: new Date(),
      })
      .returning()
  )[0];

  await backfillHistory(community.id, needer.id, requester.id);

  const card: {
    category: "STAPLE_FOOD";
    householdSize: number;
    days: number;
    fitTags: string[];
    urgency: "URGENT";
    handoverMode: "PICKUP_POINT";
  } = {
    category: "STAPLE_FOOD",
    householdSize: 3,
    days: 3,
    fitTags: ["SOFT_FOOD", "EASY_TO_OPEN"],
    urgency: "URGENT",
    handoverMode: "PICKUP_POINT",
  };

  const verified = (
    await db
      .insert(schema.requests)
      .values({
        communityId: community.id,
        neederId: needer.id,
        createdByUserId: requester.id,
        category: card.category,
        householdSize: card.householdSize,
        days: card.days,
        fitTags: card.fitTags,
        urgency: card.urgency,
        handoverMode: "PICKUP_POINT",
        state: "VERIFIED",
        publicCard: card,
        verifiedAt: new Date(),
        expiresAt: new Date(Date.now() + 72 * 3_600_000),
      })
      .returning()
  )[0];

  await db.insert(schema.requests).values({
    communityId: community.id,
    neederId: needer.id,
    createdByUserId: requester.id,
    category: "COOKED_MEAL",
    householdSize: 2,
    days: 2,
    fitTags: [],
    state: "SUBMITTED",
  });

  await db.insert(schema.claims).values({
    requestId: verified.id,
    helperUserId: helper.id,
    status: "ACTIVE",
    expiresAt: new Date(Date.now() + 24 * 3_600_000),
  });

  await db.insert(schema.handoverPoints).values({
    communityId: community.id,
    name: "Pos Ronda RW 04",
    instructions: "Titik serah di pos ronda, dekat gerbang",
  });

  await db.insert(schema.offers).values({
    communityId: community.id,
    userId: helper.id,
    summary: "Beras 5 kg",
    quantityText: "5 kg",
    availableUntil: new Date(Date.now() + 7 * 86_400_000),
  });

  await db.insert(schema.tips).values({
    communityId: community.id,
    fromUserId: helper.id,
    body: "Gotong royong berjalan lancar",
    locationHint: "Blok B",
  });

  await db.insert(schema.notifications).values({
    userId: coordinator.id,
    communityId: community.id,
    type: "TIP_RECEIVED",
    payload: { demo: true },
  });

  await db.insert(schema.events).values({
    communityId: community.id,
    entityType: "REQUEST",
    entityId: verified.id,
    type: "REQUEST_VERIFIED",
    actorUserId: coordinator.id,
  });

  console.log("seed: inserted simulated demo data");

  // One more live offer so the offers board shows both card shapes on a fresh
  // sign-in. Scoped by summary so a rerun never duplicates it.
  const existingOffer = (
    await db
      .select({ id: schema.offers.id })
      .from(schema.offers)
      .where(eq(schema.offers.summary, "Makanan matang"))
      .limit(1)
  )[0];
  if (!existingOffer) {
    await db.insert(schema.offers).values({
      communityId: community.id,
      userId: helper.id,
      summary: "Makanan matang",
      quantityText: "10 porsi",
      availableUntil: new Date(Date.now() + 2 * 86_400_000),
      dropOffNote: "Nasi dan lauk siap saji",
    });
  }

  await cleanLegacyOfferLabels();
  await topUpBoard();
}


main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
