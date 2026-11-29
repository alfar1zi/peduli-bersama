"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import useSWR from "swr";

import { ActionLink } from "@/components/action";
import { useNeedCardLabels } from "@/lib/client/labels";
import { fetcher, type MeResponse, type MemberNeedCard } from "@/lib/client/fetcher";

type Category = "STAPLE_FOOD" | "COOKED_MEAL" | "BABY_OR_SPECIAL_FOOD";
type Method = "PICKUP_POINT" | "DOOR_DELIVERY";
type Urgency = "URGENT" | "IMPORTANT" | "NORMAL";
type SortMode = "newest" | "urgency";
const PAGE_SIZE = 12;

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
  const [page, setPage] = useState(1);
  const [sheetOpen, setSheetOpen] = useState(false);
  const sheetCloseRef = useRef<HTMLButtonElement>(null);
  const filterButtonRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const nextFocusIndex = useRef<number | null>(null);

  const activeFilters = (method !== "all" ? 1 : 0) + (urgency !== "all" ? 1 : 0);

  useEffect(() => {
    if (!sheetOpen) return;
    sheetCloseRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSheetOpen(false);
        filterButtonRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sheetOpen]);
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

  // Filters and sort above still see every card; only the render is capped.
  const shown = visible.slice(0, page * PAGE_SIZE);
  const hasMore = shown.length < visible.length;

  function resetPage() {
    nextFocusIndex.current = null;
    setPage(1);
  }

  function loadMore() {
    if (!hasMore) return;
    nextFocusIndex.current = shown.length;
    setPage((current) => current + 1);
  }

  // Keep the keyboard and screen-reader user with the newly revealed cards.
  useEffect(() => {
    if (nextFocusIndex.current === null) return;
    const index = nextFocusIndex.current;
    nextFocusIndex.current = null;
    listRef.current?.children[index]?.querySelector<HTMLElement>("a")?.focus();
  }, [page]);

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
              onClick={() => { setCategory(chip.value); resetPage(); }}
            >
              {chip.icon ? <span className="category-chip-icon" style={{ backgroundImage: `url(${chip.icon})` }} /> : null}
              {chip.value === "all" ? t("chipAll")
                : chip.value === "STAPLE_FOOD" ? t("chipStaple")
                : chip.value === "COOKED_MEAL" ? t("chipMeal")
                : t("chipBaby")}
            </button>
          ))}
        </div>

        <div className="filter-bar">
          <button
            type="button"
            ref={filterButtonRef}
            className={`filter-trigger${activeFilters > 0 ? " active" : ""}`}
            aria-haspopup="dialog"
            aria-expanded={sheetOpen}
            onClick={() => setSheetOpen(true)}
          >
            <svg className="filter-trigger-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 5h16l-6 7v6l-4 2v-8L4 5Z" />
            </svg>
            {t("filter")}
            {activeFilters > 0 ? <span className="filter-count">{activeFilters}</span> : null}
          </button>
          <span className="result-count">{t("count", { count: visible.length })}</span>
        </div>

        {sheetOpen ? (
          <div className="filter-sheet-backdrop" onClick={() => setSheetOpen(false)}>
            <div
              className="filter-sheet"
              role="dialog"
              aria-modal="true"
              aria-labelledby="filter-sheet-title"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="filter-sheet-head">
                <div>
                  <h2 id="filter-sheet-title">{t("filterTitle")}</h2>
                  <p>{t("filterSubtitle")}</p>
                </div>
                <button
                  type="button"
                  ref={sheetCloseRef}
                  className="offer-modal-close"
                  aria-label={t("filterClose")}
                  onClick={() => {
                    setSheetOpen(false);
                    filterButtonRef.current?.focus();
                  }}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>

              <fieldset className="filter-group">
                <legend>{t("allMethods")}</legend>
                {([
                  ["all", t("allMethods")],
                  ["PICKUP_POINT", handoverT("PICKUP_POINT")],
                  ["DOOR_DELIVERY", handoverT("DOOR_DELIVERY")],
                ] as const).map(([value, label]) => (
                  <label key={value} className={`filter-option${method === value ? " active" : ""}`}>
                    <input type="radio" name="filter-method" value={value} checked={method === value} onChange={() => { setMethod(value as Method | "all"); resetPage(); }} />
                    <span className="filter-option-dot" aria-hidden="true" />
                    {label}
                  </label>
                ))}
              </fieldset>

              <fieldset className="filter-group">
                <legend>{t("allUrgency")}</legend>
                {([
                  ["all", t("allUrgency")],
                  ["URGENT", urgencyT("URGENT")],
                  ["IMPORTANT", urgencyT("IMPORTANT")],
                  ["NORMAL", urgencyT("NORMAL")],
                ] as const).map(([value, label]) => (
                  <label key={value} className={`filter-option${urgency === value ? " active" : ""}`}>
                    <input type="radio" name="filter-urgency" value={value} checked={urgency === value} onChange={() => { setUrgency(value as Urgency | "all"); resetPage(); }} />
                    <span className="filter-option-dot" aria-hidden="true" />
                    {label}
                  </label>
                ))}
              </fieldset>

              <fieldset className="filter-group">
                <legend>{t("sortLabel")}</legend>
                {([
                  ["newest", t("sortNewest")],
                  ["urgency", t("sortUrgency")],
                ] as const).map(([value, label]) => (
                  <label key={value} className={`filter-option${sort === value ? " active" : ""}`}>
                    <input type="radio" name="filter-sort" value={value} checked={sort === value} onChange={() => { setSort(value as SortMode); resetPage(); }} />
                    <span className="filter-option-dot" aria-hidden="true" />
                    {label}
                  </label>
                ))}
              </fieldset>

              <div className="filter-sheet-actions">
                <button
                  type="button"
                  className="filter-reset"
                  onClick={() => {
                    setMethod("all");
                    setUrgency("all");
                    setSort("newest");
                    resetPage();
                  }}
                >
                  {t("filterReset")}
                </button>
                <button
                  type="button"
                  className="filter-apply"
                  onClick={() => {
                    setSheetOpen(false);
                    filterButtonRef.current?.focus();
                  }}
                >
                  {t("filterApply", { count: visible.length })}
                </button>
              </div>
            </div>
          </div>
        ) : null}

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

        <ul className="request-list" ref={listRef}>
          {shown.map((card) => {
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
                  <Link href={`/permintaan/${card.id}`} className="request-detail-cta">
                    <span className="request-detail-cta-icon" aria-hidden="true" />
                    {a("viewDetail")}
                  </Link>
                ) : (
                  <p className="request-state">{labels.stateText(card.state)}</p>
                )}

              </li>
            );
          })}
        </ul>

        <p className="load-more-status" role="status">
          {t("showing", { shown: shown.length, total: visible.length })}
        </p>
        {hasMore ? (
          <button type="button" className="load-more" onClick={loadMore}>
            {t("loadMore")}
          </button>
        ) : null}
      </div>
    </main>
  );
}
