import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api";
import { requireUser } from "@/lib/auth/guards";
import { getDb } from "@/lib/db";
import { requests, savedRequests } from "@/lib/db/schema";

/** Save a request for this viewer. Idempotent: saving twice leaves one row. */
export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const context = await requireUser();
    const db = getDb();

    const row = (await db.select().from(requests).where(eq(requests.id, id)).limit(1))[0];
    if (!row) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });

    await db.insert(savedRequests).values({ userId: context.user.id, requestId: id }).onConflictDoNothing();
    return NextResponse.json({ saved: true });
  } catch (error) {
    return handleApiError(error);
  }
}

/** Remove the save. Idempotent: unsaving twice leaves zero rows. */
export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const context = await requireUser();
    const db = getDb();
    await db
      .delete(savedRequests)
      .where(and(eq(savedRequests.userId, context.user.id), eq(savedRequests.requestId, id)));
    return NextResponse.json({ saved: false });
  } catch (error) {
    return handleApiError(error);
  }
}
