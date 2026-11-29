import { and, eq, isNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/guards";
import { handleApiError } from "@/lib/api";
import { getDb } from "@/lib/db";
import { notifications } from "@/lib/db/schema";
import { assertSameOrigin } from "@/lib/security/origin";

/** Marks every unread notification for the signed-in user in one write. */
export async function POST(request: Request) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Origin tidak dikenal." }, { status: 403 });
  }
  try {
    const context = await requireUser();
    const updated = await getDb()
      .update(notifications)
      .set({ readAt: new Date() })
      .where(and(eq(notifications.userId, context.user.id), isNull(notifications.readAt)))
      .returning({ id: notifications.id });
    return NextResponse.json({ ok: true, updatedCount: updated.length });
  } catch (error) {
    return handleApiError(error);
  }
}
