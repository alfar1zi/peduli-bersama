import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api";
import { AuthError, requireUser } from "@/lib/auth/guards";
import { transition } from "@/lib/domain/requestMachine";
import { notifyCoordinators } from "@/lib/domain/notifications";
import { getDb } from "@/lib/db";
import { claims, events, handoverPoints, needers, notifications, requests } from "@/lib/db/schema";

class AlreadyDecidedError extends Error {
  constructor() {
    super("ALREADY_DECIDED");
    this.name = "AlreadyDecidedError";
  }
}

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

    const needer = (await db.select().from(needers).where(eq(needers.id, row.neederId)).limit(1))[0];
    const point = row.handoverPointId
      ? (await db.select().from(handoverPoints).where(eq(handoverPoints.id, row.handoverPointId)).limit(1))[0]
      : undefined;
    const payload = { requestId: row.id, point: point?.name ?? "Titik penyerahan", instructions: point?.instructions ?? "" };

    const now = new Date();
    await db.transaction(async (tx) => {
      const dropped = await tx
        .update(claims)
        .set({ status: "COMPLETED", droppedOffAt: now })
        .where(and(eq(claims.id, id), eq(claims.status, "ACTIVE")))
        .returning({ id: claims.id });
      if (dropped.length === 0) throw new AlreadyDecidedError();
      const claimed = await tx
        .update(requests)
        .set({ state: decision.next })
        .where(and(eq(requests.id, row.id), eq(requests.state, row.state)))
        .returning({ id: requests.id });
      if (claimed.length === 0) throw new AlreadyDecidedError();
      await tx.insert(events).values({
        communityId: row.communityId,
        entityType: "CLAIM",
        entityId: id,
        type: "CLAIM_DROPPED_OFF",
        actorUserId: context.user.id,
      });

      if (row.handoverMode === "DOOR_DELIVERY") {
        await notifyCoordinators(tx, row.communityId, "ITEMS_WAITING_FOR_DELIVERY", payload);
      } else if (needer?.userId) {
        await tx.insert(notifications).values({
          userId: needer.userId,
          communityId: row.communityId,
          type: "ITEMS_WAITING",
          payload,
        });
      }
    });

    return NextResponse.json({ ok: true, state: decision.next });
  } catch (error) {
    if (error instanceof AlreadyDecidedError) {
      return NextResponse.json({ error: "ALREADY_DECIDED" }, { status: 409 });
    }
    return handleApiError(error);
  }
}
