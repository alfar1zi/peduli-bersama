import { eq } from "drizzle-orm";
import { auth } from "@/auth";
import { getDb } from "@/lib/db";
import { memberships } from "@/lib/db/schema";

export class AuthError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export async function requireUser() {
  const session = await auth();
  if (!session?.user?.id) throw new AuthError("Authentication required", 401);

  const db = getDb();
  const userMemberships = await db
    .select()
    .from(memberships)
    .where(eq(memberships.userId, session.user.id));

  return {
    user: {
      id: session.user.id,
      displayName: session.user.name ?? "Warga",
      locale: session.user.locale,
    },
    memberships: userMemberships,
  };
}

export async function requireMember(communityId: string) {
  const context = await requireUser();
  const active = context.memberships.find(
    (membership) => membership.communityId === communityId && membership.status === "ACTIVE",
  );
  if (!active) throw new AuthError("Community membership required", 403);
  return { ...context, membership: active };
}

export async function requireCoordinator(communityId: string) {
  const context = await requireMember(communityId);
  if (context.membership.role !== "COORDINATOR") {
    throw new AuthError("Coordinator role required", 403);
  }
  return context;
}
