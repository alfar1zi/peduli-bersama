import { generateOtpCode, hashOtpCode, safeEqualHex } from "./crypto";

export const OTP_LENGTH = 6;
export const OTP_TTL_MS = 10 * 60 * 1000;
export const OTP_MAX_ATTEMPTS = 5;

export type OtpFailure = "EXPIRED" | "LOCKED" | "INVALID" | "CONSUMED";

export type OtpVerification =
  | { ok: true }
  | { ok: false; reason: OtpFailure };

export interface OtpRecordView {
  codeHash: string;
  attempts: number;
  expiresAt: Date;
  consumedAt: Date | null;
}

export function createOtp(phoneHash: string, now = new Date()) {
  const code = generateOtpCode();
  return {
    code,
    codeHash: hashOtpCode(phoneHash, code),
    expiresAt: new Date(now.getTime() + OTP_TTL_MS),
  };
}

export function verifyOtp(
  record: OtpRecordView,
  phoneHash: string,
  submitted: string,
  now = new Date(),
): OtpVerification {
  if (record.consumedAt) return { ok: false, reason: "CONSUMED" };
  if (now.getTime() >= record.expiresAt.getTime()) return { ok: false, reason: "EXPIRED" };
  if (record.attempts >= OTP_MAX_ATTEMPTS) return { ok: false, reason: "LOCKED" };
  if (!/^\d{6}$/.test(submitted)) return { ok: false, reason: "INVALID" };
  if (!safeEqualHex(record.codeHash, hashOtpCode(phoneHash, submitted))) {
    return { ok: false, reason: "INVALID" };
  }
  return { ok: true };
}
