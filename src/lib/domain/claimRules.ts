import { transition, type RequestState, type TransitionResult } from "./requestMachine";

export interface ClaimInput {
  state: RequestState;
  membershipActive: boolean;
  isRequester: boolean;
  hasLiveClaim: boolean;
}

export function evaluateClaim(input: ClaimInput): TransitionResult {
  if (!input.membershipActive) return { ok: false, error: "NO_MEMBERSHIP" };
  return transition(input.state, "CLAIM", "MEMBER", {
    isRequester: input.isRequester,
    hasLiveClaim: input.hasLiveClaim,
  });
}

export function isUniqueViolation(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return message.includes("23505") || message.toLowerCase().includes("duplicate key");
}
