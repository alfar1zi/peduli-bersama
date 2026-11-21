import { getSessionContext, type SessionContext } from "./session";

export class AuthError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export async function requireUser(): Promise<SessionContext> {
  const context = await getSessionContext();
  if (!context) throw new AuthError("Authentication required", 401);
  return context;
}

export async function requireCoordinator(communityId: string): Promise<SessionContext> {
  const context = await requireUser();
  const allowed = context.memberships.some(
    (membership) =>
      membership.communityId === communityId &&
      membership.role === "COORDINATOR" &&
      membership.status === "ACTIVE",
  );
  if (!allowed) throw new AuthError("Coordinator role required", 403);
  return context;
}
