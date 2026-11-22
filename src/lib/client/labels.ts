"use client";

import { useTranslations } from "next-intl";
import type { MemberNeedCard } from "./fetcher";

export function useNeedCardLabels() {
  const age = useTranslations("age");
  const handover = useTranslations("handover");
  const categories = useTranslations("categories");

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

  return { ageText, handoverText, categoryText };
}
