import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api";
import { requireCoordinator } from "@/lib/auth/guards";
import { getDb } from "@/lib/db";
import { claims, events, requests } from "@/lib/db/schema";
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
    const claimRows = await db.select().from(claims);
    const eventRows = await db.select().from(events).where(eq(events.communityId, communityId));

    const requestMetrics = attachDropOffTimes(
      requestRows.map((row) => ({
        id: row.id,
        state: row.state,
        submittedAt: row.submittedAt,
        verifiedAt: row.verifiedAt,
        closedAt: row.closedAt,
        dropOffAt: null,
      })),
      claimRows.map((claim) => ({
        requestId: claim.requestId,
        droppedOffAt: claim.droppedOffAt,
      })),
    );
    const communityRequestIds = new Set(requestRows.map((row) => row.id));

    return NextResponse.json({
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
