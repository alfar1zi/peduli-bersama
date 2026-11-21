import { describe, expect, it } from "vitest";
import { evaluateClaim, isUniqueViolation } from "@/lib/domain/claimRules";

const base = {
  state: "VERIFIED" as const,
  membershipActive: true,
  isRequester: false,
  hasLiveClaim: false,
};

describe("claim rules", () => {
  it("allows one helper on a verified request", () => {
    expect(evaluateClaim(base)).toEqual({ ok: true, next: "CLAIMED" });
  });

  it("rejects non members, requesters and duplicate helpers", () => {
    expect(evaluateClaim({ ...base, membershipActive: false })).toEqual({
      ok: false,
      error: "NO_MEMBERSHIP",
    });
    expect(evaluateClaim({ ...base, isRequester: true })).toEqual({ ok: false, error: "OWN_REQUEST" });
    expect(evaluateClaim({ ...base, hasLiveClaim: true })).toEqual({ ok: false, error: "ALREADY_HELPED" });
  });

  it("rejects claims outside the verified state", () => {
    expect(evaluateClaim({ ...base, state: "SUBMITTED" })).toEqual({
      ok: false,
      error: "INVALID_TRANSITION",
    });
  });

  it("recognizes the database duplicate guard", () => {
    expect(isUniqueViolation(new Error("duplicate key value violates unique constraint"))).toBe(true);
    expect(isUniqueViolation(new Error("code: 23505"))).toBe(true);
    expect(isUniqueViolation(new Error("network down"))).toBe(false);
  });
});
