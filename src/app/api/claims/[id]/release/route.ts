import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api";
import { AuthError, requireUser } from "@/lib/auth/guards";
import { transition } from "@/lib/domain/requestMachine";
import { getDb } from "@/lib/db";
import { claims, events, requests } from "@/lib/db/schema";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const context = await requireUser();
    const db = getDb();

    const row = (await db.select().from(claims).where(eq(claims.id, id)).limit(1))[0];
    if (!row) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
    const requestRow = (await db.select().from(requests).where(eq(requests.id, row.requestId)).limit(1))[0];
    if (!requestRow) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });

    const isHelper = row.helperUserId === context.user.id;
    const isCoordinator = context.memberships.some(
      (item) =>
        item.communityId === requestRow.communityId &&
        item.role === "COORDINATOR" &&
        item.status === "ACTIVE",
    );
    if (!isHelper && !isCoordinator) throw new AuthError("Not allowed", 403);

    const decision = transition(requestRow.state, "RELEASE", isHelper ? "MEMBER" : "COORDINATOR");
    if (!decision.ok) return NextResponse.json({ error: decision.error }, { status: 409 });

    await db.transaction(async (tx) => {
      await tx.update(claims).set({ status: "RELEASED" }).where(eq(claims.id, id));
      await tx.update(requests).set({ state: decision.next }).where(eq(requests.id, row.requestId));
      await tx.insert(events).values({
        communityId: requestRow.communityId,
        entityType: "CLAIM",
        entityId: id,
        type: "CLAIM_RELEASED",
        actorUserId: context.user.id,
      });
    });

    return NextResponse.json({ ok: true, state: decision.next });
  } catch (error) {
    return handleApiError(error);
  }
}
