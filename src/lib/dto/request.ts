import type { RequestState } from "@/lib/domain/requestMachine";

export type AgeBucket = "JUST_NOW" | "HOURS" | "DAYS";

export interface MemberNeedCard {
  id: string;
  category: string;
  householdSize: number;
  days: number;
  fitTags: string[];
  urgency: string;
  ageBucket: AgeBucket;
  ageValue: number;
  handoverMode: string;
  state: RequestState;
}

interface NeedCardSource {
  id: string;
  category: string;
  householdSize: number;
  days: number;
  fitTags: string[];
  urgency: string;
  handoverMode: string;
  state: RequestState;
  submittedAt: Date;
}

export function coarseAge(submittedAt: Date, now = new Date()): { bucket: AgeBucket; value: number } {
  const minutes = Math.max(0, Math.floor((now.getTime() - submittedAt.getTime()) / 60_000));
  if (minutes < 60) return { bucket: "JUST_NOW", value: 0 };
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return { bucket: "HOURS", value: hours };
  return { bucket: "DAYS", value: Math.floor(hours / 24) };
}

export function toMemberNeedCard(request: NeedCardSource, now = new Date()): MemberNeedCard {
  const age = coarseAge(request.submittedAt, now);
  return {
    id: request.id,
    category: request.category,
    householdSize: request.householdSize,
    days: request.days,
    fitTags: [...request.fitTags],
    urgency: request.urgency,
    ageBucket: age.bucket,
    ageValue: age.value,
    handoverMode: request.handoverMode,
    state: request.state,
  };
}

interface PublicCardSource {
  category: string;
  householdSize: number;
  days: number;
  fitTags: string[];
  urgency: string;
  handoverMode: string;
}

export function buildPublicCard(request: PublicCardSource) {
  return {
    category: request.category,
    householdSize: request.householdSize,
    days: request.days,
    fitTags: [...request.fitTags],
    urgency: request.urgency,
    handoverMode: request.handoverMode,
  };
}
