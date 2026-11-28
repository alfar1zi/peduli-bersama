import { randomUUID } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { POST } from "@/app/api/coordinator/applications/[id]/decision/route";
import { getDb } from "@/lib/db";
import {
  communities,
  coordinatorApplications,
  memberships,
  users,
} from "@/lib/db/schema";
import { encryptPhone, hashPhone, normalizePhone } from "@/lib/auth/crypto";

const describeDatabase = process.env.DATABASE_URL ? describe : describe.skip;

/** A phone unique to this run, so a leftover row from a failed run cannot collide. */
function uniquePhone(): string {
  const digits = randomUUID().replace(/\D/g, "").padEnd(8, "7").slice(0, 8);
  return `0812${digits}`;
}

async function seedApplication(phone: string) {
  const db = getDb();
  const [row] = await db
    .insert(coordinatorApplications)
    .values({
      fullName: "Uji Persetujuan",
      phoneEnc: encryptPhone(normalizePhone(phone)),
      phoneHash: hashPhone(normalizePhone(phone)),
      position: "KETUA_RT",
      communityName: `RW Uji ${randomUUID().slice(0, 6)}`,
    })
    .returning();
  return row;
}

function decide(id: string, decision: string, withSecret = true) {
  return POST(
    new Request(`http://localhost/api/coordinator/applications/${id}/decision`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(withSecret ? { authorization: `Bearer ${process.env.JOBS_SECRET}` } : {}),
      },
      body: JSON.stringify({ decision }),
    }),
    { params: Promise.resolve({ id }) },
  );
}


/**
 * Cleanup has to follow the foreign keys: memberships reference the community,
 * so they go first. Written once here because three tests need it and getting
 * the order wrong fails the run, not the code under test.
 */
async function dropCommunity(communityId: string) {
  const db = getDb();
  await db.delete(memberships).where(eq(memberships.communityId, communityId));
  await db.delete(communities).where(eq(communities.id, communityId));
}

describeDatabase("coordinator application decision", () => {
  it("approval creates the community, the user and an active coordinator membership", async () => {
    const phone = uniquePhone();
    const row = await seedApplication(phone);
    const response = await decide(row.id, "APPROVE");
    expect(response.status).toBe(200);

    const body = (await response.json()) as { communityId: string; userId: string };
    const db = getDb();
    const community = (await db.select().from(communities).where(eq(communities.id, body.communityId)))[0];
    expect(community.name).toBe(row.communityName);

    const membership = (
      await db.select().from(memberships).where(eq(memberships.communityId, body.communityId))
    )[0];
    expect(membership.role).toBe("COORDINATOR");
    expect(membership.status).toBe("ACTIVE");
    expect(membership.userId).toBe(body.userId);

    const stored = (await db.select().from(coordinatorApplications).where(eq(coordinatorApplications.id, row.id)))[0];
    expect(stored.status).toBe("APPROVED");

    await dropCommunity(body.communityId);
    await db.delete(coordinatorApplications).where(eq(coordinatorApplications.id, row.id));
  });

  it("reuses an existing user row instead of breaking the unique phone index", async () => {
    const phone = uniquePhone();
    const db = getDb();
    const [user] = await db
      .insert(users)
      .values({ phoneEnc: encryptPhone(normalizePhone(phone)), phoneHash: hashPhone(normalizePhone(phone)), displayName: "Sudah Ada" })
      .returning();
    const row = await seedApplication(phone);

    const response = await decide(row.id, "APPROVE");
    const body = (await response.json()) as { communityId: string; userId: string };
    expect(body.userId).toBe(user.id);

    await dropCommunity(body.communityId);
    await db.delete(coordinatorApplications).where(eq(coordinatorApplications.id, row.id));
    await db.delete(users).where(inArray(users.id, [user.id]));
  });

  it("rejection stores the decision and creates nothing", async () => {
    const row = await seedApplication(uniquePhone());
    const before = (await getDb().select().from(communities)).length;

    const response = await decide(row.id, "REJECT");
    expect(response.status).toBe(200);
    expect((await getDb().select().from(communities)).length).toBe(before);

    const stored = (await getDb().select().from(coordinatorApplications).where(eq(coordinatorApplications.id, row.id)))[0];
    expect(stored.status).toBe("REJECTED");
    await getDb().delete(coordinatorApplications).where(eq(coordinatorApplications.id, row.id));
  });

  it("refuses a second decision on the same application", async () => {
    const row = await seedApplication(uniquePhone());
    await decide(row.id, "APPROVE");
    const second = await decide(row.id, "APPROVE");
    expect(second.status).toBe(409);

    const stored = (await getDb().select().from(coordinatorApplications).where(eq(coordinatorApplications.id, row.id)))[0];
    const community = (await getDb().select().from(communities).where(eq(communities.name, stored.communityName)))[0];
    if (community) await dropCommunity(community.id);
    await getDb().delete(coordinatorApplications).where(eq(coordinatorApplications.id, row.id));
  });

  it("refuses without the shared secret", async () => {
    const row = await seedApplication(uniquePhone());
    const response = await decide(row.id, "APPROVE", false);
    expect(response.status).toBe(401);
    await getDb().delete(coordinatorApplications).where(eq(coordinatorApplications.id, row.id));
  });
});
