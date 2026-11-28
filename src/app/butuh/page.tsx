"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import useSWR from "swr";
import { ActionButton } from "@/components/action-button";
import { ActionLink } from "@/components/action";
import { useNeedCardLabels } from "@/lib/client/labels";
import { fetcher, type MeResponse, type MemberNeedCard } from "@/lib/client/fetcher";

type Category = "STAPLE_FOOD" | "COOKED_MEAL" | "BABY_OR_SPECIAL_FOOD";
type Method = "PICKUP_POINT" | "DOOR_DELIVERY";
type Urgency = "URGENT" | "IMPORTANT" | "NORMAL";
type SortMode = "newest" | "urgency";

const CATEGORY_ICONS: Record<Category, { src: string; alt: string }> = {
  STAPLE_FOOD: { src: "/brand/cat-sembako.png", alt: "" },
  COOKED_MEAL: { src: "/brand/cat-masakan.png", alt: "" },
  BABY_OR_SPECIAL_FOOD: { src: "/brand/cat-bayi.png", alt: "" },
};

const URGENCY_TONE: Record<string, string> = {
  URGENT: "urgent",
  IMPORTANT: "important",
  NORMAL: "normal",
};
const URGENCY_ICON: Record<string, string> = {
  URGENT: "/brand/ic-lightning.svg",
  IMPORTANT: "/brand/q-important.svg",
  NORMAL: "/brand/q-normal.svg",
};
const URGENCY_LABEL: Record<string, string> = {
  URGENT: "Mendesak",
  IMPORTANT: "Penting",
  NORMAL: "Biasa",
};

const CATEGORY_CHIPS: { value: Category | "all"; icon?: string }[] = [
  { value: "all" },
  { value: "STAPLE_FOOD", icon: CATEGORY_ICONS.STAPLE_FOOD.src },
  { value: "COOKED_MEAL", icon: CATEGORY_ICONS.COOKED_MEAL.src },
  { value: "BABY_OR_SPECIAL_FOOD", icon: CATEGORY_ICONS.BABY_OR_SPECIAL_FOOD.src },
];

/**
 * The needs board.
 *
 * The full feed loads from one request and the three filters plus the sort run
 * in the browser. That keeps the interaction immediate on a phone while the
 * server stays the only source of truth for what a member may see.
 */
export default function NeedsPage() {
  const t = useTranslations("pages.needs");
  const labels = useNeedCardLabels();
  const a = useTranslations("actions");
  const fit = useTranslations("fitTags");
  const catT = useTranslations("categories");
  const handoverT = useTranslations("handover");
  const urgencyT = useTranslations("urgency");

  const [category, setCategory] = useState<Category | "all">("all");
  const [method, setMethod] = useState<Method | "all">("all");
  const [urgency, setUrgency] = useState<Urgency | "all">("all");
  const [sort, setSort] = useState<SortMode>("newest");

  const me = useSWR<MeResponse>("/api/me", fetcher);
  const communityId = me.data?.communities.find((item) => item.status === "ACTIVE")?.id;
  const feed = useSWR<{ cards: MemberNeedCard[] }>(
    communityId ? `/api/needs?communityId=${communityId}` : null,
    fetcher,
  );

  const visible = useMemo(() => {
    const cards = (feed.data?.cards ?? []).filter((card) => {
      if (category !== "all" && card.category !== category) return false;
      if (method !== "all" && card.handoverMode !== method) return false;
      if (urgency !== "all" && card.urgency !== urgency) return false;
      return true;
    });
    if (sort === "urgency") {
      return cards.sort((left, right) =>
        left.urgency === right.urgency ? 0 : left.urgency === "URGENT" ? -1 : 1,
      );
    }
    return cards;
  }, [feed.data, category, method, urgency, sort]);

  function categoryLabel(value: string) {
    return value === "STAPLE_FOOD" || value === "COOKED_MEAL" || value === "BABY_OR_SPECIAL_FOOD"
      ? catT(value)
      : labels.categoryText(value);
  }

  const FIT_KEYS = ["SOFT_FOOD", "NO_SPICY", "EASY_TO_OPEN", "BABY_FORMULA", "LACTOSE_FREE", "OTHER"];
  function fitTagLabel(value: string) {
    if (FIT_KEYS.includes(value)) return fit(value);
    const legacy: Record<string, string> = { beras: "Beras", minyak: "Minyak" };
    return legacy[value] ?? value.replaceAll("_", " ").toLocaleLowerCase("id-ID");
  }

  /** Every special need carries its own glyph, never bare text. */
  function fitTagIcon(value: string) {
    if (value === "EASY_TO_OPEN") return "/brand/ic-easy_open.svg";
    if (value === "NO_SPICY") return "/brand/ic-no-spicy.svg";
    if (value === "SOFT_FOOD") return "/brand/ic-utensils.svg";
    if (value === "BABY_FORMULA") return "/brand/ic-baby-formula.png";
    if (value === "LACTOSE_FREE") return "/brand/ic-lactose-free.svg";
    if (value === "beras") return "/brand/ic-beras.svg";
    if (value === "minyak") return "/brand/ic-minyak.svg";
    return "";
  }

  return (
    <main className="needs-page">
      <div className="needs-inner">
        <h1 className="needs-title">{t("title")}</h1>
        <p className="needs-subtitle">{t("subtitle")}</p>

        <div className="category-strip" role="group" aria-label={t("filter")}>
          {CATEGORY_CHIPS.map((chip) => (
            <button
              key={chip.value}
              type="button"
              className={`category-chip${category === chip.value ? " active" : ""}`}
              aria-pressed={category === chip.value}
              onClick={() => setCategory(chip.value)}
            >
              {chip.icon ? <span className="category-chip-icon" style={{ backgroundImage: `url(${chip.icon})` }} /> : null}
              {chip.value === "all" ? t("chipAll")
                : chip.value === "STAPLE_FOOD" ? t("chipStaple")
                : chip.value === "COOKED_MEAL" ? t("chipMeal")
                : t("chipBaby")}
            </button>
          ))}
        </div>

        <div className="filter-row">
          <label className="filter-select">
            <span className="filter-icon filter-icon-pin" />
            <select
              aria-label={t("allMethods")}
              value={method}
              onChange={(event) => setMethod(event.target.value as Method | "all")}
            >
              <option value="all">{t("allMethods")}</option>
              <option value="PICKUP_POINT">{handoverT("PICKUP_POINT")}</option>
              <option value="DOOR_DELIVERY">{handoverT("DOOR_DELIVERY")}</option>
            </select>
            <svg aria-hidden="true" className="filter-chevron" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6" /></svg>
          </label>

          <label className="filter-select">
            <span className="filter-icon filter-icon-tag" />
            <select
              aria-label={t("allUrgency")}
              value={urgency}
              onChange={(event) => setUrgency(event.target.value as Urgency | "all")}
            >
              <option value="all">{t("allUrgency")}</option>
              <option value="URGENT">{urgencyT("URGENT")}</option>
              <option value="IMPORTANT">{urgencyT("IMPORTANT")}</option>
              <option value="NORMAL">{urgencyT("NORMAL")}</option>
            </select>
            <svg aria-hidden="true" className="filter-chevron" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6" /></svg>
          </label>
        </div>

        <div className="result-bar">
          <span>{t("count", { count: visible.length })}</span>
          <label className="sort-control">
            {t("sortLabel")}{" "}
            <select value={sort} onChange={(event) => setSort(event.target.value as SortMode)} aria-label={t("sortLabel")}>
              <option value="newest">{t("sortNewest")}</option>
              <option value="urgency">{t("sortUrgency")}</option>
            </select>
          </label>
        </div>

        {feed.error ? (
          <p role="alert" className="needs-error">{t("failed")}</p>
        ) : null}

        {feed.isLoading ? (
          <div aria-hidden="true">
            {[0, 1, 2].map((i) => (
              <div key={i} className="needs-skeleton" />
            ))}
          </div>
        ) : null}

        {visible.length === 0 && (feed.data?.cards.length ?? 0) > 0 ? (
          <div className="request-empty">Tidak ada permintaan yang cocok dengan saringan ini.</div>
        ) : null}

        {feed.data?.cards.length === 0 ? (
          <div className="needs-empty">
            <p>{t("empty")}</p>
            <ActionLink href="/butuh/baru" className="mt-4">{a("submitRequest")}</ActionLink>
          </div>
        ) : null}

        <ul className="request-list">
          {visible.map((card) => {
            const icon = CATEGORY_ICONS[card.category as Category] ?? CATEGORY_ICONS.STAPLE_FOOD;
            return (
              <li key={card.id} className="request-card">
                <Link href={`/permintaan/${card.id}`} className="request-body">
                  <div className="request-top">
                    <div className="request-thumb">
                      <Image src={icon.src} alt="" width={64} height={64} />
                    </div>
                    <div className="request-info">
                      <h2 className="request-title">{categoryLabel(card.category)}</h2>
                      <p className="request-facts">
                        <span className="request-fact">
                          <span className="request-fact-icon" style={{ backgroundImage: "url('/brand/ic-users.svg')" }} aria-hidden="true" />
                          {t("people", { count: card.householdSize })}
                        </span>
                        {" "}
                        <span className="request-fact-divider" aria-hidden="true" />
                        {" "}
                        <span className="request-fact">
                          <span className="request-fact-icon" style={{ backgroundImage: "url('/brand/ic-calendar.svg')" }} aria-hidden="true" />
                          {t("days", { count: card.days })}
                        </span>
                      </p>
                      <div className="request-badges">
                        <span className={`request-badge ${URGENCY_TONE[card.urgency] ?? "normal"}`}>
                          <span
                            className="request-badge-icon"
                            style={{ backgroundImage: `url(${URGENCY_ICON[card.urgency] ?? "/brand/q-normal.svg"})` }}
                            aria-hidden="true"
                          />
                          {URGENCY_LABEL[card.urgency] ?? t("normalLabel")}
                        </span>
                        <span className="request-badge">
                          <span
                            className={`request-badge-icon ${card.handoverMode === "DOOR_DELIVERY" ? "door" : "pin"}`}
                          />
                          {handoverT(card.handoverMode)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {card.fitTags.length > 0 ? (
                    <div className="request-tags">
                      {card.fitTags.map((tag) => (
                        <span key={tag} className="request-tag">
                          {fitTagIcon(tag) ? (
                            <span
                              className="request-tag-icon"
                              style={{ backgroundImage: `url(${fitTagIcon(tag)})` }}
                              aria-hidden="true"
                            />
                          ) : null}
                          {fitTagLabel(tag)}
                        </span>
                      ))}
                    </div>
                  ) : null}
                </Link>


                {card.state === "VERIFIED" ? (
                  <ActionButton
                    url={`/api/needs/${card.id}/claim`}
                    label={a("claim")}
                    tone="quiet"
                    icon="/brand/ic-handshake.svg"
                    onDone={() => feed.mutate()}
                  />
                ) : (
                  <p className="request-state">{labels.stateText(card.state)}</p>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </main>
  );
}
