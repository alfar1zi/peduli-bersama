import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { encryptPhone, hashPhone, normalizePhone } from "@/lib/auth/crypto";
import { canRequestOtp, loadLoginContext } from "@/lib/auth/login";
import { verifyOtp } from "@/lib/auth/otp";
import { getDb } from "@/lib/db";
import { invites, memberships, otpCodes, users } from "@/lib/db/schema";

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

  const otp = (
    await db
      .select()
      .from(otpCodes)
      .where(and(eq(otpCodes.phoneHash, phoneHash), eq(otpCodes.kind, "LOGIN")))
      .orderBy(desc(otpCodes.createdAt))
      .limit(1)
  )[0];
  if (!otp) return null;

  const result = verifyOtp(otp, phoneHash, parsed.data.code);
  if (!result.ok) {
    await db
      .update(otpCodes)
      .set({ attempts: otp.attempts + 1 })
      .where(eq(otpCodes.id, otp.id));
    return null;
  }

  const context = await loadLoginContext(db, phoneHash);
  if (!canRequestOtp(context)) return null;

  let userId = context.user?.id;
  if (!userId) {
    userId = (
      await db
        .insert(users)
        .values({ phoneEnc: encryptPhone(phone), phoneHash, displayName: "Warga" })
        .returning({ id: users.id })
    )[0].id;
  }

  if (context.invite) {
    await db
      .insert(memberships)
      .values({ communityId: context.invite.communityId, userId, role: "MEMBER", status: "ACTIVE" })
      .onConflictDoNothing();
    await db.update(invites).set({ usedAt: new Date() }).where(eq(invites.id, context.invite.id));
  }

  await db.update(otpCodes).set({ consumedAt: new Date() }).where(eq(otpCodes.id, otp.id));

  return {
    id: userId,
    name: context.user?.displayName ?? "Warga",
    locale: context.user?.locale ?? "id",
  };
}
