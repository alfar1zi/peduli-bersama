import { and, eq, isNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { hashPhone, normalizePhone } from "@/lib/auth/crypto";
import { canRequestOtp, loadLoginContext } from "@/lib/auth/login";
import { createOtp } from "@/lib/auth/otp";
import { allow } from "@/lib/auth/rate-limit";
import { getDb } from "@/lib/db";
import { otpCodes } from "@/lib/db/schema";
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
  const otpLimit = process.env.NODE_ENV === "production" ? 3 : 200;
  if (!allow(`phone:${phoneHash}`, otpLimit, 15 * 60 * 1000)) {
    return NextResponse.json(GENERIC);
  }

  const db = getDb();
  const context = await loadLoginContext(db, phoneHash);

  if (!canRequestOtp(context)) return NextResponse.json(GENERIC);

  const otp = createOtp(phoneHash);
  // A new code must invalidate the previous one for the same number. Two live
  // rows would let the screen show the code it just received while verification
  // reads the newest row, and the person would be told a valid code is wrong.
  await db.transaction(async (tx) => {
    await tx
      .update(otpCodes)
      .set({ consumedAt: new Date() })
      .where(and(eq(otpCodes.phoneHash, phoneHash), isNull(otpCodes.consumedAt)));
    await tx.insert(otpCodes).values({
      phoneHash,
      codeHash: otp.codeHash,
      expiresAt: otp.expiresAt,
      kind: "LOGIN",
    });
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
