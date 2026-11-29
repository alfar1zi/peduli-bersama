"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";
import { useState } from "react";
import useSWR from "swr";
import { Action } from "@/components/action";
import { Notice } from "@/components/ui";
import { FlowBack } from "@/components/flow-back";
import { fetcher, type MeResponse } from "@/lib/client/fetcher";

interface Offer {
  id: string;
  summary: string;
  quantityText: string;
  availableUntil: string;
  status: string;
}
interface Need {
  id: string;
  state: string;
  category: string;
  householdSize: number;
  days: number;
  urgency: string;
  fitTags: string[];
  ageBucket: string;
  ageValue: number;
}

const THUMBS: Record<string, string> = {
  STAPLE_FOOD: "/brand/cat-sembako.png",
  COOKED_MEAL: "/brand/cat-masakan.png",
  BABY_OR_SPECIAL_FOOD: "/brand/cat-bayi.png",
};

// Older local seeds left test wording on an offer. Map those records to their
// ordinary food names; no resident identity is invented here.
const OFFER_LABEL: Record<string, string> = {
  "Paket sembako uji foto": "Paket sembako",
  "Paket sembako (simulasi)": "Paket sembako",
};

const KNOWN_FIT: Record<string, true> = {
  SOFT_FOOD: true, NO_SPICY: true, EASY_TO_OPEN: true,
  BABY_FORMULA: true, LACTOSE_FREE: true, OTHER: true,
};

// The offer DTO carries free text, not a category or fit tags. Derive a hint
// only when the description actually says it; an unknown offer stays unknown.
const CATEGORY_HINTS: Array<[RegExp, string]> = [
  [/sembako|beras|minyak|gula|tepung|bahan pokok/i, "STAPLE_FOOD"],
  [/bayi|susu formula|makanan bayi/i, "BABY_OR_SPECIAL_FOOD"],
  [/masakan|makanan matang|nasi|lauk|porsi/i, "COOKED_MEAL"],
];
const FIT_HINTS: Record<string, RegExp> = {
  SOFT_FOOD: /lunak|soft/i,
  NO_SPICY: /tidak pedas|tanpa pedas|non.?pedas|not spicy/i,
  EASY_TO_OPEN: /mudah dibuka|easy.?to.?open/i,
  BABY_FORMULA: /susu formula|formula/i,
  LACTOSE_FREE: /bebas laktosa|lactose.?free/i,
};
const URGENCY_RANK: Record<string, number> = { URGENT: 2, IMPORTANT: 1, NORMAL: 0 };
const PAGE_SIZE = 10;

function offerCategory(summary: string): string {
  return CATEGORY_HINTS.find(([pattern]) => pattern.test(summary))?.[1] ?? "";
}

function fitOverlap(summary: string, fitTags: string[]): number {
  const text = summary.toLowerCase();
  let count = 0;
  for (const tag of fitTags) {
    const pattern = FIT_HINTS[tag];
    if (pattern?.test(summary) || (KNOWN_FIT[tag] && text.includes(tag.toLowerCase()))) {
      count += 1;
    }
  }
  return count;
}

// The public DTO exposes coarse age, so oldest-first uses that granularity.
function ageScore(need: Need): number {
  if (need.ageBucket === "DAYS") return 1440 + need.ageValue * 1440;
  if (need.ageBucket === "HOURS") return 60 + need.ageValue * 60;
  return 0;
}

function sortNeeds(needs: Need[], offer: Offer | null): Need[] {
  const category = offer ? offerCategory(offer.summary) : "";
  const summary = offer?.summary ?? "";
  return [...needs].sort((a, b) => {
    const keys = (need: Need) => [
      category && need.category === category ? 1 : 0,
      offer ? fitOverlap(summary, need.fitTags) : 0,
      URGENCY_RANK[need.urgency] ?? 0,
      ageScore(need),
    ];
    const left = keys(a);
    const right = keys(b);
    for (let index = 0; index < left.length; index += 1) {
      if (left[index] !== right[index]) return right[index] - left[index];
    }
    return 0;
  });
}

function formatUntil(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

export default function MatchPage() {
  const t = useTranslations("pages.match");
  const q = useTranslations("pages.queue");
  const categories = useTranslations("categories");
  const fitLabels = useTranslations("fitTags");
  const me = useSWR<MeResponse>("/api/me", fetcher);
  const communityId = me.data?.communities.find((item) => item.status === "ACTIVE")?.id;
  const offers = useSWR<{ items: Offer[] }>(communityId ? `/api/offers?communityId=${communityId}` : null, fetcher);
  const needs = useSWR<{ cards: Need[] }>(communityId ? `/api/needs?communityId=${communityId}` : null, fetcher);
  const [selectedOffer, setSelectedOffer] = useState("");
  const [selectedNeed, setSelectedNeed] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  const openOffers = (offers.data?.items ?? []).filter((item) => item.status === "OPEN");
  const selected = openOffers.find((item) => item.id === selectedOffer) ?? null;
  const detected = selected ? offerCategory(selected.summary) : "";
  const verifiedNeeds = (needs.data?.cards ?? []).filter((item) => item.state === "VERIFIED");
  const categoryCounts = new Map<string, number>();
  for (const need of verifiedNeeds) categoryCounts.set(need.category, (categoryCounts.get(need.category) ?? 0) + 1);
  const filtered = categoryFilter ? verifiedNeeds.filter((need) => need.category === categoryFilter) : verifiedNeeds;
  const ranked = sortNeeds(filtered, selected);
  const shown = ranked.slice(0, visibleCount);

  function chooseOffer(id: string) {
    setSelectedOffer(id);
    setVisibleCount(PAGE_SIZE);
  }

  function chooseCategory(value: string) {
    setCategoryFilter(value);
    setVisibleCount(PAGE_SIZE);
    const current = verifiedNeeds.find((need) => need.id === selectedNeed);
    if (current && value && current.category !== value) setSelectedNeed("");
  }

  function reason(need: Need): { kind: string; text: string } {
    const fit = selected ? fitOverlap(selected.summary, need.fitTags) : 0;
    const sameCategory = Boolean(detected && detected === need.category);
    if (sameCategory) return { kind: "category", text: t("categoryMatch") };
    if (fit > 0) return { kind: "fit", text: t("fitMatch", { count: fit }) };
    if (need.urgency === "URGENT") return { kind: "urgent", text: q("urgencyMendesak") };
    if (need.urgency === "IMPORTANT") return { kind: "urgent", text: q("urgencyPenting") };
    return { kind: "", text: "" };
  }

  async function match() {
    setError("");
    if (!selectedOffer || !selectedNeed) return;
    const response = await fetch(`/api/coordinator/offers/${selectedOffer}/match`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ requestId: selectedNeed }),
    });
    if (!response.ok) { setError(t("failed")); return; }
    setDone(true);
    setSelectedOffer("");
    setSelectedNeed("");
    setVisibleCount(PAGE_SIZE);
    await Promise.all([offers.mutate(), needs.mutate()]);
  }

  const loadFailed = Boolean(offers.error || needs.error);
  const loading = !offers.data || !needs.data;

  return (
    <main className="match-page">
      <header className="flow-header">
        <div className="flow-header-row">
          <FlowBack fallback="/dashboard" />
          <div><h1>{t("title")}</h1><p>{t("subtitle")}</p></div>
        </div>
      </header>
      <div className="flow-body">
        {done ? <p role="status" className="tips-done">{t("done")}</p> : null}
        <section className="flow-card">
          <h2 className="match-section-title">{t("offer")}</h2>
          {offers.error ? <p className="flow-empty-inline">{t("failedLoad")} <button type="button" className="match-retry" onClick={() => void offers.mutate()}>{t("retry")}</button></p> : null}
          {!offers.error && !offers.data ? <p className="flow-empty-inline">{t("loading")}</p> : null}
          {offers.data && openOffers.length === 0 ? <p className="flow-empty-inline">{t("noOffers")}</p> : null}
          {openOffers.length > 0 ? (
            <div className="match-options">
              {openOffers.map((offer) => (
                <button key={offer.id} type="button" className={`match-option${selectedOffer === offer.id ? " selected" : ""}`} aria-pressed={selectedOffer === offer.id} onClick={() => chooseOffer(offer.id)}>
                  <Image src={THUMBS[offerCategory(offer.summary)] ?? THUMBS.STAPLE_FOOD} alt="" width={34} height={34} />
                  <span className="match-option-text"><strong>{OFFER_LABEL[offer.summary] ?? offer.summary}</strong><small>{offer.quantityText}</small></span>
                </button>
              ))}
            </div>
          ) : null}
          {selected ? (
            <div className="match-context">
              <p className="match-context-line"><strong>{OFFER_LABEL[selected.summary] ?? selected.summary}</strong>{selected.quantityText}{t("until", { date: formatUntil(selected.availableUntil) })}</p>
              {detected ? <p className="match-context-hint">{t("detectedCategory", { category: categories(detected) })}</p> : null}
            </div>
          ) : <p className="match-context-hint">{t("noOfferSelected")}</p>}
        </section>
        <section className="flow-card">
          <h2 className="match-section-title">{t("need")}</h2>
          {needs.error ? <p className="flow-empty-inline">{t("failedLoad")} <button type="button" className="match-retry" onClick={() => void needs.mutate()}>{t("retry")}</button></p> : null}
          {!needs.error && !needs.data ? <p className="flow-empty-inline">{t("loading")}</p> : null}
          {needs.data && verifiedNeeds.length === 0 ? <p className="flow-empty-inline">{t("noNeeds")}</p> : null}
          {verifiedNeeds.length > 0 ? (
            <>
              <div className="match-filters" role="group" aria-label={t("filter")}>
                <button type="button" className={`match-chip${!categoryFilter ? " active" : ""}`} aria-pressed={!categoryFilter} onClick={() => chooseCategory("")}>{t("all")} <span>{verifiedNeeds.length}</span></button>
                {[...categoryCounts].map(([category, count]) => (
                  <button key={category} type="button" className={`match-chip${categoryFilter === category ? " active" : ""}`} aria-pressed={categoryFilter === category} onClick={() => chooseCategory(category)}>{categories(category)} <span>{count}</span></button>
                ))}
              </div>
              <p className="match-count">{t("showing", { shown: shown.length, count: ranked.length })}</p>
              <div className="match-options">
                {shown.map((need) => {
                  const tag = reason(need);
                  const tags = need.fitTags.filter((item) => KNOWN_FIT[item]).map((item) => fitLabels(item)).join(", ");
                  return (
                    <button key={need.id} type="button" className={`match-option match-need${selectedNeed === need.id ? " selected" : ""}`} aria-pressed={selectedNeed === need.id} onClick={() => setSelectedNeed(need.id)}>
                      <Image src={THUMBS[need.category] ?? THUMBS.STAPLE_FOOD} alt="" width={34} height={34} />
                      <span className="match-option-text">
                        <strong>{categories(need.category)}</strong>
                        <small>{q("peopleDays", { people: need.householdSize, days: need.days })}</small>
                        {tags ? <small className="match-tags">{tags}</small> : null}
                      </span>
                      {tag.text ? <span className={`match-reason ${tag.kind}`}>{tag.text}</span> : null}
                    </button>
                  );
                })}
              </div>
              {visibleCount < ranked.length ? <button type="button" className="match-more" onClick={() => setVisibleCount((value) => value + PAGE_SIZE)}>{t("more")}</button> : null}
              {ranked.length === 0 ? <p className="flow-empty-inline">{t("noCategoryNeeds")}</p> : null}
            </>
          ) : null}
        </section>
        {error ? <Notice>{error}</Notice> : null}
        {loadFailed ? <Notice>{t("failedLoad")}</Notice> : null}
        <Action tone="primary" size="lg" className="match-submit" disabled={!selectedOffer || !selectedNeed || loading || loadFailed} onClick={() => void match()}>
          {t("match")}
        </Action>
      </div>
    </main>
  );
}
