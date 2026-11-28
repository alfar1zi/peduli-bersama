"use client";

import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import useSWR from "swr";
import { fetcher, type MeResponse } from "@/lib/client/fetcher";

interface Metrics {
  period: number;
  kpi: {
    requests: number;
    requestsPrevious: number;
    offers: number;
    offersPrevious: number;
    helped: number;
    helpedPrevious: number;
  };
  distribution: { STAPLE_FOOD: number; COOKED_MEAL: number; BABY_OR_SPECIAL_FOOD: number };
  impact: { helped: number; activeOffers: number };
  activity: { type: string; at: string }[];
  completedPerWeek: { oldestToNewest: number[] };
  summary: { waiting: number; active: number; offers: number; delivered: number };
  synthetic: boolean;
}

const PERIODS = [7, 30, 90] as const;

const PERIOD_LABEL: Record<number, string> = {
  7: "7 hari terakhir",
  30: "30 hari terakhir",
  90: "90 hari terakhir",
};

const CATEGORY_LABEL: Record<string, string> = {
  STAPLE_FOOD: "Sembako",
  COOKED_MEAL: "Makanan matang",
  BABY_OR_SPECIAL_FOOD: "Bayi / khusus",
};

const ACT_LABEL: Record<string, string> = {
  REQUEST_CREATED: "Permintaan baru",
  REQUEST_VERIFIED: "Permintaan disetujui",
  REQUEST_CLOSED: "Permintaan selesai",
  REQUEST_DECLINED: "Permintaan ditolak",
  REQUEST_CANCELLED: "Permintaan dibatalkan",
  REQUEST_EXPIRED: "Permintaan kedaluwarsa",
  REQUEST_DELIVERED: "Bantuan diterima",
  CLAIM_CREATED: "Bantuan diklaim",
  CLAIM_RELEASED: "Bantuan dilepas",
  CLAIM_DROPPED_OFF: "Barang dititipkan",
  CLAIM_EXPIRED: "Bantuan kedaluwarsa",
  CLAIM_BLOCKED_DUPLICATE: "Klaim ganda dicegah",
  TIP_RECEIVED: "Laporan warga masuk",
  ASK_INFO: "Pertanyaan diajukan",
  ANSWER_INFO: "Pertanyaan dijawab",
};

function growth(current: number, previous: number) {
  // A percentage on a tiny base reads as a claim, not a fact.
  if (previous < 5) return null;
  const value = Math.round(((current - previous) / previous) * 100);
  return value > 0 ? value : null;
}

function agoLabel(at: string, t: (key: string, values: Record<string, number>) => string) {
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(at).getTime()) / 60_000));
  if (minutes < 60) return t("minutesAgo", { count: minutes });
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return t("hoursAgo", { count: hours });
  return t("daysAgo", { count: Math.floor(hours / 24) });
}

/**
 * Community metrics.
 *
 * Every number comes from the API. Growth is shown only when a previous period
 * actually exists, so no decorative percentage is ever invented.
 */
export default function MetricsPage() {
  const t = useTranslations("pages.metrics");
  const me = useSWR<MeResponse>("/api/me", fetcher);
  const communityId = me.data?.communities.find((item) => item.status === "ACTIVE")?.id;
  const [period, setPeriod] = useState<number>(30);
  const metrics = useSWR<Metrics>(
    communityId ? `/api/metrics?communityId=${communityId}&period=${period}` : null,
    fetcher,
  );
  const data = metrics.data;

  const dist = useMemo(() => {
    if (!data) return null;
    const values = data.distribution;
    const total = values.STAPLE_FOOD + values.COOKED_MEAL + values.BABY_OR_SPECIAL_FOOD;
    if (total === 0) return null;
    return {
      total,
      items: [
        { key: "STAPLE_FOOD", value: values.STAPLE_FOOD, color: "#1c8a3e" },
        { key: "COOKED_MEAL", value: values.COOKED_MEAL, color: "#f59e0b" },
        { key: "BABY_OR_SPECIAL_FOOD", value: values.BABY_OR_SPECIAL_FOOD, color: "#3b9df8" },
      ].filter((item) => item.value > 0),
    };
  }, [data]);

  const weeks = data?.completedPerWeek?.oldestToNewest ?? [];
  const maxWeek = Math.max(1, ...weeks);

  return (
    <main className="metrics-page">
      <header className="metrics-hero">
        <span className="metrics-hero-icon" aria-hidden="true" />
        <div>
          <h1>{t("pageTitle")}</h1>
          {data?.synthetic ? <p className="metrics-demo-note">{t("demoNote")}</p> : null}
          <p>{t("pageSubtitle")}</p>
        </div>
      </header>

      <div className="metrics-sheet">
        <section className="metrics-period">
          <span className="metrics-period-icon" aria-hidden="true" />
          <span className="metrics-period-copy">
            <span>{t("period")}</span>
            <strong>{PERIOD_LABEL[period]}</strong>
          </span>
          <select
            className="metrics-period-select"
            aria-label={t("period")}
            value={period}
            onChange={(event) => setPeriod(Number(event.target.value))}
          >
            {PERIODS.map((value) => (
              <option key={value} value={value}>{PERIOD_LABEL[value]}</option>
            ))}
          </select>
          <span className="metrics-period-chevron" aria-hidden="true" />
        </section>

        {data ? (
          <>
            <section className="metrics-kpis" aria-label={t("pageTitle")}>
              {(
                [
                  { key: "requests", current: data.kpi.requests, previous: data.kpi.requestsPrevious, icon: "users", tone: "mint" },
                  { key: "offers", current: data.kpi.offers, previous: data.kpi.offersPrevious, icon: "box", tone: "amber" },
                  { key: "helped", current: data.kpi.helped, previous: data.kpi.helpedPrevious, icon: "handshake", tone: "blue" },
                ] as const
              ).map((kpi) => {
                const diff = growth(kpi.current, kpi.previous);
                return (
                  <article key={kpi.key} className={`metrics-kpi ${kpi.tone}`}>
                    <span className={`metrics-kpi-icon ${kpi.icon}`} aria-hidden="true" />
                    <strong>{kpi.current}</strong>
                    <span className="metrics-kpi-label">{t(kpi.key)}</span>
                    {diff !== null ? <span className="metrics-kpi-growth">+{diff}%</span> : null}
                  </article>
                );
              })}
            </section>

            <section className="metrics-card">
              <div className="metrics-card-head">
                <span className="metrics-card-icon trend" aria-hidden="true" />
                <div>
                  <h2>{t("trend")}</h2>
                  <p>{t("trendSub")}</p>
                </div>
              </div>
              <div className="metrics-bars" aria-hidden="true">
                {weeks.map((value, index) => (
                  <div key={index} className="metrics-bar-col">
                    <span className="metrics-bar-value">{value}</span>
                    <span className="metrics-bar" style={{ height: `${Math.max(4, (value / maxWeek) * 72)}px` }} />
                    <span className="metrics-bar-label">{index === 0 ? t("weekAgo3") : index === 3 ? t("weekNow") : `M${index + 1}`}</span>
                  </div>
                ))}
              </div>
            </section>

            <section className="metrics-split">
              <article className="metrics-card">
                <h2 className="metrics-card-title">{t("distribution")}</h2>
                {dist ? (
                  <div className="metrics-dist">
                    <div className="metrics-dist-bar" aria-hidden="true">
                      {dist.items.map((item) => (
                        <span key={item.key} style={{ width: `${(item.value / dist.total) * 100}%`, background: item.color }} />
                      ))}
                    </div>
                    <ul>
                      {dist.items.map((item) => (
                        <li key={item.key}>
                          <i style={{ background: item.color }} aria-hidden="true" />
                          {CATEGORY_LABEL[item.key]}
                          <strong>{Math.round((item.value / dist.total) * 100)}%</strong>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : (
                  <p className="metrics-muted">{t("noActivity")}</p>
                )}
              </article>

              
            </section>

            <section className="metrics-card">
              <div className="metrics-card-head">
                <span className="metrics-card-icon clock" aria-hidden="true" />
                <h2>{t("activity")}</h2>
              </div>
              {data.activity.length === 0 ? (
                <p className="metrics-muted">{t("noActivity")}</p>
              ) : (
                <ul className="metrics-activity">
                  {data.activity.map((item, index) => (
                    <li key={`${item.type}-${index}`}>
                      <span className={`metrics-activity-badge ${item.type === "REQUEST_VERIFIED" || item.type === "REQUEST_CLOSED" ? "green" : item.type === "CLAIM_CREATED" ? "blue" : "amber"}`} aria-hidden="true">
                        <span className={`metrics-activity-glyph ${item.type === "REQUEST_VERIFIED" || item.type === "REQUEST_CLOSED" ? "check" : item.type === "CLAIM_CREATED" ? "handshake" : "box"}`} />
                      </span>
                      <span className="metrics-activity-copy">
                        <strong className="metrics-activity-status">{ACT_LABEL[item.type] ?? t("noActivity")}</strong>
                      </span>
                      <time>{agoLabel(item.at, t as never)}</time>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        ) : (
          <p className="metrics-muted">...</p>
        )}
      </div>
    </main>
  );
}
