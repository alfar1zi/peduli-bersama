import { beforeEach, describe, expect, it } from "vitest";
import {
  decryptPhone,
  encryptPhone,
  hashOtpCode,
  hashPhone,
  normalizePhone,
} from "@/lib/auth/crypto";
import { createOtp, OTP_MAX_ATTEMPTS, OTP_TTL_MS, verifyOtp } from "@/lib/auth/otp";
import { allow, resetRateLimits } from "@/lib/auth/rate-limit";

const pepper = Buffer.alloc(32, 1).toString("base64");
const encKey = Buffer.alloc(32, 2).toString("base64");
process.env.PHONE_HASH_PEPPER = pepper;
process.env.PHONE_ENC_KEY = encKey;

beforeEach(() => {
  resetRateLimits();
});

describe("phone handling", () => {
  it("normalizes local and international formats", () => {
    expect(normalizePhone("081234567890")).toBe("+6281234567890");
    expect(normalizePhone("+62 812-3456-7890")).toBe("+6281234567890");
    expect(normalizePhone("6281234567890")).toBe("+6281234567890");
  });

  it("round trips encryption", () => {
    const phone = normalizePhone("081234567890");
    expect(decryptPhone(encryptPhone(phone))).toBe(phone);
  });

  it("hashes the same phone the same way", () => {
    const phone = normalizePhone("081234567890");
    expect(hashPhone(phone)).toBe(hashPhone(phone));
    expect(hashPhone(phone)).not.toBe(hashPhone(normalizePhone("081234567891")));
  });
});

describe("one time codes", () => {
  const now = new Date("2026-11-22T00:00:00.000Z");
  const phoneHash = hashPhone(normalizePhone("081234567890"));

  it("accepts the correct code", () => {
    const otp = createOtp(phoneHash, now);
    expect(
      verifyOtp(
        { codeHash: otp.codeHash, attempts: 0, expiresAt: otp.expiresAt, consumedAt: null },
        phoneHash,
        otp.code,
        now,
      ),
    ).toEqual({ ok: true });
  });

  it("rejects a wrong code without consuming an attempt here", () => {
    const otp = createOtp(phoneHash, now);
    const result = verifyOtp(
      { codeHash: otp.codeHash, attempts: 0, expiresAt: otp.expiresAt, consumedAt: null },
      phoneHash,
      "000000" === otp.code ? "111111" : "000000",
      now,
    );
    expect(result).toEqual({ ok: false, reason: "INVALID" });
  });

  it("locks after the attempt limit", () => {
    expect(
      verifyOtp(
        {
          codeHash: hashOtpCode(phoneHash, "123456"),
          attempts: OTP_MAX_ATTEMPTS,
          expiresAt: new Date(now.getTime() + OTP_TTL_MS),
          consumedAt: null,
        },
        phoneHash,
        "123456",
        now,
      ),
    ).toEqual({ ok: false, reason: "LOCKED" });
  });

  it("expires after ten minutes", () => {
    const otp = createOtp(phoneHash, now);
    expect(
      verifyOtp(
        { codeHash: otp.codeHash, attempts: 0, expiresAt: otp.expiresAt, consumedAt: null },
        phoneHash,
        otp.code,
        new Date(now.getTime() + OTP_TTL_MS),
      ),
    ).toEqual({ ok: false, reason: "EXPIRED" });
  });

  it("rejects a consumed code", () => {
    const otp = createOtp(phoneHash, now);
    expect(
      verifyOtp(
        { codeHash: otp.codeHash, attempts: 0, expiresAt: otp.expiresAt, consumedAt: now },
        phoneHash,
        otp.code,
        now,
      ),
    ).toEqual({ ok: false, reason: "CONSUMED" });
  });
});

describe("request limits", () => {
  it("allows three sends then blocks within the window", () => {
    expect(allow("phone:abc", 3, 900_000, 0)).toBe(true);
    expect(allow("phone:abc", 3, 900_000, 1)).toBe(true);
    expect(allow("phone:abc", 3, 900_000, 2)).toBe(true);
    expect(allow("phone:abc", 3, 900_000, 3)).toBe(false);
    expect(allow("phone:abc", 3, 900_000, 900_001)).toBe(true);
  });
});
