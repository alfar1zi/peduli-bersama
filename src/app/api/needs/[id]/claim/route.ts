import { and, eq, inArray } from "drizzle-orm";
import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api";
import { AuthError, requireUser } from "@/lib/auth/guards";
import { evaluateClaim, isUniqueViolation } from "@/lib/domain/claimRules";
import { notifyCoordinators } from "@/lib/domain/notifications";
import { getDb } from "@/lib/db";
import { claims, events, needers, notifications, requests } from "@/lib/db/schema";

const CLAIM_HOURS = 24;

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const context = await requireUser();
    const db = getDb();

    const row = (await db.select().from(requests).where(eq(requests.id, id)).limit(1))[0];
    if (!row) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });

    const membershipActive = context.memberships.some(
      (item) => item.communityId === row.communityId && item.status === "ACTIVE",
    );
    if (!membershipActive) throw new AuthError("Community membership required", 403);

    const needer = (await db.select().from(needers).where(eq(needers.id, row.neederId)).limit(1))[0];
    const isRequester = needer?.userId === context.user.id || row.createdByUserId === context.user.id;

    const live = (
      await db
        .select()
        .from(claims)
        .where(and(eq(claims.requestId, id), inArray(claims.status, ["ACTIVE", "COMPLETED"])))
        .limit(1)
    )[0];

    const decision = evaluateClaim({
      state: row.state,
      membershipActive,
      isRequester,
      hasLiveClaim: Boolean(live),
    });
    if (!decision.ok) return NextResponse.json({ error: decision.error }, { status: 409 });

    try {
      await db.transaction(async (tx) => {
        await tx.insert(claims).values({
          requestId: id,
          helperUserId: context.user.id,
          status: "ACTIVE",
          expiresAt: new Date(Date.now() + CLAIM_HOURS * 60 * 60 * 1000),
        });
        // Conditional update is the lock: if cancel/decision changed the row
        // after we read it, no row matches and the whole transaction rolls back.
        const updated = await tx
          .update(requests)
          .set({ state: decision.next })
          .where(and(eq(requests.id, id), eq(requests.state, row.state)))
          .returning({ id: requests.id });
        if (updated.length === 0) throw new Error("STATE_CHANGED");
        await tx.insert(events).values({
          communityId: row.communityId,
          entityType: "REQUEST",
          entityId: id,
          type: "CLAIM_CREATED",
          actorUserId: context.user.id,
        });
        await notifyCoordinators(tx, row.communityId, "SOMEONE_HELPING", { requestId: id });
        // Caregiver-submitted requests may have no requester user id, but the
        // coordinator notification above still covers those cases.
        if (needer?.userId) {
          await tx.insert(notifications).values({
            userId: needer.userId,
            communityId: row.communityId,
            type: "CLAIM_CREATED",
            payload: { requestId: id },
          });
        }
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        await db.insert(events).values({
          communityId: row.communityId,
          entityType: "REQUEST",
          entityId: id,
          type: "CLAIM_BLOCKED_DUPLICATE",
          actorUserId: context.user.id,
        });
        return NextResponse.json({ error: "ALREADY_HELPED" }, { status: 409 });
      }
      throw error;
    }

    return NextResponse.json({ ok: true, state: decision.next });
  } catch (error) {
    return handleApiError(error);
  }
}
