import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import * as schema from "@/lib/db/schema";

const url = process.env.DATABASE_URL;
const describeDatabase = url ? describe : describe.skip;

describeDatabase("database constraints", () => {
  let pool: Pool;
  let db: ReturnType<typeof drizzle<typeof schema>>;

  beforeAll(() => {
    pool = new Pool({ connectionString: url, max: 20, connectionTimeoutMillis: 5000 });
    db = drizzle(pool, { schema });
  });

  afterAll(async () => {
    await pool.end();
  });


  const requestIdPlaceholder = "placeholder";

  async function seedRequest(state: "VERIFIED" | "SUBMITTED" = "VERIFIED") {
    const tag = randomUUID();
    const community = (
      await db.insert(schema.communities).values({ name: tag, type: "CLUSTER", settings: {} }).returning()
    )[0];
    const user = (
      await db
        .insert(schema.users)
        .values({
          phoneEnc: `enc-${tag}`,
          phoneHash: `hash-${tag}`,
          displayName: tag,
        })
        .returning()
    )[0];
    await db.insert(schema.memberships).values({
      communityId: community.id,
      userId: user.id,
      role: "MEMBER",
      status: "ACTIVE",
    });
    const needer = (
      await db
        .insert(schema.needers)
        .values({ communityId: community.id, userId: user.id, privateLabel: tag })
        .returning()
    )[0];
    const request = (
      await db
        .insert(schema.requests)
        .values({
          communityId: community.id,
          neederId: needer.id,
          createdByUserId: user.id,
          category: "STAPLE_FOOD",
          householdSize: 2,
          days: 3,
          state,
          publicCard: state === "VERIFIED" ? { id: requestIdPlaceholder } : null,
        })
        .returning()
    )[0];
    return { community, user, request };
  }


  it("allows exactly one live claim when twenty helpers race", async () => {
    const { community, request } = await seedRequest();
    const helpers = await Promise.all(
      Array.from({ length: 20 }, async () => {
        const tag = randomUUID();
        return (
          await db
            .insert(schema.users)
            .values({ phoneEnc: `enc-${tag}`, phoneHash: `hash-${tag}`, displayName: tag })
            .returning()
        )[0];
      }),
    );

    const results = await Promise.allSettled(
      helpers.map((helper) =>
        db
          .insert(schema.claims)
          .values({
            requestId: request.id,
            helperUserId: helper.id,
            expiresAt: new Date(Date.now() + 3_600_000),
          })
          .returning(),
      ),
    );

    expect(results.filter((result) => result.status === "fulfilled")).toHaveLength(1);
    const live = await db.select().from(schema.claims).where(eq(schema.claims.requestId, request.id));
    expect(live).toHaveLength(1);
    expect(live[0].status).toBe("ACTIVE");
    expect(community.id).toBeTruthy();
  });

  it("rejects a visible request without a public card", async () => {
    const { user, request, community } = await seedRequest("SUBMITTED");
    await expect(
      db
        .update(schema.requests)
        .set({ state: "VERIFIED" })
        .where(eq(schema.requests.id, request.id)),
    ).rejects.toThrow();
    expect(user.id).toBeTruthy();
    expect(community.id).toBeTruthy();
  });

  it("rejects duplicate phone hashes and duplicate memberships", async () => {
    const { community, user } = await seedRequest();
    await expect(
      db
        .insert(schema.users)
        .values({
          phoneEnc: "enc-duplicate",
          phoneHash: user.phoneHash,
          displayName: "duplicate",
        }),
    ).rejects.toThrow();
    await expect(
      db.insert(schema.memberships).values({
        communityId: community.id,
        userId: user.id,
        role: "MEMBER",
        status: "ACTIVE",
      }),
    ).rejects.toThrow();
  });

  it("frees the claim slot when a claim expires", async () => {
    const { request } = await seedRequest();
    const tag = randomUUID();
    const helper = (
      await db
        .insert(schema.users)
        .values({ phoneEnc: `enc-${tag}`, phoneHash: `hash-${tag}`, displayName: tag })
        .returning()
    )[0];
    const claim = (
      await db
        .insert(schema.claims)
        .values({
          requestId: request.id,
          helperUserId: helper.id,
          expiresAt: new Date(Date.now() + 3_600_000),
        })
        .returning()
    )[0];
    await db.update(schema.claims).set({ status: "EXPIRED" }).where(eq(schema.claims.id, claim.id));

    const nextTag = randomUUID();
    const nextHelper = (
      await db
        .insert(schema.users)
        .values({ phoneEnc: `enc-${nextTag}`, phoneHash: `hash-${nextTag}`, displayName: nextTag })
        .returning()
    )[0];
    await expect(
      db.insert(schema.claims).values({
        requestId: request.id,
        helperUserId: nextHelper.id,
        expiresAt: new Date(Date.now() + 3_600_000),
      }),
    ).resolves.toBeDefined();
  });
});
