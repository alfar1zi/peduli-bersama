import { and, desc, eq, inArray } from "drizzle-orm";
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/guards";
import { handleApiError } from "@/lib/api";
import { getDb } from "@/lib/db";
import { claims, requests } from "@/lib/db/schema";

export async function GET() {
  try {
    const context = await requireUser();
    const db = getDb();
    const rows = await db
      .select({ claim: claims, request: requests })
      .from(claims)
      .innerJoin(requests, eq(claims.requestId, requests.id))
      .where(
        and(
          eq(claims.helperUserId, context.user.id),
          inArray(claims.status, ["ACTIVE", "COMPLETED"]),
        ),
      )
      .orderBy(desc(claims.createdAt));

    return NextResponse.json({
      items: rows.map(({ claim, request }) => ({
        claimId: claim.id,
        requestId: request.id,
        category: request.category,
        expiresAt: claim.expiresAt,
        createdAt: claim.createdAt,
        claimStatus: claim.status,
        state: request.state,
        householdSize: request.householdSize,
        days: request.days,
      })),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
