import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api";
import { AuthError, requireUser } from "@/lib/auth/guards";
import { transition } from "@/lib/domain/requestMachine";
import { getDb } from "@/lib/db";
import { events, needers, notifications, requests } from "@/lib/db/schema";
import { buildPublicCard } from "@/lib/dto/request";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const context = await requireUser();
    const db = getDb();

    const row = (
      await db.select().from(requests).where(eq(requests.id, id)).limit(1)
    )[0];
    if (!row) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });

    const membership = context.memberships.find(
      (item) =>
        item.communityId === row.communityId &&
        item.role === "COORDINATOR" &&
        item.status === "ACTIVE",
    );
    if (!membership) throw new AuthError("Coordinator role required", 403);

    const needer = (
      await db.select().from(needers).where(eq(needers.id, row.neederId)).limit(1)
    )[0];

    const result = transition(row.state, "VERIFY", "COORDINATOR", {
      assisted: needer?.consentStatus === "RECORDED",
      consentRecorded: needer?.consentStatus === "RECORDED",
    });
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: 409 });

    await db.transaction(async (tx) => {
      await tx
        .update(requests)
        .set({
          state: result.next,
          publicCard: buildPublicCard(row),
          verifiedAt: new Date(),
          expiresAt: new Date(Date.now() + 72 * 60 * 60 * 1000),
        })
        .where(eq(requests.id, id));

      await tx.insert(events).values({
        communityId: row.communityId,
        entityType: "REQUEST",
        entityId: id,
        type: "REQUEST_VERIFIED",
        actorUserId: context.user.id,
      });

      if (needer?.userId) {
        await tx.insert(notifications).values({
          userId: needer.userId,
          communityId: row.communityId,
          type: "REQUEST_VERIFIED",
          payload: { requestId: id },
        });
      }
    });

    return NextResponse.json({ ok: true, state: result.next });
  } catch (error) {
    return handleApiError(error);
  }
}
