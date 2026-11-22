"use client";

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

  return (
    <main className="mx-auto max-w-2xl px-6 py-12">
      <h1 className="text-2xl font-semibold">{t("title")}</h1>
      <ul className="mt-8 flex flex-col gap-4">
        {tips.data?.items.map((tip) => (
          <li key={tip.id} className="rounded-lg border border-neutral-200 bg-white p-5">
            <p className="text-sm">{tip.body}</p>
            {tip.locationHint ? <p className="mt-2 text-xs text-neutral-600">{tip.locationHint}</p> : null}
            <p className="mt-2 text-xs text-neutral-500">{tip.status}</p>
          </li>
        ))}
      </ul>
    </main>
  );
}
