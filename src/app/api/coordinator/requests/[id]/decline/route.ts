import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/api";
import { AuthError, requireUser } from "@/lib/auth/guards";
import { transition } from "@/lib/domain/requestMachine";
import { getDb } from "@/lib/db";
import { events, requests } from "@/lib/db/schema";

class AlreadyDecidedError extends Error {
  constructor() {
    super("ALREADY_DECIDED");
    this.name = "AlreadyDecidedError";
  }
}

const schema = z.object({ reason: z.string().min(1).max(500) });
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await params;
    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "INVALID_INPUT" }, { status: 400 });

    const context = await requireUser();
    const db = getDb();
    const row = (await db.select().from(requests).where(eq(requests.id, id)).limit(1))[0];
    if (!row) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });

    const membership = context.memberships.find(
      (item) =>
        item.communityId === row.communityId &&
        item.role === "COORDINATOR" &&
        item.status === "ACTIVE",
    );
    if (!membership) throw new AuthError("Coordinator role required", 403);

    const result = transition(row.state, "DECLINE", "COORDINATOR");
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: 409 });

    await db.transaction(async (tx) => {
      const claimed = await tx
        .update(requests)
        .set({ state: result.next, closeOutcome: result.closeOutcome, closedAt: new Date() })
        .where(and(eq(requests.id, id), eq(requests.state, row.state)))
        .returning({ id: requests.id });
      if (claimed.length === 0) throw new AlreadyDecidedError();

      await tx.insert(events).values({
        communityId: row.communityId,
        entityType: "REQUEST",
        entityId: id,
        type: "REQUEST_DECLINED",
        actorUserId: context.user.id,
        meta: { reason: parsed.data.reason },
      });
    });

    return NextResponse.json({ ok: true, state: result.next });
  } catch (error) {
    if (error instanceof AlreadyDecidedError) {
      return NextResponse.json({ error: "ALREADY_DECIDED" }, { status: 409 });
    }
    return handleApiError(error);
  }
}
