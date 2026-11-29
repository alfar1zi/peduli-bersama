import { and, desc, eq, inArray } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/api";
import { requireMember, requireUser } from "@/lib/auth/guards";
import { getDb } from "@/lib/db";
import { events, needers, requests } from "@/lib/db/schema";
import { toMemberNeedCard } from "@/lib/dto/request";

const createSchema = z.object({
  communityId: z.uuid(),
  category: z.enum(["STAPLE_FOOD", "COOKED_MEAL", "BABY_OR_SPECIAL_FOOD"]),
  householdSize: z.number().int().min(1).max(20),
  days: z.number().int().min(1).max(30),
  fitTags: z.array(z.enum(["SOFT_FOOD", "NO_SPICY", "EASY_TO_OPEN", "BABY_FORMULA", "LACTOSE_FREE", "OTHER"])).max(6),
  urgency: z.enum(["NORMAL", "IMPORTANT", "URGENT"]),
  handoverMode: z.enum(["PICKUP_POINT", "DOOR_DELIVERY"]),
  handoverPointId: z.uuid().optional(),
  privateNote: z.string().max(500).optional(),
  assisted: z.boolean(),
  neederLabel: z.string().max(80).optional(),
  consentRecorded: z.boolean(),
  consentMethod: z.enum(["SELF_IN_APP", "VERBAL_TO_COORDINATOR", "CAREGIVER"]).optional(),
});

export async function POST(request: Request) {
  try {
    const parsed = createSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: "INVALID_INPUT" }, { status: 400 });
    }
    const body = parsed.data;
    const context = await requireMember(body.communityId);
    if (body.assisted && !body.consentRecorded) {
      return NextResponse.json({ error: "CONSENT_REQUIRED" }, { status: 400 });
    }

    const db = getDb();
    const now = new Date();
    const created = await db.transaction(async (tx) => {
      const needer = (
        await tx
          .insert(needers)
          .values({
            communityId: body.communityId,
            userId: body.assisted ? null : context.user.id,
            privateLabel: body.assisted ? (body.neederLabel ?? "Anggota keluarga") : "Warga",
            contactVia: body.assisted ? "CAREGIVER" : "SELF",
            caregiverUserId: body.assisted ? context.user.id : null,
            consentStatus: body.assisted ? "RECORDED" : "NONE",
            consentMethod: body.assisted ? (body.consentMethod ?? "CAREGIVER") : null,
            consentAt: body.assisted ? now : null,
          })
          .returning({ id: needers.id })
      )[0];

      const request = (
        await tx
          .insert(requests)
          .values({
            communityId: body.communityId,
            neederId: needer.id,
            createdByUserId: context.user.id,
            category: body.category,
            householdSize: body.householdSize,
            days: body.days,
            fitTags: body.fitTags,
            urgency: body.urgency,
            handoverMode: body.handoverMode,
            handoverPointId: body.handoverPointId,
            privateNote: body.privateNote,
            state: "SUBMITTED",
            submittedAt: now,
          })
          .returning({ id: requests.id })
      )[0];

      await tx.insert(events).values({
        communityId: body.communityId,
        entityType: "REQUEST",
        entityId: request.id,
        type: "REQUEST_CREATED",
        actorUserId: context.user.id,
      });
      return request;
    });

    return NextResponse.json({ id: created.id, state: "SUBMITTED" }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function GET(request: Request) {
  try {
    await requireUser();
    const communityId = new URL(request.url).searchParams.get("communityId");
    if (!communityId) return NextResponse.json({ error: "MISSING_COMMUNITY" }, { status: 400 });
    await requireMember(communityId);

    const db = getDb();
    const rows = await db
      .select()
      .from(requests)
      .where(
        and(
          eq(requests.communityId, communityId),
          inArray(requests.state, ["VERIFIED", "CLAIMED", "HANDED_OVER", "DELIVERED"]),
        ),
      )
      .orderBy(desc(requests.submittedAt));

    return NextResponse.json({
      cards: rows.map((row) => toMemberNeedCard(row)),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
