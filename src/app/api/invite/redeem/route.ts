import { and, eq, gt, isNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/api";
import { encryptPhone, hashPhone, hashSessionToken, normalizePhone } from "@/lib/auth/crypto";
import { verifyOtp } from "@/lib/auth/otp";
import { allow } from "@/lib/auth/rate-limit";
import { OTP_MAX_ATTEMPTS } from "@/lib/auth/otp";
import { getDb } from "@/lib/db";
import { invites, memberships, otpCodes, users } from "@/lib/db/schema";
import { assertSameOrigin } from "@/lib/security/origin";

const schema = z.object({
  token: z.string().min(20),
  phone: z.string().min(8).max(20),
  code: z.string().regex(/^\d{6}$/),
});

/**
 * Redeem a one-time invite.
 *
 * The token is matched by hash, checked against its 15-minute expiry, and
 * consumed in the same transaction that creates the membership. A second use
 * fails because usedAt is set.
 */
export async function POST(request: Request) {
  try {
    if (!assertSameOrigin(request)) return NextResponse.json({ error: "BAD_ORIGIN" }, { status: 403 });
    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "INVALID_INPUT" }, { status: 400 });

    const db = getDb();
    const codeHash = hashSessionToken(parsed.data.token);
    const invite = (
      await db
        .select()
        .from(invites)
        .where(and(eq(invites.codeHash, codeHash), isNull(invites.usedAt), gt(invites.expiresAt, new Date())))
        .limit(1)
    )[0];
    if (!invite) return NextResponse.json({ error: "INVALID_OR_EXPIRED" }, { status: 400 });

    const phone = normalizePhone(parsed.data.phone);
    const phoneHash = hashPhone(phone);
    const tokenHash = hashSessionToken(parsed.data.token);
    if (!allow(`invite-redeem:${tokenHash}`, 10, 15 * 60 * 1000)) {
      return NextResponse.json({ error: "TOO_MANY_ATTEMPTS" }, { status: 429 });
    }
    let codeFailure: string | null = null;

    await db.transaction(async (tx) => {
      const otp = (
        await tx
          .select()
          .from(otpCodes)
          .where(and(eq(otpCodes.phoneHash, phoneHash), eq(otpCodes.kind, "COORDINATOR_ISSUED"), isNull(otpCodes.consumedAt)))
          .orderBy(otpCodes.expiresAt)
          .limit(1)
      )[0];
      const checked = otp ? verifyOtp(otp, phoneHash, parsed.data.code) : { ok: false as const, reason: "INVALID" };
      if (!checked.ok) {
        if (otp) {
          await tx.update(otpCodes).set({ attempts: otp.attempts + 1 }).where(eq(otpCodes.id, otp.id));
        }
        codeFailure = otp && otp.attempts + 1 >= OTP_MAX_ATTEMPTS ? "LOCKED" : "INVALID_CODE";
        return;
      }

      const consumed = await tx
        .update(invites)
        .set({ usedAt: new Date() })
        .where(and(eq(invites.id, invite.id), isNull(invites.usedAt)))
        .returning({ id: invites.id });
      if (consumed.length === 0) throw new Error("ALREADY_USED");

      // Conditional consume: a concurrent redeem cannot spend the same code.
      const spent = await tx
        .update(otpCodes)
        .set({ consumedAt: new Date() })
        .where(and(eq(otpCodes.id, otp!.id), isNull(otpCodes.consumedAt)))
        .returning({ id: otpCodes.id });
      if (spent.length === 0) throw new Error("CODE_ALREADY_USED");

      const existing = (await tx.select().from(users).where(eq(users.phoneHash, phoneHash)).limit(1))[0];
      let userId = existing?.id;
      if (!userId) {
        userId = (
          await tx
            .insert(users)
            .values({ phoneEnc: encryptPhone(phone), phoneHash, displayName: "Warga" })
            .returning({ id: users.id })
        )[0].id;
      }

      await tx
        .insert(memberships)
        .values({ communityId: invite.communityId, userId, role: "MEMBER", status: "ACTIVE" })
        .onConflictDoNothing();
    });

    if (codeFailure) return NextResponse.json({ error: codeFailure }, { status: 400 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error);
  }
}
