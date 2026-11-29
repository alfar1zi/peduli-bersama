import { and, count, desc, eq, isNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/guards";
import { handleApiError } from "@/lib/api";
import { getDb } from "@/lib/db";
import { notifications } from "@/lib/db/schema";

export async function GET() {
  try {
    const context = await requireUser();
    const db = getDb();
    // Count unread across the whole table, not just the 50 rows rendered.
    // Without this the header silently under-reports once a user has more
    // than one page of notifications.
    const [totals] = await db
      .select({ value: count() })
      .from(notifications)
      .where(and(eq(notifications.userId, context.user.id), isNull(notifications.readAt)));
    const rows = await db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, context.user.id))
      .orderBy(desc(notifications.createdAt))
      .limit(50);

    return NextResponse.json({
      items: rows.map((item) => ({
        id: item.id,
        type: item.type,
        payload: item.payload,
        readAt: item.readAt,
        createdAt: item.createdAt,
      })),
      unreadCount: totals?.value ?? 0,
      truncated: (totals?.value ?? 0) > rows.filter((item) => !item.readAt).length,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
