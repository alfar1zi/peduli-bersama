import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api";
import { requireCoordinator } from "@/lib/auth/guards";
import { getDb } from "@/lib/db";
import { claims, events, offers, requests } from "@/lib/db/schema";
import {
  completedPerWeek,
  duplicateClaimsBlocked,
  fulfilledByMoreThanOneHelper,
  medianHoursToHandover,
  attachDropOffTimes,
  openRequestsByAge,
} from "@/lib/domain/metrics";

export async function GET(request: Request) {
  try {
    const communityId = new URL(request.url).searchParams.get("communityId");
    if (!communityId) return NextResponse.json({ error: "MISSING_COMMUNITY" }, { status: 400 });
    await requireCoordinator(communityId);

    const db = getDb();
    const requestRows = await db.select().from(requests).where(eq(requests.communityId, communityId));
    // Claims have no community column. Join through their requests so metrics
    // never count helpers from another community.
    const claimRows = await db
      .select({ id: claims.id, requestId: claims.requestId, status: claims.status, droppedOffAt: claims.droppedOffAt })
      .from(claims)
      .innerJoin(requests, eq(claims.requestId, requests.id))
      .where(eq(requests.communityId, communityId));
    const eventRows = await db.select().from(events).where(eq(events.communityId, communityId));

    // The first REQUEST_DELIVERED event for a door-mode request is its
    // handover moment; pickup mode uses the claim's first droppedOffAt.
    const deliveredAt = new Map<string, Date>();
    for (const event of eventRows) {
      if (event.type === "REQUEST_DELIVERED" && !deliveredAt.has(event.entityId)) {
        deliveredAt.set(event.entityId, event.at);
      }
    }

    const requestMetrics = attachDropOffTimes(
      requestRows.map((row) => ({
        id: row.id,
        state: row.state,
        dropOffAt: null,
        submittedAt: row.submittedAt,
        verifiedAt: row.verifiedAt,
        closedAt: row.closedAt,
        handoverMode: row.handoverMode,
        deliveredAt: deliveredAt.get(row.id) ?? null,
      })),
      claimRows.map((claim) => ({
        requestId: claim.requestId,
        droppedOffAt: claim.droppedOffAt,
      })),
    );
    const communityRequestIds = new Set(requestRows.map((row) => row.id));

    // One pass over the rows already loaded: the dashboard needs four counts,
    // not four more round trips.
    const summary = {
      waiting: requestRows.filter((row) => row.state === "SUBMITTED").length,
      active: requestRows.filter((row) =>
        ["VERIFIED", "CLAIMED", "HANDED_OVER", "DELIVERED"].includes(row.state),
      ).length,
      offers: claimRows.filter((claim) => communityRequestIds.has(claim.requestId) && claim.status === "ACTIVE").length,
      delivered: requestRows.filter((row) => row.state === "CLOSED").length,
    };

    // Period-aware figures. Everything is derived from rows already loaded;
    // no invented growth rates or decorative percentages.
    const rawPeriod = new URL(request.url).searchParams.get("period");
    const period = [7, 30, 90].includes(Number(rawPeriod)) ? Number(rawPeriod) : 30;
    const now = Date.now();
    const within = (date: Date | null, days: number) =>
      !!date && now - date.getTime() <= days * 86_400_000;
    const inPeriod = (days: number) =>
      requestRows.filter((row) => within(row.submittedAt, days));
    const previousPeriod = (days: number) =>
      requestRows.filter((row) => {
        const age = (now - row.submittedAt.getTime()) / 86_400_000;
        return age > days && age <= days * 2;
      });

    const offerRows = await db.select().from(offers).where(eq(offers.communityId, communityId));
    const kpi = {
      requests: inPeriod(period).length,
      requestsPrevious: previousPeriod(period).length,
      offers: offerRows.filter((row) => within(row.createdAt, period)).length,
      offersPrevious: offerRows.filter((row) => {
        const age = (now - row.createdAt.getTime()) / 86_400_000;
        return age > period && age <= period * 2;
      }).length,
      helped: requestRows.filter((row) => row.state === "CLOSED" && within(row.closedAt, period)).length,
      helpedPrevious: requestRows.filter((row) => {
        const age = row.closedAt ? (now - row.closedAt.getTime()) / 86_400_000 : Infinity;
        return row.state === "CLOSED" && age > period && age <= period * 2;
      }).length,
    };

    const periodRows = inPeriod(period);
    const distribution = {
      STAPLE_FOOD: periodRows.filter((row) => row.category === "STAPLE_FOOD").length,
      COOKED_MEAL: periodRows.filter((row) => row.category === "COOKED_MEAL").length,
      BABY_OR_SPECIAL_FOOD: periodRows.filter((row) => row.category === "BABY_OR_SPECIAL_FOOD").length,
    };

    const activity = eventRows
      .filter((event) => within(event.at, period))
      .sort((a, b) => b.at.getTime() - a.at.getTime())
      .slice(0, 3)
      .map((event) => ({ type: event.type, at: event.at }));

    return NextResponse.json({
      period,
      kpi,
      distribution,
      activity,
      impact: {
        helped: kpi.helped,
        activeOffers: offerRows.filter((row) => row.status === "OPEN").length,
      },
      summary,
      openByAge: openRequestsByAge(requestMetrics),
      medianHoursToHandover: medianHoursToHandover(requestMetrics),
      completedPerWeek: completedPerWeek(requestMetrics),
      duplicateClaimsBlocked: duplicateClaimsBlocked(eventRows),
      fulfilledByMoreThanOneHelper: fulfilledByMoreThanOneHelper(
        claimRows.filter((claim) => communityRequestIds.has(claim.requestId)),
      ),
      synthetic: process.env.DEMO_MODE === "true",
    });
  } catch (error) {
    return handleApiError(error);
  }
}
