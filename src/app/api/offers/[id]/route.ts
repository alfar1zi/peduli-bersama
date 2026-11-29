import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api";
import { AuthError, requireUser } from "@/lib/auth/guards";
import { getDb } from "@/lib/db";
import { offers } from "@/lib/db/schema";

/** Cancel an offer. Only its owner may close it. */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const context = await requireUser();
    const db = getDb();
    const row = (await db.select().from(offers).where(eq(offers.id, id)).limit(1))[0];
    if (!row) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });
    if (row.userId !== context.user.id) throw new AuthError("Only the owner may cancel", 403);
    // A matched offer backs a live claim on a request; closing it here would
    // desynchronise the offer from the request state. Reject instead.
    if (row.status === "MATCHED") {
      return NextResponse.json({ error: "ALREADY_MATCHED" }, { status: 409 });
    }

    const closed = await db
      .update(offers)
      .set({ status: "CLOSED" })
      .where(and(eq(offers.id, id), eq(offers.status, row.status)))
      .returning({ id: offers.id });
    if (closed.length === 0) return NextResponse.json({ error: "ALREADY_MATCHED" }, { status: 409 });
    return NextResponse.json({ id, status: "CLOSED" });
  } catch (error) {
    return handleApiError(error);
  }
}
