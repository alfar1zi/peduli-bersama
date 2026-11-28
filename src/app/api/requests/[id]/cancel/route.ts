import { and, eq, inArray } from "drizzle-orm";
import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api";
import { AuthError, requireUser } from "@/lib/auth/guards";
import { getDb } from "@/lib/db";
import { claims, events, needers, requests } from "@/lib/db/schema";
import { transition } from "@/lib/domain/requestMachine";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const context = await requireUser();
    const db = getDb();
    const row = (await db.select().from(requests).where(eq(requests.id, id)).limit(1))[0];
    if (!row) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });

    const needer = (await db.select().from(needers).where(eq(needers.id, row.neederId)).limit(1))[0];
    const isRequester = needer?.userId === context.user.id || row.createdByUserId === context.user.id;
    const isCoordinator = context.memberships.some(
      (item) =>
        item.communityId === row.communityId &&
        item.role === "COORDINATOR" &&
        item.status === "ACTIVE",
    );
    if (!isRequester && !isCoordinator) throw new AuthError("Not allowed", 403);

    const roles = [
      ...(isRequester ? (["MEMBER"] as const) : []),
      ...(isCoordinator ? (["COORDINATOR"] as const) : []),
    ];
    const attempts = roles.map((role) => transition(row.state, "CANCEL", role));
    const decision = attempts.find((result) => result.ok);
    if (!decision || !decision.ok) {
      const failure = attempts.find((result) => !result.ok);
      const error = failure && !failure.ok ? failure.error : "Not allowed";
      return NextResponse.json({ error }, { status: 409 });
    }

    await db.transaction(async (tx) => {
      const updated = await tx
        .update(requests)
        .set({ state: decision.next, closeOutcome: decision.closeOutcome, closedAt: new Date() })
        .where(and(eq(requests.id, id), eq(requests.state, row.state)))
        .returning({ id: requests.id });
      if (updated.length === 0) throw new Error("STATE_CHANGED");
      await tx.update(claims)
        .set({ status: "RELEASED" })
        .where(and(eq(claims.requestId, id), inArray(claims.status, ["ACTIVE", "COMPLETED"])));
      await tx.insert(events).values({
        communityId: row.communityId,
        entityType: "REQUEST",
        entityId: id,
        type: "REQUEST_CANCELLED",
        actorUserId: context.user.id,
        meta: { outcome: decision.closeOutcome },
      });
    });

    return NextResponse.json({ ok: true, state: decision.next });
  } catch (error) {
    return handleApiError(error);
  }
}
