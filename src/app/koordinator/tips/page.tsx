"use client";

import { FlowBack } from "@/components/flow-back";
import { useTranslations } from "next-intl";
import useSWR from "swr";
import { fetcher, type MeResponse } from "@/lib/client/fetcher";

interface Tip {
  id: string;
  body: string;
  locationHint: string | null;
  status: string;
  createdAt: string;
}

export default function CoordinatorTipsPage() {
  const t = useTranslations("pages.coordinatorTips");
  const me = useSWR<MeResponse>("/api/me", fetcher);
  const communityId = me.data?.communities.find((item) => item.status === "ACTIVE")?.id;
  const tips = useSWR<{ items: Tip[] }>(communityId ? `/api/coordinator/tips?communityId=${communityId}` : null, fetcher);
  const items = tips.data?.items ?? [];

  return (
    <main className="tips-page">
      <header className="flow-header"><div className="flow-header-row"><FlowBack fallback="/dashboard" /><div><h1>{t("title")}</h1><p>{t("subtitle")}</p></div></div></header>
      <div className="flow-body">
        {tips.data && items.length === 0 ? <div className="flow-empty">{t("empty")}</div> : null}
        <ul className="flow-list">
          {items.map((tip) => (
            <li key={tip.id} className="flow-card">
              <div className="flow-card-top">
                <span className="flow-doc-icon" aria-hidden="true" />
                <p className="flow-body-text">{tip.body}</p>
                <span className={`flow-status${tip.status === "NEW" ? " active" : ""}`}>
                  {tip.status === "NEW" ? t("new") : t("reviewed")}
                </span>
              </div>
              {tip.locationHint ? (
                <p className="flow-footnote"><i className="flow-icon clock" aria-hidden="true" />{t("location")}: {tip.locationHint}</p>
              ) : null}
              <time className="flow-time">{new Date(tip.createdAt).toLocaleString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</time>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
