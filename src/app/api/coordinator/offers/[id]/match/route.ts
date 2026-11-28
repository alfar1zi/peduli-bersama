import { and, eq, inArray } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/api";
import { AuthError, requireUser } from "@/lib/auth/guards";
import { evaluateClaim, isUniqueViolation } from "@/lib/domain/claimRules";
import { getDb } from "@/lib/db";
import { claims, events, memberships, needers, notifications, offers, requests } from "@/lib/db/schema";

const schema = z.object({ requestId: z.uuid() });

class AlreadyDecidedError extends Error {
  constructor() {
    super("ALREADY_DECIDED");
    this.name = "AlreadyDecidedError";
  }
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "INVALID_INPUT" }, { status: 400 });

    const context = await requireUser();
    const db = getDb();
    const offer = (await db.select().from(offers).where(eq(offers.id, id)).limit(1))[0];
    if (!offer) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });

    const coordinator = context.memberships.some(
      (item) =>
        item.communityId === offer.communityId &&
        item.role === "COORDINATOR" &&
        item.status === "ACTIVE",
    );
    if (!coordinator) throw new AuthError("Coordinator role required", 403);

    const row = (await db.select().from(requests).where(eq(requests.id, parsed.data.requestId)).limit(1))[0];
    if (!row || row.communityId !== offer.communityId) {
      return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
    }

    const offererMembership = (
      await db
        .select()
        .from(memberships)
        .where(
          and(
            eq(memberships.communityId, offer.communityId),
            eq(memberships.userId, offer.userId),
            eq(memberships.status, "ACTIVE"),
          ),
        )
        .limit(1)
    )[0];
    const needer = (await db.select().from(needers).where(eq(needers.id, row.neederId)).limit(1))[0];
    const live = (
      await db
        .select()
        .from(claims)
        .where(and(eq(claims.requestId, row.id), inArray(claims.status, ["ACTIVE", "COMPLETED"])))
        .limit(1)
    )[0];

    const decision = evaluateClaim({
      state: row.state,
      membershipActive: Boolean(offererMembership),
      isRequester: needer?.userId === offer.userId || row.createdByUserId === offer.userId,
      hasLiveClaim: Boolean(live),
    });
    if (!decision.ok) return NextResponse.json({ error: decision.error }, { status: 409 });

    try {
      await db.transaction(async (tx) => {
        const matched = await tx
          .update(offers)
          .set({ status: "MATCHED" })
          .where(and(eq(offers.id, id), eq(offers.status, "OPEN")))
          .returning({ id: offers.id });
        if (matched.length === 0) throw new AlreadyDecidedError();
        await tx.insert(claims).values({
          requestId: row.id,
          helperUserId: offer.userId,
          status: "ACTIVE",
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        });
        const updated = await tx
          .update(requests)
          .set({ state: decision.next })
          .where(and(eq(requests.id, row.id), eq(requests.state, row.state)))
          .returning({ id: requests.id });
        if (updated.length === 0) throw new AlreadyDecidedError();
        await tx.insert(events).values({
          communityId: row.communityId,
          entityType: "REQUEST",
          entityId: row.id,
          type: "CLAIM_CREATED",
          actorUserId: context.user.id,
          meta: { fromOffer: id },
        });
        // The requester sees the same notification on this path as on a
        // direct claim. Caregiver-submitted requests may have no user id.
        if (needer?.userId) {
          await tx.insert(notifications).values({
            userId: needer.userId,
            communityId: row.communityId,
            type: "CLAIM_CREATED",
            payload: { requestId: row.id },
          });
        }
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        await db.insert(events).values({
          communityId: row.communityId,
          entityType: "REQUEST",
          entityId: row.id,
          type: "CLAIM_BLOCKED_DUPLICATE",
          actorUserId: context.user.id,
        });
        return NextResponse.json({ error: "ALREADY_HELPED" }, { status: 409 });
      }
      if (error instanceof AlreadyDecidedError) {
        return NextResponse.json({ error: "ALREADY_DECIDED" }, { status: 409 });
      }
      throw error;
    }

    return NextResponse.json({ ok: true, state: decision.next });
  } catch (error) {
    return handleApiError(error);
  }
}
