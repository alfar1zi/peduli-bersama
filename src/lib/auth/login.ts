import { and, eq, gt, isNull } from "drizzle-orm";
import type { Database } from "@/lib/db";
import { invites, memberships, users } from "@/lib/db/schema";


export interface LoginContext {
  invite: typeof invites.$inferSelect | undefined;
  user: typeof users.$inferSelect | undefined;
  activeMemberships: (typeof memberships.$inferSelect)[];
}

export async function loadLoginContext(db: Database, phoneHash: string): Promise<LoginContext> {
  const now = new Date();
  const invite = (
    await db
      .select()
      .from(invites)
      .where(
        and(eq(invites.phoneHash, phoneHash), isNull(invites.usedAt), gt(invites.expiresAt, now)),
      )
      .limit(1)
  )[0];

  const user = (
    await db.select().from(users).where(eq(users.phoneHash, phoneHash)).limit(1)
  )[0];

  const activeMemberships = user
    ? await db
        .select()
        .from(memberships)
        .where(and(eq(memberships.userId, user.id), eq(memberships.status, "ACTIVE")))
    : [];

  return { invite, user, activeMemberships };
}

export function canRequestOtp(context: LoginContext): boolean {
  return Boolean(context.invite || context.activeMemberships.length > 0);
}
