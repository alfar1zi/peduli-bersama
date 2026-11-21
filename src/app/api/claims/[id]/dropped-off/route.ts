import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api";
import { AuthError, requireUser } from "@/lib/auth/guards";
import { transition } from "@/lib/domain/requestMachine";
import { getDb } from "@/lib/db";
import { claims, events, handoverPoints, needers, notifications, requests } from "@/lib/db/schema";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const context = await requireUser();
    const db = getDb();

    const claim = (await db.select().from(claims).where(eq(claims.id, id)).limit(1))[0];
    if (!claim) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
    if (claim.helperUserId !== context.user.id) throw new AuthError("Not allowed", 403);

    const row = (await db.select().from(requests).where(eq(requests.id, claim.requestId)).limit(1))[0];
    if (!row) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });

    const decision = transition(row.state, "DROP_OFF", "MEMBER");
    if (!decision.ok) return NextResponse.json({ error: decision.error }, { status: 409 });

    const now = new Date();
    await db
      .update(claims)
      .set({ status: "COMPLETED", droppedOffAt: now })
      .where(eq(claims.id, id));
    await db.update(requests).set({ state: decision.next }).where(eq(requests.id, row.id));

    const needer = (await db.select().from(needers).where(eq(needers.id, row.neederId)).limit(1))[0];
    const point = row.handoverPointId
      ? (await db.select().from(handoverPoints).where(eq(handoverPoints.id, row.handoverPointId)).limit(1))[0]
      : undefined;
    const payload = { requestId: row.id, point: point?.name ?? "Titik penyerahan", instructions: point?.instructions ?? "" };

    if (row.handoverMode === "DOOR_DELIVERY") {
      const coordinators = context.memberships.filter(
        (item) => item.communityId === row.communityId && item.role === "COORDINATOR" && item.status === "ACTIVE",
      );
      for (const coordinator of coordinators) {
        await db.insert(notifications).values({
          userId: coordinator.userId,
          communityId: row.communityId,
          type: "ITEMS_WAITING_FOR_DELIVERY",
          payload,
        });
      }
    } else if (needer?.userId) {
      await db.insert(notifications).values({
        userId: needer.userId,
        communityId: row.communityId,
        type: "ITEMS_WAITING",
        payload,
      });
    }

    await db.insert(events).values({
      communityId: row.communityId,
      entityType: "CLAIM",
      entityId: id,
      type: "CLAIM_DROPPED_OFF",
      actorUserId: context.user.id,
    });

    return NextResponse.json({ ok: true, state: decision.next });
  } catch (error) {
    return handleApiError(error);
  }
}
