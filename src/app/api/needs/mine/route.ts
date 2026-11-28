import { desc, eq, or } from "drizzle-orm";
import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api";
import { requireUser } from "@/lib/auth/guards";
import { getDb } from "@/lib/db";
import { needers, requests } from "@/lib/db/schema";

export async function GET() {
  try {
    const context = await requireUser();
    const db = getDb();
    const rows = await db
      .select({ request: requests, needer: needers })
      .from(requests)
      .innerJoin(needers, eq(requests.neederId, needers.id))
      .where(
        or(
          eq(requests.createdByUserId, context.user.id),
          eq(needers.userId, context.user.id),
          eq(needers.caregiverUserId, context.user.id),
        ),
      )
      .orderBy(desc(requests.submittedAt));

    return NextResponse.json({
      items: rows.map(({ request, needer }) => ({
        id: request.id,
        state: request.state,
        category: request.category,
        householdSize: request.householdSize,
        days: request.days,
        urgency: request.urgency,
        submittedAt: request.submittedAt,
        neederLabel: needer.privateLabel,
      })),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
