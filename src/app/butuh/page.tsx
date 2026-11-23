"use client";

import { HeartIcon } from "@heroicons/react/24/outline";
import { useTranslations } from "next-intl";
import Link from "next/link";
import useSWR from "swr";
import { ActionButton } from "@/components/action-button";
import { useNeedCardLabels } from "@/lib/client/labels";
import { fetcher, type MeResponse, type MemberNeedCard } from "@/lib/client/fetcher";

export default function NeedsPage() {
  const t = useTranslations("pages.needs");
  const c = useTranslations("common");
  const labels = useNeedCardLabels();
  const a = useTranslations("actions");
  const me = useSWR<MeResponse>("/api/me", fetcher);
  const communityId = me.data?.communities.find((item) => item.status === "ACTIVE")?.id;
  const feed = useSWR<{ cards: MemberNeedCard[] }>(
    communityId ? `/api/needs?communityId=${communityId}` : null,
    fetcher,
  );

  return (
    <main className="mx-auto max-w-2xl px-6 py-12">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">{t("title")}</h1>
        <Link href="/butuh/baru" className="inline-flex min-h-11 shrink-0 items-center text-sm font-semibold text-teal-800 underline">{a("submitRequest")}</Link>
      </div>
      {feed.error ? <p role="alert" className="mt-8 text-sm text-red-700">{t("failed")}</p> : null}
      {feed.isLoading ? <p className="mt-8 text-sm text-neutral-600">{c("loading")}</p> : null}
      {feed.data?.cards.length === 0 ? <p className="mt-8 text-sm text-neutral-600">{t("empty")}</p> : null}
      <ul className="mt-8 flex flex-col gap-4">
        {feed.data?.cards.map((card) => (
          <li key={card.id} className="rounded-lg border border-neutral-200 bg-white p-5">
            <div className="flex items-start gap-3">
              <HeartIcon aria-hidden="true" className="mt-0.5 size-6 shrink-0 text-teal-800" />
              <div>
                <p className="font-semibold">{labels.categoryText(card.category)}</p>
                <p className="mt-1 text-sm text-neutral-600">
                  {t("peopleDays", { people: card.householdSize, days: card.days, age: labels.ageText(card) })}
                </p>
                <p className="mt-1 text-sm text-neutral-600">{labels.handoverText(card.handoverMode)}</p>
                {card.urgency === "URGENT" ? <p className="mt-2 text-sm font-semibold text-red-700">{t("urgent")}</p> : null}
                <p className="mt-2 text-xs text-neutral-500">{card.fitTags.join(", ")}</p>
                {card.state === "VERIFIED" ? (
                  <div className="mt-4 max-w-xs">
                    <ActionButton url={`/api/needs/${card.id}/claim`} label={a("claim")} onDone={() => feed.mutate()} />
                  </div>
                ) : null}
                <Link href={`/permintaan/${card.id}`} className="mt-3 inline-block text-sm font-semibold text-teal-800 underline">{c("detail")}</Link>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </main>
  );
}
