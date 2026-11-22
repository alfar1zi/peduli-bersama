import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api";
import { AuthError, requireUser } from "@/lib/auth/guards";
import { transition } from "@/lib/domain/requestMachine";
import { getDb } from "@/lib/db";
import { events, needers, notifications, requests } from "@/lib/db/schema";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const context = await requireUser();
    const db = getDb();
    const row = (await db.select().from(requests).where(eq(requests.id, id)).limit(1))[0];
    if (!row) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });

    const coordinator = context.memberships.some(
      (item) => item.communityId === row.communityId && item.role === "COORDINATOR" && item.status === "ACTIVE",
    );
    if (!coordinator) throw new AuthError("Coordinator role required", 403);

    const decision = transition(row.state, "DELIVER", "COORDINATOR", { handoverMode: row.handoverMode });
    if (!decision.ok) return NextResponse.json({ error: decision.error }, { status: 409 });

    const needer = (await db.select().from(needers).where(eq(needers.id, row.neederId)).limit(1))[0];
    await db.transaction(async (tx) => {
      await tx.update(requests).set({ state: decision.next }).where(eq(requests.id, id));

      if (needer?.userId) {
        await tx.insert(notifications).values({
          userId: needer.userId,
          communityId: row.communityId,
          type: "DELIVERED",
          payload: { requestId: id },
        });
      }
      await tx.insert(events).values({
        communityId: row.communityId,
        entityType: "REQUEST",
        entityId: id,
        type: "REQUEST_DELIVERED",
        actorUserId: context.user.id,
      });
    });

    return NextResponse.json({ ok: true, state: decision.next });
  } catch (error) {
    return handleApiError(error);
  }
}
