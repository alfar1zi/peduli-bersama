import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { requireUser } from "@/lib/auth/guards";
import { getDb } from "@/lib/db";
import { communities as communitiesTable } from "@/lib/db/schema";
import { users } from "@/lib/db/schema";
import { handleApiError } from "@/lib/api";

export async function GET() {
  try {
    const context = await requireUser();
    const row = (
      await getDb().select({ position: users.position }).from(users).where(eq(users.id, context.user.id)).limit(1)
    )[0];
    return NextResponse.json({
      user: {
        id: context.user.id,
        displayName: context.user.displayName,
        position: row?.position ?? null,
        locale: context.user.locale,
      },
      communities: await Promise.all(
        context.memberships.map(async (membership) => {
          const row = (
            await getDb()
              .select({ name: communitiesTable.name })
              .from(communitiesTable)
              .where(eq(communitiesTable.id, membership.communityId))
              .limit(1)
          )[0];
          return {
            id: membership.communityId,
            role: membership.role,
            status: membership.status,
            name: row?.name ?? "",
          };
        }),
      ),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
