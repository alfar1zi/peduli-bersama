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

/**
 * Superadmin is an out-of-band operator, not an app role. Access is granted
 * only through a per-deployment allowlist. An empty allowlist denies everyone.
 * Plain numbers are hashed on read so the source never holds a phone number.
 */
export async function requireSuperAdmin() {
  const context = await requireUser();
  const raw = process.env.SUPERADMIN_PHONES?.trim();
  if (!raw) throw new AuthError("Superadmin access required", 403);

  const { eq } = await import("drizzle-orm");
  const { users } = await import("@/lib/db/schema");
  const { hashPhone, normalizePhone } = await import("@/lib/auth/crypto");
  const allowed = new Set(
    raw.split(",").map((value) => hashPhone(normalizePhone(value.trim()))).filter(Boolean),
  );
  const [row] = await getDb().select({ phoneHash: users.phoneHash }).from(users).where(eq(users.id, context.user.id)).limit(1);
  if (!row || !allowed.has(row.phoneHash)) throw new AuthError("Superadmin access required", 403);
  return context;
}
