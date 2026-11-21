import { desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api";
import { requireCoordinator } from "@/lib/auth/guards";
import { getDb } from "@/lib/db";
import { tips } from "@/lib/db/schema";

export async function GET(request: Request) {
  try {
    const communityId = new URL(request.url).searchParams.get("communityId");
    if (!communityId) return NextResponse.json({ error: "MISSING_COMMUNITY" }, { status: 400 });
    await requireCoordinator(communityId);

    const rows = await getDb()
      .select()
      .from(tips)
      .where(eq(tips.communityId, communityId))
      .orderBy(desc(tips.createdAt));

    return NextResponse.json({
      items: rows.map((tip) => ({
        id: tip.id,
        body: tip.body,
        locationHint: tip.locationHint,
        status: tip.status,
        createdAt: tip.createdAt,
      })),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
