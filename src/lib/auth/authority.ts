import { createHash, timingSafeEqual } from "node:crypto";

/** Fixed authority account for the out-of-band verification console. */
export const AUTHORITY_USER_ID = "authority-user";

function safeMatch(a: string, b: string): boolean {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}

export function authorizeAuthority(raw: unknown): { id: string; name: string; locale: string } | null {
  const input = raw as { email?: unknown; password?: unknown } | null;
  const email = process.env.ADMIN_EMAIL?.trim();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) return null;
  if (typeof input?.email !== "string" || typeof input?.password !== "string") return null;
  if (!safeMatch(input.email.trim(), email) || !safeMatch(input.password, password)) return null;
  return { id: AUTHORITY_USER_ID, name: "Authority", locale: "id" };
}
