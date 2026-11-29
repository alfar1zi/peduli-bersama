import { and, desc, eq, inArray } from "drizzle-orm";
import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api";
import { decryptPhone } from "@/lib/auth/crypto";
import { requireCoordinator } from "@/lib/auth/guards";
import { getDb } from "@/lib/db";
import { askInfoMeta } from "@/lib/domain/eventMeta";
import { events, needers, requests, users } from "@/lib/db/schema";

/** Coordinators see enough of the phone to confirm identity, not the whole number. */
function maskPhone(phone: string): string {
  return phone.length > 4 ? `${"•".repeat(phone.length - 4)}${phone.slice(-4)}` : phone;
}

export async function GET(request: Request) {
  try {
    const communityId = new URL(request.url).searchParams.get("communityId");
    if (!communityId) return NextResponse.json({ error: "MISSING_COMMUNITY" }, { status: 400 });
    await requireCoordinator(communityId);

    const db = getDb();
    const rows = await db
      .select({ request: requests, needer: needers })
      .from(requests)
      .innerJoin(needers, eq(requests.neederId, needers.id))
      .where(eq(requests.communityId, communityId))
      .orderBy(desc(requests.urgency), requests.submittedAt);

    const userIds = rows
      .map(({ request, needer }) => needer.userId ?? request.createdByUserId)
      .filter((id): id is string => Boolean(id));
    const identityRows = userIds.length
      ? await db.select({ id: users.id, displayName: users.displayName, phoneEnc: users.phoneEnc })
          .from(users)
          .where(inArray(users.id, userIds))
      : [];
    const identityById = new Map(identityRows.map((row) => [row.id, row]));

    const questions = await db
      .select()
      .from(events)
      .where(and(eq(events.communityId, communityId), eq(events.type, "ASK_INFO")));
    const questionByRequest = new Map<string, string>();
    for (const event of questions) {
      const meta = askInfoMeta.safeParse(event.meta);
      if (meta.success) questionByRequest.set(event.entityId, meta.data.question);
    }

    return NextResponse.json({
      items: rows.map(({ request: item, needer }) => ({
        id: item.id,
        state: item.state,
        urgency: item.urgency,
        category: item.category,
        householdSize: item.householdSize,
        days: item.days,
        fitTags: item.fitTags,
        privateNote: item.privateNote,
        question: questionByRequest.get(item.id) ?? null,
        submittedAt: item.submittedAt,
        needer: {
          privateLabel: needer.privateLabel,
          consentStatus: needer.consentStatus,
          consentMethod: needer.consentMethod,
          cannotLeaveHome: needer.cannotLeaveHome,
          displayName: (() => {
            const id = needer.userId ?? item.createdByUserId;
            return id ? identityById.get(id)?.displayName ?? null : null;
          })(),
          phone: (() => {
            const id = needer.userId ?? item.createdByUserId;
            const enc = id ? identityById.get(id)?.phoneEnc : null;
            if (!enc) return null;
            try { return maskPhone(decryptPhone(enc)); } catch { return null; }
          })(),
        },
      })),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
