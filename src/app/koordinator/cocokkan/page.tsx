"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";
import { useState } from "react";
import useSWR from "swr";
import { Notice } from "@/components/ui";
import { fetcher, type MeResponse } from "@/lib/client/fetcher";

interface Offer {
  id: string;
  summary: string;
  quantityText: string;
  status: string;
}
interface Need {
  id: string;
  state: string;
  category: string;
  householdSize: number;
  days: number;
  urgency: string;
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

export default function MatchPage() {
  const t = useTranslations("pages.match");
  const labels = useNeedCardLabelsSafe();
  const q = useTranslations("pages.queue");
  const me = useSWR<MeResponse>("/api/me", fetcher);
  const communityId = me.data?.communities.find((item) => item.status === "ACTIVE")?.id;
  const offers = useSWR<{ items: Offer[] }>(communityId ? `/api/offers?communityId=${communityId}` : null, fetcher);
  const needs = useSWR<{ cards: Need[] }>(communityId ? `/api/needs?communityId=${communityId}` : null, fetcher);
  const [selectedOffer, setSelectedOffer] = useState("");
  const [selectedNeed, setSelectedNeed] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  const openOffers = (offers.data?.items ?? []).filter((item) => item.status === "OPEN");
  const verifiedNeeds = (needs.data?.cards ?? []).filter((item) => item.state === "VERIFIED");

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
    await Promise.all([offers.mutate(), needs.mutate()]);
  }

  return (
    <main className="match-page">
      <header className="flow-header"><h1>{t("title")}</h1><p>{t("subtitle")}</p></header>
      <div className="flow-body">
        {done ? <p role="status" className="tips-done">{t("done")}</p> : null}
        <section className="flow-card">
          <h2 className="match-section-title">{t("offer")}</h2>
          {openOffers.length === 0 ? <p className="flow-empty-inline">{t("noOffers")}</p> : (
            <div className="match-options">
              {openOffers.map((offer) => (
                <button key={offer.id} type="button" className={`match-option${selectedOffer === offer.id ? " selected" : ""}`} onClick={() => setSelectedOffer(offer.id)}>
                  <Image src={THUMBS.STAPLE_FOOD} alt="" width={34} height={34} />
                  <span><strong>{OFFER_LABEL[offer.summary] ?? offer.summary}</strong><small>{offer.quantityText}</small></span>
                </button>
              ))}
            </div>
          )}
        </section>
        <section className="flow-card">
          <h2 className="match-section-title">{t("need")}</h2>
          {verifiedNeeds.length === 0 ? <p className="flow-empty-inline">{t("noNeeds")}</p> : (
            <div className="match-options">
              {verifiedNeeds.map((need) => (
                <button key={need.id} type="button" className={`match-option${selectedNeed === need.id ? " selected" : ""}`} onClick={() => setSelectedNeed(need.id)}>
                  <Image src={THUMBS[need.category] ?? THUMBS.STAPLE_FOOD} alt="" width={34} height={34} />
                  <span><strong>{labels(need.category)}</strong><small>{q("peopleDays", { people: need.householdSize, days: need.days })}</small></span>
                </button>
              ))}
            </div>
          )}
        </section>
        {error ? <Notice>{error}</Notice> : null}
        <button type="button" className="flow-action primary match-submit" disabled={!selectedOffer || !selectedNeed} onClick={() => void match()}>
          {t("match")}
        </button>
      </div>
    </main>
  );
}

function useNeedCardLabelsSafe() {
  const fallback: Record<string, string> = { STAPLE_FOOD: "Sembako", COOKED_MEAL: "Makanan matang", BABY_OR_SPECIAL_FOOD: "Bayi / khusus" };
  return (category: string) => fallback[category] ?? category;
}
