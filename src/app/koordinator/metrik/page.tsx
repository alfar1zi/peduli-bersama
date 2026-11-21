"use client";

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
  const me = useSWR<MeResponse>("/api/me", fetcher);
  const communityId = me.data?.communities.find((item) => item.status === "ACTIVE")?.id;
  const metrics = useSWR<Metrics>(
    communityId ? `/api/metrics?communityId=${communityId}` : null,
    fetcher,
  );
  const data = metrics.data;

  return (
    <main className="mx-auto max-w-2xl px-6 py-12">
      <h1 className="text-2xl font-semibold">Ringkasan komunitas</h1>
      {data?.synthetic ? (
        <p className="mt-2 rounded bg-amber-50 p-2 text-sm text-amber-900">DATA DEMO</p>
      ) : null}
      {data ? (
        <dl className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-lg border border-neutral-200 p-4">
            <dt className="text-sm text-neutral-600">Terbuka di bawah 12 jam</dt>
            <dd className="text-2xl font-semibold">{data.openByAge.under12h}</dd>
          </div>
          <div className="rounded-lg border border-neutral-200 p-4">
            <dt className="text-sm text-neutral-600">Terbuka lebih dari 24 jam</dt>
            <dd className="text-2xl font-semibold">{data.openByAge.over24h}</dd>
          </div>
          <div className="rounded-lg border border-neutral-200 p-4">
            <dt className="text-sm text-neutral-600">Median ke penyerahan</dt>
            <dd className="text-2xl font-semibold">
              {data.medianHoursToHandover === null ? "belum ada" : `${data.medianHoursToHandover.toFixed(1)} jam`}
            </dd>
          </div>
          <div className="rounded-lg border border-neutral-200 p-4">
            <dt className="text-sm text-neutral-600">Klaim ganda dicegah</dt>
            <dd className="text-2xl font-semibold">{data.duplicateClaimsBlocked}</dd>
          </div>
          <div className="rounded-lg border border-neutral-200 p-4">
            <dt className="text-sm text-neutral-600">Selesai oleh lebih dari satu helper</dt>
            <dd className="text-2xl font-semibold">{data.fulfilledByMoreThanOneHelper}</dd>
          </div>
        </dl>
      ) : null}
    </main>
  );
}
