import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/api";
import { hashPhone, normalizePhone } from "@/lib/auth/crypto";
import { requireCoordinator } from "@/lib/auth/guards";
import { getDb } from "@/lib/db";
import { count, desc, eq } from "drizzle-orm";
import { invites, memberships } from "@/lib/db/schema";

const schema = z.object({
  communityId: z.uuid(),
  phone: z.string().min(8).max(20),
});

export async function POST(request: Request) {
  try {
    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "INVALID_INPUT" }, { status: 400 });
    const context = await requireCoordinator(parsed.data.communityId);

    const phoneHash = hashPhone(normalizePhone(parsed.data.phone));
    await getDb().insert(invites).values({
      communityId: parsed.data.communityId,
      phoneHash,
      createdBy: context.user.id,
      expiresAt: new Date(Date.now() + 30 * 86_400_000),
    });

    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}


export async function GET(request: Request) {
  try {
    const communityId = new URL(request.url).searchParams.get("communityId");
    if (!communityId) return NextResponse.json({ error: "MISSING_COMMUNITY" }, { status: 400 });
    await requireCoordinator(communityId);

    const db = getDb();
    const memberRows = await db
      .select({ total: count() })
      .from(memberships)
      .where(eq(memberships.communityId, communityId));
    const inviteRows = await db
      .select({ expiresAt: invites.expiresAt, usedAt: invites.usedAt })
      .from(invites)
      .where(eq(invites.communityId, communityId))
      .orderBy(desc(invites.expiresAt))
      .limit(3);

    return NextResponse.json({
      members: memberRows[0]?.total ?? 0,
      // Phone numbers stay hashed; the feed only says whether an invite was used.
      activity: inviteRows.map((row) => ({
        status: row.usedAt ? "JOINED" : "INVITED",
        // Invites are created with a fixed 30-day expiry, so the creation
        // time is recoverable without adding a new column.
        at: row.usedAt ?? new Date(row.expiresAt.getTime() - 30 * 86_400_000),
      })),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
