export type RequestState =
  | "SUBMITTED"
  | "NEEDS_INFO"
  | "VERIFIED"
  | "CLAIMED"
  | "HANDED_OVER"
  | "DELIVERED"
  | "CLOSED"
  | "DECLINED"
  | "CANCELLED"
  | "EXPIRED";

export type CloseOutcome = "FULFILLED" | "CANCELLED" | "DECLINED" | "EXPIRED";
export type ActorRole = "MEMBER" | "COORDINATOR" | "SYSTEM";

export type RequestAction =
  | "ASK_INFO"
  | "ANSWER_INFO"
  | "VERIFY"
  | "DECLINE"
  | "CANCEL"
  | "CLAIM"
  | "RELEASE"
  | "EXPIRE_CLAIM"
  | "DROP_OFF"
  | "DELIVER"
  | "CONFIRM_RECEIVED"
  | "EXPIRE"
  | "CLOSE";

export interface TransitionContext {
  isRequester?: boolean;
  isHelper?: boolean;
  assisted?: boolean;
  consentRecorded?: boolean;
  handoverMode?: "PICKUP_POINT" | "DOOR_DELIVERY";
  hasPublicCard?: boolean;
  hasLiveClaim?: boolean;
}

export type TransitionResult =
  | { ok: true; next: RequestState; closeOutcome?: CloseOutcome }
  | { ok: false; error: string };

interface Rule {
  next: RequestState;
  roles: ActorRole[];
  guard?: (context: TransitionContext) => string | null;
  closeOutcome?: CloseOutcome;
}

const noRequesterClaim = (context: TransitionContext) =>
  context.isRequester ? "OWN_REQUEST" : null;

const rules: Record<RequestState, Partial<Record<RequestAction, Rule>>> = {
  SUBMITTED: {
    ASK_INFO: { next: "NEEDS_INFO", roles: ["COORDINATOR"] },
    VERIFY: {
      next: "VERIFIED",
      roles: ["COORDINATOR"],
      guard: (context) =>
        context.assisted && !context.consentRecorded ? "CONSENT_REQUIRED" : null,
    },
    DECLINE: { next: "DECLINED", roles: ["COORDINATOR"], closeOutcome: "DECLINED" },
    CANCEL: { next: "CANCELLED", roles: ["MEMBER", "COORDINATOR"], closeOutcome: "CANCELLED" },
    EXPIRE: { next: "EXPIRED", roles: ["SYSTEM"], closeOutcome: "EXPIRED" },
  },
  NEEDS_INFO: {
    ANSWER_INFO: { next: "SUBMITTED", roles: ["MEMBER"] },
    CANCEL: { next: "CANCELLED", roles: ["MEMBER", "COORDINATOR"], closeOutcome: "CANCELLED" },
  },
  VERIFIED: {
    CLAIM: {
      next: "CLAIMED",
      roles: ["MEMBER"],
      guard: (context) =>
        context.hasLiveClaim ? "ALREADY_HELPED" : noRequesterClaim(context),
    },
    CANCEL: { next: "CANCELLED", roles: ["MEMBER", "COORDINATOR"], closeOutcome: "CANCELLED" },
    EXPIRE: { next: "EXPIRED", roles: ["SYSTEM"], closeOutcome: "EXPIRED" },
  },
  CLAIMED: {
    RELEASE: { next: "VERIFIED", roles: ["MEMBER", "COORDINATOR"] },
    EXPIRE_CLAIM: { next: "VERIFIED", roles: ["SYSTEM"] },
    DROP_OFF: { next: "HANDED_OVER", roles: ["MEMBER"] },
    CANCEL: { next: "CANCELLED", roles: ["COORDINATOR"], closeOutcome: "CANCELLED" },
  },
  HANDED_OVER: {
    DELIVER: {
      next: "DELIVERED",
      roles: ["COORDINATOR"],
      guard: (context) =>
        context.handoverMode === "DOOR_DELIVERY" ? null : "WRONG_HANDOVER_MODE",
    },
    CONFIRM_RECEIVED: {
      next: "CLOSED",
      roles: ["MEMBER", "COORDINATOR"],
      closeOutcome: "FULFILLED",
    },
    CLOSE: { next: "CLOSED", roles: ["COORDINATOR"], closeOutcome: "FULFILLED" },
  },
  DELIVERED: {
    CONFIRM_RECEIVED: { next: "CLOSED", roles: ["MEMBER", "COORDINATOR"], closeOutcome: "FULFILLED" },
    CLOSE: { next: "CLOSED", roles: ["COORDINATOR"], closeOutcome: "FULFILLED" },
  },
  CLOSED: {},
  DECLINED: {},
  CANCELLED: {},
  EXPIRED: {},
};

export function transition(
  current: RequestState,
  action: RequestAction,
  actorRole: ActorRole,
  context: TransitionContext = {},
): TransitionResult {
  const rule = rules[current][action];
  if (!rule) return { ok: false, error: "INVALID_TRANSITION" };
  if (!rule.roles.includes(actorRole)) return { ok: false, error: "FORBIDDEN_ROLE" };
  const guardError = rule.guard?.(context) ?? null;
  if (guardError) return { ok: false, error: guardError };
  return rule.closeOutcome
    ? { ok: true, next: rule.next, closeOutcome: rule.closeOutcome }
    : { ok: true, next: rule.next };
}
