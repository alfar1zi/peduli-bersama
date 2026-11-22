"use client";

import { useTranslations } from "next-intl";
import useSWR from "swr";
import { fetcher, type MeResponse } from "@/lib/client/fetcher";

interface Metrics {
  openByAge: { under12h: number; over12h: number; over24h: number };
  medianHoursToHandover: number | null;
  completedPerWeek: { oldestToNewest: number[] };
  duplicateClaimsBlocked: number;
  fulfilledByMoreThanOneHelper: number;
  synthetic: boolean;
}

export default function MetricsPage() {
  const t = useTranslations("pages.metrics");
  const me = useSWR<MeResponse>("/api/me", fetcher);
  const communityId = me.data?.communities.find((item) => item.status === "ACTIVE")?.id;
  const metrics = useSWR<Metrics>(communityId ? `/api/metrics?communityId=${communityId}` : null, fetcher);
  const data = metrics.data;

  return (
    <main className="mx-auto max-w-2xl px-6 py-12">
      <h1 className="text-2xl font-semibold">{t("title")}</h1>
      {data?.synthetic ? <p className="mt-2 rounded bg-amber-50 p-2 text-sm text-amber-900">{t("demo")}</p> : null}
      {data ? (
        <dl className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-lg border border-neutral-200 p-4">
            <dt className="text-sm text-neutral-600">{t("under12h")}</dt>
            <dd className="text-2xl font-semibold">{data.openByAge.under12h}</dd>
          </div>
          <div className="rounded-lg border border-neutral-200 p-4">
            <dt className="text-sm text-neutral-600">{t("over24h")}</dt>
            <dd className="text-2xl font-semibold">{data.openByAge.over24h}</dd>
          </div>
          <div className="rounded-lg border border-neutral-200 p-4">
            <dt className="text-sm text-neutral-600">{t("median")}</dt>
            <dd className="text-2xl font-semibold">
              {data.medianHoursToHandover === null ? t("noData") : t("hours", { hours: data.medianHoursToHandover.toFixed(1) })}
            </dd>
          </div>
          <div className="rounded-lg border border-neutral-200 p-4">
            <dt className="text-sm text-neutral-600">{t("blocked")}</dt>
            <dd className="text-2xl font-semibold">{data.duplicateClaimsBlocked}</dd>
          </div>
          <div className="rounded-lg border border-neutral-200 p-4">
            <dt className="text-sm text-neutral-600">{t("multiHelper")}</dt>
            <dd className="text-2xl font-semibold">{data.fulfilledByMoreThanOneHelper}</dd>
          </div>
        </dl>
      ) : null}
    </main>
  );
}
