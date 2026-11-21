import { and, desc, eq, gt, isNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { isSameOrigin } from "@/lib/auth/csrf";
import { encryptPhone, hashPhone, normalizePhone } from "@/lib/auth/crypto";
import { verifyOtp } from "@/lib/auth/otp";
import { createSession } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { invites, memberships, otpCodes, users } from "@/lib/db/schema";

const schema = z.object({
  phone: z.string().min(8).max(20),
  code: z.string().length(6),
});

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return NextResponse.json({ error: "BAD_ORIGIN" }, { status: 403 });
  }

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "INVALID_INPUT" }, { status: 400 });
  }

  const phone = normalizePhone(parsed.data.phone);
  const phoneHash = hashPhone(phone);
  const db = getDb();

  const otp = (
    await db
      .select()
      .from(otpCodes)
      .where(eq(otpCodes.phoneHash, phoneHash))
      .orderBy(desc(otpCodes.createdAt))
      .limit(1)
  )[0];

  if (!otp) return NextResponse.json({ error: "INVALID_CODE" }, { status: 400 });

  const result = verifyOtp(otp, phoneHash, parsed.data.code);
  if (!result.ok) {
    await db
      .update(otpCodes)
      .set({ attempts: otp.attempts + 1 })
      .where(eq(otpCodes.id, otp.id));
    return NextResponse.json({ error: result.reason }, { status: 400 });
  }

  const invite = (
    await db
      .select()
      .from(invites)
      .where(
        and(
          eq(invites.phoneHash, phoneHash),
          isNull(invites.usedAt),
          gt(invites.expiresAt, new Date()),
        ),
      )
      .limit(1)
  )[0];

  if (!invite) return NextResponse.json({ error: "INVITE_EXPIRED" }, { status: 400 });

  await db.update(otpCodes).set({ consumedAt: new Date() }).where(eq(otpCodes.id, otp.id));
  await db.update(invites).set({ usedAt: new Date() }).where(eq(invites.id, invite.id));

  let userId = (await db.select({ id: users.id }).from(users).where(eq(users.phoneHash, phoneHash)).limit(1))[0]?.id;
  if (!userId) {
    userId = (
      await db
        .insert(users)
        .values({ phoneEnc: encryptPhone(phone), phoneHash, displayName: "Warga" })
        .returning({ id: users.id })
    )[0].id;
  }

  await db
    .insert(memberships)
    .values({
      communityId: invite.communityId,
      userId,
      role: "MEMBER",
      status: "ACTIVE",
    })
    .onConflictDoNothing();

  await createSession(userId);
  return NextResponse.json({ ok: true });
}
