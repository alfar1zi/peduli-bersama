import { and, eq, isNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/api";
import { hashPhone, normalizePhone } from "@/lib/auth/crypto";
import { createOtp } from "@/lib/auth/otp";
import { allow } from "@/lib/auth/rate-limit";
import { getDb } from "@/lib/db";
import { otpCodes } from "@/lib/db/schema";
import { getOtpSender } from "@/lib/otp/sender";
import { assertSameOrigin } from "@/lib/security/origin";

const schema = z.object({ phone: z.string().min(8).max(20) });

export async function POST(request: Request) {
  try {
    if (!assertSameOrigin(request)) return NextResponse.json({ error: "BAD_ORIGIN" }, { status: 403 });
    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "INVALID_INPUT" }, { status: 400 });
    const phone = normalizePhone(parsed.data.phone);
    const phoneHash = hashPhone(phone);
    if (!allow(`invite-otp:${phoneHash}`, 3, 15 * 60 * 1000)) {
      return NextResponse.json({ error: "TOO_MANY_ATTEMPTS" }, { status: 429 });
    }
    const otp = createOtp(phoneHash);
    const db = getDb();

    await db.transaction(async (tx) => {
      await tx
        .update(otpCodes)
        .set({ consumedAt: new Date() })
        .where(and(eq(otpCodes.phoneHash, phoneHash), isNull(otpCodes.consumedAt)));
      await tx.insert(otpCodes).values({
        phoneHash,
        codeHash: otp.codeHash,
        expiresAt: otp.expiresAt,
        kind: "COORDINATOR_ISSUED",
      });
    });
    await getOtpSender().send(phone, otp.code);

    return NextResponse.json({
      status: "sent",
      demoCode: process.env.DEMO_MODE === "true" ? otp.code : undefined,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
