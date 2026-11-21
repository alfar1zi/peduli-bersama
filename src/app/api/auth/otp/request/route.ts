import { and, eq, gt, isNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { hashPhone, normalizePhone } from "@/lib/auth/crypto";
import { createOtp } from "@/lib/auth/otp";
import { allow } from "@/lib/auth/rate-limit";
import { getDb } from "@/lib/db";
import { invites, otpCodes } from "@/lib/db/schema";
import { getOtpSender } from "@/lib/otp/sender";

const schema = z.object({
  phone: z.string().min(8).max(20),
});

const GENERIC = { status: "sent" } as const;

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
  if (!allow(`phone:${phoneHash}`, 3, 15 * 60 * 1000)) {
    return NextResponse.json(GENERIC);
  }

  const db = getDb();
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

  if (!invite) return NextResponse.json(GENERIC);

  const otp = createOtp(phoneHash);
  await db.insert(otpCodes).values({
    phoneHash,
    codeHash: otp.codeHash,
    expiresAt: otp.expiresAt,
    kind: "LOGIN",
  });
  await getOtpSender().send(phone, otp.code);

  return NextResponse.json({
    ...GENERIC,
    demoCode: process.env.DEMO_MODE === "true" ? otp.code : undefined,
  });
}

function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  const host = request.headers.get("host");
  if (!host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
