"use client";

import Image from "next/image";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import useSWR from "swr";
import { useNeedCardLabels } from "@/lib/client/labels";
import { fetcher } from "@/lib/client/fetcher";

interface MyClaim {
  claimId: string;
  requestId: string;
  category: string;
  householdSize: number;
  days: number;
  expiresAt: string;
  claimStatus: string;
  state: string;
}

const THUMBS: Record<string, string> = {
  STAPLE_FOOD: "/brand/cat-sembako.png",
  COOKED_MEAL: "/brand/cat-masakan.png",
  BABY_OR_SPECIAL_FOOD: "/brand/cat-bayi.png",
};

/** Help already claimed: one row per promise, with only the next action. */
export default function MyHelpPage() {
  const labels = useNeedCardLabels();
  const t = useTranslations("pages.helpMine");
  const a = useTranslations("actions");
  const c = useTranslations("common");
  const claims = useSWR<{ items: MyClaim[] }>("/api/claims/mine", fetcher);
  const [tab, setTab] = useState<"active" | "done">("active");
  const all = useMemo(() => claims.data?.items ?? [], [claims.data]);
  const items = useMemo(() => all.filter((item) => tab === "active" ? item.claimStatus === "ACTIVE" : item.claimStatus === "COMPLETED"), [all, tab]);

  async function act(id: string, action: "dropped-off" | "release") {
    await fetch(`/api/claims/${id}/${action}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{}",
    });
    await claims.mutate();
  }

  return (
    <main className="help-page">
      <header className="help-header">
        <h1>{t("title")}</h1>
        <p>{t("subtitle")}</p>
      </header>

      <nav className="help-tabs" role="tablist" aria-label={t("title")}>
        <button type="button" role="tab" aria-selected={tab === "active"} className={tab === "active" ? "active" : ""} onClick={() => setTab("active")}>
          {t("active")} ({all.filter((item) => item.claimStatus === "ACTIVE").length})
        </button>
        <button type="button" role="tab" aria-selected={tab === "done"} className={tab === "done" ? "active" : ""} onClick={() => setTab("done")}>
          {t("completed")} ({all.filter((item) => item.claimStatus === "COMPLETED").length})
        </button>
      </nav>

      <div className="help-body">
        {claims.error ? <p role="alert" className="help-error">{t("failed")}</p> : null}

        {claims.data && items.length === 0 ? (
          <div className="help-empty">
            <p>{c("empty")}</p>
            <p>{t("emptyHint")}</p>
            <Link href="/butuh" className="help-cta">{t("browse")}</Link>
          </div>
        ) : null}

        <ul className="help-list">
          {items.map((item) => {
            const active = item.claimStatus === "ACTIVE";
            return (
              <li key={item.claimId} className="help-card">
                <Link href={`/permintaan/${item.requestId}`} className="help-card-link">
                  <span className="help-thumb">
                    <Image src={THUMBS[item.category] ?? THUMBS.STAPLE_FOOD} alt="" width={60} height={60} />
                  </span>
                  <span className="help-info">
                    <span className="help-title-row">
                      <span className="help-title">{labels.categoryText(item.category)}</span>
                    </span>
                    <span className="help-time">{labels.stateText(item.state)}</span>
                    <span className="help-meta">
                      <span className="help-meta-item"><i className="help-icon users" aria-hidden="true" />{t("people", { count: item.householdSize })}</span>
                      <span className="help-meta-item"><i className="help-icon calendar" aria-hidden="true" />{t("days", { count: item.days })}</span>
                    </span>
                    <span className="help-time">{t("expires", { date: labels.dateText(item.expiresAt) })}</span>
                  </span>
                </Link>

                {active ? (
                  <div className="help-actions">
                    <button type="button" className="help-action primary" onClick={() => void act(item.claimId, "dropped-off")}>
                      {a("droppedOff")}
                    </button>
                    <button type="button" className="help-action quiet" onClick={() => void act(item.claimId, "release")}>
                      {a("release")}
                    </button>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      </div>
    </main>
  );
}
