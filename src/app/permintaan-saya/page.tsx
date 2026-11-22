"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import useSWR from "swr";
import { useNeedCardLabels } from "@/lib/client/labels";
import { fetcher } from "@/lib/client/fetcher";

interface OwnRequest {
  id: string;
  state: string;
  category: string;
  submittedAt: string;
  neederLabel: string;
}

export default function MyRequestsPage() {
  const labels = useNeedCardLabels();
  const t = useTranslations("pages.myRequests");
  const c = useTranslations("common");
  const items = useSWR<{ items: OwnRequest[] }>("/api/needs/mine", fetcher);

  return (
    <main className="mx-auto max-w-2xl px-6 py-12">
      <h1 className="text-2xl font-semibold">{t("title")}</h1>
      {items.error ? <p role="alert" className="mt-6 text-sm text-red-700">{c("failedLoad")}</p> : null}
      {items.data?.items.length === 0 ? <p className="mt-6 text-sm text-neutral-600">{t("empty")}</p> : null}
      <ul className="mt-8 flex flex-col gap-3">
        {items.data?.items.map((item) => (
          <li key={item.id} className="rounded-lg border border-neutral-200 bg-white p-5">
            <p className="font-semibold">{labels.categoryText(item.category)}</p>
            <p className="mt-1 text-sm text-neutral-600">{t("statusLine", { label: item.neederLabel, state: item.state })}</p>
            <Link href={`/permintaan/${item.id}`} className="mt-2 inline-block text-sm font-semibold text-teal-800 underline">{c("detail")}</Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
