import { and, eq, lt } from "drizzle-orm";
import { NextResponse } from "next/server";
import { notifyCoordinators } from "@/lib/domain/notifications";
import { transition } from "@/lib/domain/requestMachine";
import { getDb } from "@/lib/db";
import { claims, events, notifications, offers, requests } from "@/lib/db/schema";

export async function POST(request: Request) {
  // Vercel Cron sends CRON_SECRET; local and existing setups use JOBS_SECRET.
  const secrets = [process.env.CRON_SECRET, process.env.JOBS_SECRET].filter(Boolean);
  const authHeader = request.headers.get("authorization");
  if (secrets.length === 0 || !secrets.some((secret) => authHeader === `Bearer ${secret}`)) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }

  const db = getDb();
  const now = new Date();
  let expiredClaims = 0;
  let expiredRequests = 0;
  let expiredOffers = 0;

  const staleClaims = await db
    .select()
    .from(claims)
    .where(and(eq(claims.status, "ACTIVE"), lt(claims.expiresAt, now)));

  for (const claim of staleClaims) {
    const requestRow = (await db.select().from(requests).where(eq(requests.id, claim.requestId)).limit(1))[0];
    const decision =
      requestRow?.state === "CLAIMED" ? transition(requestRow.state, "EXPIRE_CLAIM", "SYSTEM") : null;

    await db.transaction(async (tx) => {
      const expired = await tx
        .update(claims)
        .set({ status: "EXPIRED" })
        .where(and(eq(claims.id, claim.id), eq(claims.status, "ACTIVE")))
        .returning({ id: claims.id });
      if (expired.length === 0) return;

      if (requestRow && decision?.ok) {
        await tx
          .update(requests)
          .set({ state: decision.next })
          .where(and(eq(requests.id, claim.requestId), eq(requests.state, requestRow.state)));
      }
      if (requestRow) {
        await tx.insert(events).values({
          communityId: requestRow.communityId,
          entityType: "CLAIM",
          entityId: claim.id,
          type: "CLAIM_EXPIRED",
        });
        await notifyCoordinators(tx, requestRow.communityId, "CLAIM_EXPIRED", { requestId: claim.requestId });
        // The helper loses the reserved request; tell them even when the
        // community has no active coordinator to notify.
        await tx.insert(notifications).values({
          userId: claim.helperUserId,
          communityId: requestRow.communityId,
          type: "CLAIM_EXPIRED",
          payload: { requestId: claim.requestId },
        });
      }
      expiredClaims += 1;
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
      const expired = await tx
        .update(requests)
        .set({ state: decision.next, closeOutcome: decision.closeOutcome, closedAt: now })
        .where(and(eq(requests.id, row.id), eq(requests.state, row.state)))
        .returning({ id: requests.id });
      if (expired.length === 0) return;
      await tx.insert(events).values({
        communityId: row.communityId,
        entityType: "REQUEST",
        entityId: row.id,
        type: "REQUEST_EXPIRED",
      });
      await notifyCoordinators(tx, row.communityId, "REQUEST_EXPIRED", { requestId: row.id });
      expiredRequests += 1;
    });
  }

  // A past its availableUntil window an offer cannot be fulfilled. The
  // guarded update keeps a repeated tick from emitting a second event.
  const staleOffers = await db
    .select({ id: offers.id, communityId: offers.communityId })
    .from(offers)
    .where(and(eq(offers.status, "OPEN"), lt(offers.availableUntil, now)));

  for (const offer of staleOffers) {
    await db.transaction(async (tx) => {
      const expired = await tx
        .update(offers)
        .set({ status: "EXPIRED" })
        .where(and(eq(offers.id, offer.id), eq(offers.status, "OPEN"), lt(offers.availableUntil, now)))
        .returning({ id: offers.id });
      if (expired.length === 0) return;
      await tx.insert(events).values({
        communityId: offer.communityId,
        entityType: "OFFER",
        entityId: offer.id,
        type: "OFFER_EXPIRED",
      });
      expiredOffers += 1;
    });
  }

  return NextResponse.json({ expiredClaims, expiredRequests, expiredOffers });
}

// Vercel Cron invokes GET; local callers use POST.
export const GET = POST;
