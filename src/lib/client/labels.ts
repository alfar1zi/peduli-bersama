"use client";

import { useTranslations } from "next-intl";
import type { MemberNeedCard } from "./fetcher";

export function useNeedCardLabels() {
  const age = useTranslations("age");
  const handover = useTranslations("handover");
  const categories = useTranslations("categories");
  const state = useTranslations("state");

  function ageText(card: MemberNeedCard): string {
    if (card.ageBucket === "JUST_NOW") return age("justNow");
    if (card.ageBucket === "HOURS") return age("hoursAgo", { count: card.ageValue });
    return age("daysAgo", { count: card.ageValue });
  }

  function handoverText(mode: string): string {
    if (mode === "PICKUP_POINT" || mode === "DOOR_DELIVERY") return handover(mode);
    return mode.replaceAll("_", " ");
  }

  function categoryText(category: string): string {
    if (category === "STAPLE_FOOD" || category === "COOKED_MEAL" || category === "BABY_OR_SPECIAL_FOOD") {
      return categories(category);
    }
    return category.replaceAll("_", " ");
  }

  /** Request states are enums in the database; never show the raw value. */
  function stateText(value: string): string {
    const known = [
      "SUBMITTED", "NEEDS_INFO", "VERIFIED", "CLAIMED", "HANDED_OVER",
      "DELIVERED", "CLOSED", "DECLINED", "CANCELLED", "EXPIRED",
    ];
    return known.includes(value) ? state(value) : value.replaceAll("_", " ").toLowerCase();
  }

  /** ISO timestamp -> a short local date, never the raw string. */
  function dateText(value: string): string {
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return value;
    return d.toLocaleString("id-ID", {
      day: "numeric", month: "short", hour: "2-digit", minute: "2-digit",
    });
  }

  return { ageText, handoverText, categoryText, stateText, dateText };
}
