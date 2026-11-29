import { and, desc, eq, inArray } from "drizzle-orm";
import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api";
import { decryptPhone } from "@/lib/auth/crypto";
import { requireMember, requireUser } from "@/lib/auth/guards";
import { getDb } from "@/lib/db";
import { askInfoMeta, answerInfoMeta } from "@/lib/domain/eventMeta";
import { claims, events, needers, requests, savedRequests, users } from "@/lib/db/schema";
import { toMemberNeedCard } from "@/lib/dto/request";

/** Coordinator-only identity view. Masked so the full number stays private. */
function maskedIdentity(phoneEnc: string): string {
  try {
    const phone = decryptPhone(phoneEnc);
    return phone.length > 4 ? `${"•".repeat(phone.length - 4)}${phone.slice(-4)}` : phone;
  } catch { return ""; }
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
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

    let identity: { displayName: string; phone: string } | null = null;
    if (isCoordinator) {
      const userId = needer?.userId ?? row.createdByUserId;
      if (userId) {
        const person = (await db.select({ displayName: users.displayName, phoneEnc: users.phoneEnc })
          .from(users).where(eq(users.id, userId)).limit(1))[0];
        if (person) identity = { displayName: person.displayName, phone: maskedIdentity(person.phoneEnc) };
      }
    }

    // Saving is a per-viewer fact, so it rides along with the payload instead
    // of costing the screen a second request on open.
    const saved = Boolean(
      (
        await db
          .select({ id: savedRequests.id })
          .from(savedRequests)
          .where(
            and(eq(savedRequests.userId, context.user.id), eq(savedRequests.requestId, id)),
          )
          .limit(1)
      )[0],
    );

    if (!isRequester && !isCoordinator) {
      await requireMember(row.communityId);
      return NextResponse.json({ card: toMemberNeedCard(row), saved });
    }

    const messages = await db
      .select()
      .from(events)
      .where(and(eq(events.entityId, id), inArray(events.type, ["ASK_INFO", "ANSWER_INFO"])))
      .orderBy(desc(events.at));
    const askEvent = messages.find((item) => item.type === "ASK_INFO");
    const answerEvent = messages.find((item) => item.type === "ANSWER_INFO");
    const question = askEvent ? askInfoMeta.safeParse(askEvent.meta) : null;
    const answer = answerEvent ? answerInfoMeta.safeParse(answerEvent.meta) : null;

    return NextResponse.json({
      detail: {
        id: row.id,
        state: row.state,
        category: row.category,
        householdSize: row.householdSize,
        days: row.days,
        fitTags: row.fitTags,
        urgency: row.urgency,
        handoverMode: row.handoverMode,
        privateNote: row.privateNote,
        neederLabel: needer?.privateLabel ?? null,
        applicantName: identity?.displayName ?? null,
        applicantPhone: identity?.phone ?? null,
        question: question?.success ? question.data.question : null,
        answer: answer?.success ? answer.data.answer : null,
        closeOutcome: row.closeOutcome,
        submittedAt: row.submittedAt,
        verifiedAt: row.verifiedAt,
        closedAt: row.closedAt,
      },
      canVerify: isCoordinator && row.state === "SUBMITTED",
      canAskInfo: isCoordinator && row.state === "SUBMITTED",
      canAnswer: isRequester && row.state === "NEEDS_INFO",
      canCancel: (isRequester || isCoordinator) && ["SUBMITTED", "NEEDS_INFO", "VERIFIED", "CLAIMED"].includes(row.state),
      canClose: isCoordinator && ["HANDED_OVER", "DELIVERED"].includes(row.state),
      canConfirm: (isRequester || isCoordinator) && ["HANDED_OVER", "DELIVERED"].includes(row.state),
      saved,
      helperClaimId: (
        await db
          .select({ id: claims.id })
          .from(claims)
          .where(and(eq(claims.requestId, id), eq(claims.helperUserId, context.user.id)))
          .limit(1)
      )[0]?.id ?? null,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
