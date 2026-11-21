import type { RequestState } from "@/lib/domain/requestMachine";

export interface MemberNeedCard {
  id: string;
  category: string;
  householdSize: number;
  days: number;
  fitTags: string[];
  urgency: string;
  ageLabel: string;
  handoverLabel: string;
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

export function coarseAge(submittedAt: Date, now = new Date()): string {
  const minutes = Math.max(0, Math.floor((now.getTime() - submittedAt.getTime()) / 60_000));
  if (minutes < 60) return "baru saja";
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} jam lalu`;
  return `${Math.floor(hours / 24)} hari lalu`;
}

export function toMemberNeedCard(request: NeedCardSource, now = new Date()): MemberNeedCard {
  return {
    id: request.id,
    category: request.category,
    householdSize: request.householdSize,
    days: request.days,
    fitTags: [...request.fitTags],
    urgency: request.urgency,
    ageLabel: coarseAge(request.submittedAt, now),
    handoverLabel:
      request.handoverMode === "DOOR_DELIVERY"
        ? "Diantar koordinator"
        : "Ambil di titik penyerahan",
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
