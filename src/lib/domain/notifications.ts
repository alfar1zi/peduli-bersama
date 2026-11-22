import { and, eq } from "drizzle-orm";
import type { Database } from "@/lib/db";
import { memberships, notifications } from "@/lib/db/schema";

type Writer = Pick<Database, "select" | "insert">;

export async function notifyCoordinators(
  db: Writer,
  communityId: string,
  type: string,
  payload: Record<string, unknown>,
): Promise<void> {
  const coordinators = await db
    .select({ userId: memberships.userId })
    .from(memberships)
    .where(
      and(
        eq(memberships.communityId, communityId),
        eq(memberships.role, "COORDINATOR"),
        eq(memberships.status, "ACTIVE"),
      ),
    );

  for (const coordinator of coordinators) {
    await db.insert(notifications).values({ userId: coordinator.userId, communityId, type, payload });
  }
}
