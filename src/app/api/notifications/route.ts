import { desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/guards";
import { handleApiError } from "@/lib/api";
import { getDb } from "@/lib/db";
import { notifications } from "@/lib/db/schema";

export async function GET() {
  try {
    const context = await requireUser();
    const rows = await getDb()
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
      unreadCount: rows.filter((item) => !item.readAt).length,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
