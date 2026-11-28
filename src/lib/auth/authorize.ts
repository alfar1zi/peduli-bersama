import { and, desc, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { encryptPhone, hashPhone, normalizePhone } from "@/lib/auth/crypto";
import { canRequestOtp, loadLoginContext } from "@/lib/auth/login";
import { verifyOtp } from "@/lib/auth/otp";
import { allow } from "@/lib/auth/rate-limit";
import { getDb } from "@/lib/db";
import { communities, invites, memberships, otpCodes, users } from "@/lib/db/schema";

const credentialsSchema = z.object({
  phone: z.string().min(8).max(20),
  code: z.string().length(6),
});

export interface AuthorizedUser {
  id: string;
  name: string;
  locale: string;
}

export async function authorizeCredentials(raw: unknown): Promise<AuthorizedUser | null> {
  const parsed = credentialsSchema.safeParse(raw);
  if (!parsed.success) return null;

  const phone = normalizePhone(parsed.data.phone);
  const phoneHash = hashPhone(phone);
  const db = getDb();
  const demoLogin = process.env.DEMO_MODE === "true" && parsed.data.code === "000000";

  const otp = demoLogin
    ? undefined
    : (
        await db
          .select()
          .from(otpCodes)
          .where(and(eq(otpCodes.phoneHash, phoneHash), eq(otpCodes.kind, "LOGIN")))
          .orderBy(desc(otpCodes.createdAt))
          .limit(1)
      )[0];
  if (!demoLogin && !otp) return null;

  if (!demoLogin) {
    const result = verifyOtp(otp!, phoneHash, parsed.data.code);
    if (!result.ok) {
      // A locked code stays locked. Recording another attempt each time would
      // make attempts grow without bound and hide the real lockout reason.
      if (result.reason !== "LOCKED") {
        await db
          .update(otpCodes)
          .set({ attempts: otp!.attempts + 1 })
          .where(eq(otpCodes.id, otp!.id));
      }
      return null;
    }
  }

  // Login verification gets the same per-phone ceiling as OTP requests, so a
  // wrong-code loop cannot keep guessing even before OTP_MAX_ATTEMPTS.
  const verifyLimit = process.env.NODE_ENV === "production" ? 3 : 200;
  if (!allow(`login-verify:${phoneHash}`, verifyLimit, 15 * 60 * 1000)) return null;

  const context = await loadLoginContext(db, phoneHash);
  const eligible = canRequestOtp(context);
  // In demo mode any phone can sign in with 000000. An unknown number joins
  // the sample community so the flow has real data to show on video.
  let autoCommunityId: string | undefined;
  if (!eligible) {
    if (!demoLogin) return null;
    const demoCommunity = (
      await db
        .select({ id: communities.id })
        .from(communities)
        .orderBy(communities.createdAt)
        .limit(1)
    )[0];
    if (!demoCommunity) return null;
    autoCommunityId = demoCommunity.id;
  }

  const now = new Date();
  let userId: string | undefined;
  let displayName = "Warga";
  let locale = "id";

  await db.transaction(async (tx) => {
    userId = context.user?.id;
    if (!userId) {
      userId = (
        await tx
          .insert(users)
          .values({ phoneEnc: encryptPhone(phone), phoneHash, displayName: "Warga" })
          .returning({ id: users.id })
      )[0].id;
    }

    if (autoCommunityId && userId) {
      await tx
        .insert(memberships)
        .values({ communityId: autoCommunityId, userId, role: "MEMBER", status: "ACTIVE" })
        .onConflictDoNothing();
    }

    if (context.invite) {
      await tx
        .insert(memberships)
        .values({ communityId: context.invite.communityId, userId, role: "MEMBER", status: "ACTIVE" })
        .onConflictDoNothing();
      const consumed = await tx
        .update(invites)
        .set({ usedAt: now })
        .where(and(eq(invites.id, context.invite.id), isNull(invites.usedAt)))
        .returning({ id: invites.id });
      if (consumed.length === 0) throw new Error("INVITE_ALREADY_USED");
    }

    if (otp) {
      const spent = await tx
        .update(otpCodes)
        .set({ consumedAt: now })
        .where(and(eq(otpCodes.id, otp.id), isNull(otpCodes.consumedAt)))
        .returning({ id: otpCodes.id });
      if (spent.length === 0) throw new Error("CODE_ALREADY_USED");
    }

    displayName = context.user?.displayName ?? "Warga";
    locale = context.user?.locale ?? "id";
  });

  return { id: userId!, name: displayName, locale };
}
