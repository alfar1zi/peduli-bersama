"use client";

import Image from "next/image";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import useSWR from "swr";
import { FlowBack } from "@/components/flow-back";
import { fetcher } from "@/lib/client/fetcher";
import { useNeedCardLabels } from "@/lib/client/labels";

type Filter = "all" | "request" | "help";

interface RequestItem {
  id: string;
  state: string;
  category: string;
  householdSize: number;
  days: number;
  submittedAt: string;
}
interface HelpItem {
  claimId: string;
  requestId: string;
  category: string;
  claimStatus: string;
  createdAt: string;
}
interface Entry {
  id: string;
  kind: "request" | "help";
  category: string;
  date: string;
  state: string;
  label: string;
  href: string;
}

const THUMBS: Record<string, string> = {
  STAPLE_FOOD: "/brand/cat-sembako.png",
  COOKED_MEAL: "/brand/cat-masakan.png",
  BABY_OR_SPECIAL_FOOD: "/brand/cat-bayi.png",
};

function monthKey(iso: string): string {
  return iso.slice(0, 7);
}

export default function ActivityPage() {
  const locale = useLocale();
  const t = useTranslations("nav");
  const a = useTranslations("pages.activity");
  const labels = useNeedCardLabels();
  const [filter, setFilter] = useState<Filter>("all");
  const requests = useSWR<{ items: RequestItem[] }>("/api/needs/mine", fetcher);
  const claims = useSWR<{ items: HelpItem[] }>("/api/claims/mine", fetcher);

  const entries = useMemo<Entry[]>(() => {
    const fromRequests: Entry[] = (requests.data?.items ?? []).map((item) => ({
      id: `r-${item.id}`,
      kind: "request",
      category: item.category,
      date: item.submittedAt,
      state: item.state,
      label: labels.categoryText(item.category),
      href: `/permintaan/${item.id}`,
    }));
    const fromClaims: Entry[] = (claims.data?.items ?? []).map((item) => ({
      id: `c-${item.claimId}`,
      kind: "help",
      category: item.category,
      date: item.createdAt,
      state: item.claimStatus,
      label: labels.categoryText(item.category),
      href: `/permintaan/${item.requestId}`,
    }));
    return [...fromRequests, ...fromClaims]
      .filter((entry) => filter === "all" || entry.kind === filter)
      .sort((left, right) => right.date.localeCompare(left.date));
  }, [requests.data, claims.data, filter, labels]);

  const groups = useMemo(() => {
    const map = new Map<string, Entry[]>();
    for (const entry of entries) {
      const key = monthKey(entry.date);
      const group = map.get(key) ?? [];
      group.push(entry);
      map.set(key, group);
    }
    return [...map.entries()];
  }, [entries]);

  const loading = requests.isLoading || claims.isLoading;

  return (
    <main className="activity-page">
      <header className="flow-header">
        <div className="flow-header-row">
          <FlowBack fallback="/dashboard" />
          <div><h1>{t("activity")}</h1><p>{t("activityHint")}</p></div>
        </div>
      </header>

      <div className="activity-filters" role="group" aria-label={a("filterLabel")}>
        {(["all", "request", "help"] as const).map((value) => (
          <button key={value} type="button" aria-pressed={filter === value}
            className={filter === value ? "active" : ""} onClick={() => setFilter(value)}>
            {a(value)}
          </button>
        ))}
      </div>

      <div className="activity-body">
        {loading ? <p className="flow-empty">{a("loading")}</p> : null}
        {!loading && groups.length === 0 ? <p className="flow-empty">{a("empty")}</p> : null}
        {groups.map(([key, items]) => {
          const [year, month] = key.split("-");
          const title = new Date(Number(year), Number(month) - 1, 1).toLocaleDateString(locale, { month: "long", year: "numeric" });
          return (
            <section key={key} className="activity-month">
              <h2>{title}</h2>
              <ul className="activity-list">
                {items.map((entry) => (
                  <li key={entry.id}>
                    <Link href={entry.href} className="activity-item">
                      <span className="activity-thumb">
                        <Image src={THUMBS[entry.category] ?? THUMBS.STAPLE_FOOD} alt="" width={40} height={40} />
                      </span>
                      <span className="activity-info">
                        <strong>{entry.kind === "request" ? a("request") : a("help")}</strong>
                        <span>{entry.label}</span>
                      </span>
                      <span className="activity-date">{new Date(entry.date).toLocaleDateString(locale, { day: "numeric", month: "short" })}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </main>
  );
}
