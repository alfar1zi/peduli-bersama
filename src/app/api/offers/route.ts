import { and, desc, eq, gt } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/api";
import { requireMember, requireUser } from "@/lib/auth/guards";
import { getDb } from "@/lib/db";
import { offers } from "@/lib/db/schema";

const schema = z.object({
  communityId: z.uuid(),
  summary: z.string().min(1).max(200),
  quantityText: z.string().min(1).max(80),
  availableUntil: z.iso.datetime(),
  dropOffNote: z.string().max(200).optional(),
});

export async function POST(request: Request) {
  try {
    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "INVALID_INPUT" }, { status: 400 });
    const context = await requireMember(parsed.data.communityId);
    const db = getDb();

    const created = (
      await db
        .insert(offers)
        .values({
          communityId: parsed.data.communityId,
          userId: context.user.id,
          summary: parsed.data.summary,
          quantityText: parsed.data.quantityText,
          availableUntil: new Date(parsed.data.availableUntil),
          dropOffNote: parsed.data.dropOffNote,
        })
        .returning({ id: offers.id })
    )[0];

    return NextResponse.json({ id: created.id }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function GET(request: Request) {
  try {
    await requireUser();
    const communityId = new URL(request.url).searchParams.get("communityId");
    if (!communityId) return NextResponse.json({ error: "MISSING_COMMUNITY" }, { status: 400 });
    await requireMember(communityId);

    const rows = await getDb()
      .select()
      .from(offers)
      .where(and(eq(offers.communityId, communityId), eq(offers.status, "OPEN"), gt(offers.availableUntil, new Date())))
      .orderBy(desc(offers.createdAt));

    return NextResponse.json({
      items: rows.map((offer) => ({
        id: offer.id,
        summary: offer.summary,
        quantityText: offer.quantityText,
        availableUntil: offer.availableUntil,
        dropOffNote: offer.dropOffNote,
      })),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
