import { and, eq, lt } from "drizzle-orm";
import { NextResponse } from "next/server";
import { transition } from "@/lib/domain/requestMachine";
import { getDb } from "@/lib/db";
import { claims, events, requests } from "@/lib/db/schema";

export async function POST(request: Request) {
  // Vercel Cron sends CRON_SECRET; local and existing setups use JOBS_SECRET.
  const secrets = [process.env.CRON_SECRET, process.env.JOBS_SECRET].filter(Boolean);
  const authHeader = request.headers.get("authorization");
  if (secrets.length === 0 || !secrets.some((secret) => authHeader === `Bearer ${secret}`)) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }

  const db = getDb();
  const now = new Date();

  const staleClaims = await db
    .select()
    .from(claims)
    .where(and(eq(claims.status, "ACTIVE"), lt(claims.expiresAt, now)));

  for (const claim of staleClaims) {
    const requestRow = (await db.select().from(requests).where(eq(requests.id, claim.requestId)).limit(1))[0];
    const decision =
      requestRow?.state === "CLAIMED" ? transition(requestRow.state, "EXPIRE_CLAIM", "SYSTEM") : null;

    await db.transaction(async (tx) => {
      await tx.update(claims).set({ status: "EXPIRED" }).where(eq(claims.id, claim.id));
      if (requestRow && decision?.ok) {
        await tx.update(requests).set({ state: decision.next }).where(eq(requests.id, claim.requestId));
      }
      if (requestRow) {
        await tx.insert(events).values({
          communityId: requestRow.communityId,
          entityType: "CLAIM",
          entityId: claim.id,
          type: "CLAIM_EXPIRED",
        });
      }
    });
  }

  const staleRequests = await db
    .select()
    .from(requests)
    .where(and(eq(requests.state, "VERIFIED"), lt(requests.expiresAt, now)));

  for (const row of staleRequests) {
    const decision = transition(row.state, "EXPIRE", "SYSTEM");
    if (!decision.ok) continue;
    await db.transaction(async (tx) => {
      await tx
        .update(requests)
        .set({ state: decision.next, closeOutcome: decision.closeOutcome, closedAt: now })
        .where(eq(requests.id, row.id));
      await tx.insert(events).values({
        communityId: row.communityId,
        entityType: "REQUEST",
        entityId: row.id,
        type: "REQUEST_EXPIRED",
      });
    });
  }

  return NextResponse.json({ expiredClaims: staleClaims.length, expiredRequests: staleRequests.length });
}

// Vercel Cron invokes GET; local callers use POST.
export const GET = POST;
