import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/api";
import { requireMember } from "@/lib/auth/guards";
import { notifyCoordinators } from "@/lib/domain/notifications";
import { getDb } from "@/lib/db";
import { events, tips } from "@/lib/db/schema";

const schema = z.object({
  communityId: z.uuid(),
  body: z.string().min(1).max(500),
  locationHint: z.string().max(120).optional(),
});

export async function POST(request: Request) {
  try {
    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "INVALID_INPUT" }, { status: 400 });
    const context = await requireMember(parsed.data.communityId);
    const db = getDb();

    const tip = await db.transaction(async (tx) => {
      const created = (
        await tx
          .insert(tips)
          .values({
            communityId: parsed.data.communityId,
            fromUserId: context.user.id,
            body: parsed.data.body,
            locationHint: parsed.data.locationHint,
          })
          .returning({ id: tips.id })
      )[0];

      await tx.insert(events).values({
        communityId: parsed.data.communityId,
        entityType: "TIP",
        entityId: created.id,
        type: "TIP_RECEIVED",
        actorUserId: context.user.id,
      });
      return created;
    });

    await notifyCoordinators(db, parsed.data.communityId, "TIP_RECEIVED", { tipId: tip.id });

    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
