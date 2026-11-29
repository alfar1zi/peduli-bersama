import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api";
import { AuthError, requireUser } from "@/lib/auth/guards";
import { getDb } from "@/lib/db";
import { events, requests } from "@/lib/db/schema";
import { transition } from "@/lib/domain/requestMachine";

class AlreadyDecidedError extends Error {
  constructor() {
    super("ALREADY_DECIDED");
    this.name = "AlreadyDecidedError";
  }
}
const schema = z.object({ reason: z.string().min(1).max(500) });

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "INVALID_INPUT" }, { status: 400 });

    const context = await requireUser();
    const db = getDb();
    const row = (await db.select().from(requests).where(eq(requests.id, id)).limit(1))[0];
    if (!row) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });

    const isCoordinator = context.memberships.some(
      (item) =>
        item.communityId === row.communityId &&
        item.role === "COORDINATOR" &&
        item.status === "ACTIVE",
    );
    if (!isCoordinator) throw new AuthError("Coordinator role required", 403);

    const decision = transition(row.state, "CLOSE", "COORDINATOR");
    if (!decision.ok) return NextResponse.json({ error: decision.error }, { status: 409 });

    await db.transaction(async (tx) => {
      const claimed = await tx
        .update(requests)
        .set({
          state: decision.next,
          closeOutcome: decision.closeOutcome,
          closedAt: new Date(),
        })
        .where(and(eq(requests.id, id), eq(requests.state, row.state)))
        .returning({ id: requests.id });
      if (claimed.length === 0) throw new AlreadyDecidedError();
      await tx.insert(events).values({
        communityId: row.communityId,
        entityType: "REQUEST",
        entityId: id,
        type: "REQUEST_CLOSED",
        actorUserId: context.user.id,
        meta: { outcome: decision.closeOutcome, reason: parsed.data.reason },
      });
    });

    return NextResponse.json({ ok: true, state: decision.next });
  } catch (error) {
    if (error instanceof AlreadyDecidedError) {
      return NextResponse.json({ error: "ALREADY_DECIDED" }, { status: 409 });
    }
    return handleApiError(error);
  }
}
