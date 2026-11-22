"use client";

import { useTranslations } from "next-intl";
import useSWR from "swr";
import { ActionButton } from "@/components/action-button";
import { useNeedCardLabels } from "@/lib/client/labels";
import { fetcher } from "@/lib/client/fetcher";

interface MyClaim {
  claimId: string;
  requestId: string;
  category: string;
  expiresAt: string;
  claimStatus: string;
  state: string;
}

export default function MyHelpPage() {
  const labels = useNeedCardLabels();
  const t = useTranslations("pages.helpMine");
  const c = useTranslations("common");
  const a = useTranslations("actions");
  const claims = useSWR<{ items: MyClaim[] }>("/api/claims/mine", fetcher);

  return (
    <main className="mx-auto max-w-2xl px-6 py-12">
      <h1 className="text-2xl font-semibold">{t("title")}</h1>
      {claims.error ? <p role="alert" className="mt-6 text-sm text-red-700">{t("failed")}</p> : null}
      <ul className="mt-8 flex flex-col gap-4">
        {claims.data?.items.map((item) => (
          <li key={item.claimId} className="rounded-lg border border-neutral-200 bg-white p-5">
            <p className="font-semibold">{labels.categoryText(item.category)}</p>
            <p className="mt-1 text-sm text-neutral-600">{c("status")}: {item.state}</p>
            {item.claimStatus === "ACTIVE" ? (
              <div className="mt-4 flex flex-col gap-3 sm:flex-row">
                <ActionButton url={`/api/claims/${item.claimId}/release`} label={a("release")} onDone={() => claims.mutate()} />
                <ActionButton url={`/api/claims/${item.claimId}/dropped-off`} label={a("droppedOff")} onDone={() => claims.mutate()} />
              </div>
            ) : null}
          </li>
        ))}
      </ul>
    </main>
  );
}
