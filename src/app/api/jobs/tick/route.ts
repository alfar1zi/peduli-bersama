import { and, eq, lt } from "drizzle-orm";
import { NextResponse } from "next/server";
import { transition } from "@/lib/domain/requestMachine";
import { getDb } from "@/lib/db";
import { claims, events, requests } from "@/lib/db/schema";

export async function POST(request: Request) {
  const secret = process.env.JOBS_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }

  const db = getDb();
  const now = new Date();

  const staleClaims = await db
    .select()
    .from(claims)
    .where(and(eq(claims.status, "ACTIVE"), lt(claims.expiresAt, now)));

  for (const claim of staleClaims) {
    await db.update(claims).set({ status: "EXPIRED" }).where(eq(claims.id, claim.id));
    const requestRow = (await db.select().from(requests).where(eq(requests.id, claim.requestId)).limit(1))[0];
    if (requestRow?.state === "CLAIMED") {
      const decision = transition(requestRow.state, "EXPIRE_CLAIM", "SYSTEM");
      if (decision.ok) {
        await db.update(requests).set({ state: decision.next }).where(eq(requests.id, claim.requestId));
      }
    }
    if (requestRow) {
      await db.insert(events).values({
        communityId: requestRow.communityId,
        entityType: "CLAIM",
        entityId: claim.id,
        type: "CLAIM_EXPIRED",
      });
    }
  }

  const staleRequests = await db
    .select()
    .from(requests)
    .where(and(eq(requests.state, "VERIFIED"), lt(requests.expiresAt, now)));

  for (const row of staleRequests) {
    const decision = transition(row.state, "EXPIRE", "SYSTEM");
    if (!decision.ok) continue;
    await db
      .update(requests)
      .set({ state: decision.next, closeOutcome: decision.closeOutcome, closedAt: now })
      .where(eq(requests.id, row.id));
    await db.insert(events).values({
      communityId: row.communityId,
      entityType: "REQUEST",
      entityId: row.id,
      type: "REQUEST_EXPIRED",
    });
  }

  return NextResponse.json({ expiredClaims: staleClaims.length, expiredRequests: staleRequests.length });
}
