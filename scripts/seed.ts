import "dotenv/config";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "../src/lib/db/schema";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set");
  process.exit(1);
}

const pool = new Pool({ connectionString: url, max: 5, connectionTimeoutMillis: 5000 });
const db = drizzle(pool, { schema });

const communityName = "Cluster Demo (simulasi)";

async function main() {
  const existing = await db
    .select({ id: schema.communities.id })
    .from(schema.communities)
    .where(eq(schema.communities.name, communityName))
    .limit(1);
  if (existing.length > 0) {
    console.log("seed: demo data already present");
    return;
  }

  const community = (
    await db
      .insert(schema.communities)
      .values({ name: communityName, type: "CLUSTER", settings: {} })
      .returning()
  )[0];

  async function makeUser(label: string, role: "MEMBER" | "COORDINATOR") {
    const user = (
      await db
        .insert(schema.users)
        .values({
          phoneEnc: `demo-enc-${label}`,
          phoneHash: `demo-hash-${label}`,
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

  const coordinator = await makeUser("Koordinator Demo", "COORDINATOR");
  const requester = await makeUser("Warga Demo 1", "MEMBER");
  const helper = await makeUser("Warga Demo 2", "MEMBER");

  await db.insert(schema.invites).values({
    communityId: community.id,
    phoneHash: "demo-hash-Warga Demo 1",
    createdBy: coordinator.id,
    expiresAt: new Date(Date.now() + 30 * 86_400_000),
  });
  await db.insert(schema.invites).values({
    communityId: community.id,
    phoneHash: "demo-hash-Warga Demo 2",
    createdBy: coordinator.id,
    expiresAt: new Date(Date.now() + 30 * 86_400_000),
  });

  const needer = (
    await db
      .insert(schema.needers)
      .values({
        communityId: community.id,
        userId: requester.id,
        privateLabel: "Keluarga Demo 1",
        contactVia: "COORDINATOR",
        consentStatus: "RECORDED",
        consentMethod: "SELF_IN_APP",
        consentAt: new Date(),
      })
      .returning()
  )[0];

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
    fitTags: ["beras", "minyak"],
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
    name: "Pos satpam demo",
    instructions: "Simulasi titik penyerahan",
  });

  await db.insert(schema.offers).values({
    communityId: community.id,
    userId: helper.id,
    summary: "Beras 5 kg (simulasi)",
    quantityText: "5 kg",
    availableUntil: new Date(Date.now() + 7 * 86_400_000),
  });

  await db.insert(schema.tips).values({
    communityId: community.id,
    fromUserId: helper.id,
    body: "Laporan simulasi untuk demo",
    locationHint: "Blok demo",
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
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
