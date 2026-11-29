import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api";
import { AuthError, requireUser } from "@/lib/auth/guards";
import { transition } from "@/lib/domain/requestMachine";
import { getDb } from "@/lib/db";
import { events, needers, notifications, requests } from "@/lib/db/schema";
import { buildPublicCard } from "@/lib/dto/request";

class AlreadyDecidedError extends Error {
  constructor() {
    super("ALREADY_DECIDED");
    this.name = "AlreadyDecidedError";
  }
}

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

    // ARCHITECTURE §6: an assisted needer (non-self contact or a caregiver)
    // cannot be verified until consent is recorded; a self-service needer has
    // no such guard even when a consent record exists.
    const assisted = needer?.contactVia !== "SELF" || needer?.caregiverUserId != null;
    const result = transition(row.state, "VERIFY", "COORDINATOR", {
      assisted,
      consentRecorded: needer?.consentStatus === "RECORDED",
    });
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: 409 });

    await db.transaction(async (tx) => {
      const claimed = await tx
        .update(requests)
        .set({
          state: result.next,
          publicCard: buildPublicCard(row),
          verifiedAt: new Date(),
          expiresAt: new Date(Date.now() + 72 * 60 * 60 * 1000),
        })
        .where(and(eq(requests.id, id), eq(requests.state, "SUBMITTED")))
        .returning({ id: requests.id });

      // Two coordinators can verify one SUBMITTED request at once. Only the
      // update that flipped the state owns the event and notification; the
      // loser sees no rows, throws, and rolls back its whole transaction.
      if (claimed.length === 0) throw new AlreadyDecidedError();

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
    if (error instanceof AlreadyDecidedError) {
      return NextResponse.json({ error: "ALREADY_DECIDED" }, { status: 409 });
    }
    return handleApiError(error);
  }
}
