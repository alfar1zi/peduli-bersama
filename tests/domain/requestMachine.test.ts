import { describe, expect, it } from "vitest";
import { transition } from "@/lib/domain/requestMachine";

describe("request state machine", () => {
  it("verifies a submitted request", () => {
    expect(transition("SUBMITTED", "VERIFY", "COORDINATOR")).toEqual({ ok: true, next: "VERIFIED" });
  });

  it("blocks verification of an assisted request without consent", () => {
    expect(
      transition("SUBMITTED", "VERIFY", "COORDINATOR", { assisted: true, consentRecorded: false }),
    ).toEqual({ ok: false, error: "CONSENT_REQUIRED" });
  });

  it("allows verification after consent is recorded", () => {
    expect(
      transition("SUBMITTED", "VERIFY", "COORDINATOR", { assisted: true, consentRecorded: true }),
    ).toEqual({ ok: true, next: "VERIFIED" });
  });

  it("blocks a member from claiming their own request", () => {
    expect(transition("VERIFIED", "CLAIM", "MEMBER", { isRequester: true })).toEqual({
      ok: false,
      error: "OWN_REQUEST",
    });
  });

  it("blocks a second claim", () => {
    expect(transition("VERIFIED", "CLAIM", "MEMBER", { hasLiveClaim: true })).toEqual({
      ok: false,
      error: "ALREADY_HELPED",
    });
  });

  it("releases a claim back to verified", () => {
    expect(transition("CLAIMED", "RELEASE", "MEMBER")).toEqual({ ok: true, next: "VERIFIED" });
  });

  it("requires door handover for delivery", () => {
    expect(transition("HANDED_OVER", "DELIVER", "COORDINATOR", { handoverMode: "PICKUP_POINT" })).toEqual({
      ok: false,
      error: "WRONG_HANDOVER_MODE",
    });
    expect(transition("HANDED_OVER", "DELIVER", "COORDINATOR", { handoverMode: "DOOR_DELIVERY" })).toEqual({
      ok: true,
      next: "DELIVERED",
    });
  });

  it("closes with an outcome", () => {
    expect(transition("HANDED_OVER", "CONFIRM_RECEIVED", "MEMBER")).toEqual({
      ok: true,
      next: "CLOSED",
      closeOutcome: "FULFILLED",
    });
  });

  it("rejects forbidden roles and terminal states", () => {
    expect(transition("SUBMITTED", "VERIFY", "MEMBER")).toEqual({ ok: false, error: "FORBIDDEN_ROLE" });
    expect(transition("CLOSED", "CLAIM", "MEMBER")).toEqual({ ok: false, error: "INVALID_TRANSITION" });
  });
});
