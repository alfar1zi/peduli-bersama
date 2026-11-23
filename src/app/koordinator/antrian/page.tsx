"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import useSWR from "swr";
import { useState } from "react";
import { ActionButton } from "@/components/action-button";
import { Notice, PrimaryButton } from "@/components/ui";
import { useNeedCardLabels } from "@/lib/client/labels";
import { fetcher, type MeResponse } from "@/lib/client/fetcher";

interface QueueItem {
  id: string;
  state: string;
  urgency: string;
  category: string;
  householdSize: number;
  days: number;
  fitTags: string[];
  privateNote: string | null;
  question: string | null;
  submittedAt: string;
  needer: { privateLabel: string; consentStatus: string; consentMethod: string | null };
}

export default function QueuePage() {
  const labels = useNeedCardLabels();
  const t = useTranslations("pages.queue");
  const c = useTranslations("common");
  const a = useTranslations("actions");
  const l = useTranslations("labels");
  const me = useSWR<MeResponse>("/api/me", fetcher);
  const communityId = me.data?.communities.find((item) => item.status === "ACTIVE")?.id;
  const queue = useSWR<{ items: QueueItem[] }>(
    communityId ? `/api/coordinator/requests?communityId=${communityId}` : null,
    fetcher,
  );
  const [error, setError] = useState("");
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  async function decide(id: string, action: "verify" | "decline") {
    setError("");
    const response = await fetch(`/api/coordinator/requests/${id}/${action}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ reason: t("declineReason") }),
    });
    if (!response.ok) {
      setError(t("failedAction"));
      return;
    }
    await queue.mutate();
  }

  async function askInfo(id: string) {
    setError("");
    const response = await fetch(`/api/coordinator/requests/${id}/ask-info`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ question: drafts[id] ?? "" }),
    });
    if (!response.ok) {
      setError(t("failedQuestion"));
      return;
    }
    setDrafts((current) => ({ ...current, [id]: "" }));
    await queue.mutate();
  }

  return (
    <main className="mx-auto max-w-3xl px-6 py-12">
      <h1 className="text-2xl font-semibold">{t("title")}</h1>
      {error ? <div className="mt-4"><Notice>{error}</Notice></div> : null}
      {queue.error ? <p role="alert" className="mt-4 text-sm text-red-700">{t("failed")}</p> : null}
      <ul className="mt-8 flex flex-col gap-4">
        {queue.data?.items.map((item) => (
          <li key={item.id} className="rounded-lg border border-neutral-200 bg-white p-5">
            <p className="font-semibold">{item.needer.privateLabel}</p>
            <p className="mt-1 text-sm text-neutral-600">
              {labels.categoryText(item.category)}, {t("peopleDays", { people: item.householdSize, days: item.days })}
            </p>
            {item.privateNote ? (
              <p className="mt-2 text-sm text-neutral-600">{t("note", { note: item.privateNote })}</p>
            ) : null}
            <p className="mt-2 text-xs text-neutral-500">{c("status")}: {item.state}</p>
            {item.question ? (
              <p className="mt-2 text-sm text-amber-800">{t("question", { question: item.question })}</p>
            ) : null}
            <Link href={`/permintaan/${item.id}`} className="mt-2 inline-block text-sm font-semibold text-teal-800 underline">
              {c("detail")}
            </Link>
            {item.state === "SUBMITTED" ? (
              <div className="mt-4 flex flex-col gap-3">
                <div className="flex gap-3">
                  <PrimaryButton type="button" onClick={() => void decide(item.id, "verify")}>
                    {a("verifyShort")}
                  </PrimaryButton>
                  <button
                    type="button"
                    onClick={() => void decide(item.id, "decline")}
                    className="rounded-md border border-neutral-300 px-4 py-3 text-sm font-semibold"
                  >
                    {a("decline")}
                  </button>
                </div>
                <div className="flex max-w-md gap-2">
                  <label className="sr-only" htmlFor={`question-${item.id}`}>
                    {l("askQuestion")}
                  </label>
                  <input
                    id={`question-${item.id}`}
                    value={drafts[item.id] ?? ""}
                    onChange={(event) => setDrafts((current) => ({ ...current, [item.id]: event.target.value }))}
                    placeholder={l("askPlaceholder")}
                    className="min-h-11 min-w-0 flex-1 rounded-md border border-neutral-300 px-3 py-2 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => void askInfo(item.id)}
                    className="min-h-11 rounded-md border border-neutral-300 px-3 py-2 text-sm font-semibold"
                  >
                    {a("ask")}
                  </button>
                </div>
              </div>
            ) : null}
            {["SUBMITTED", "VERIFIED", "CLAIMED"].includes(item.state) ? (
              <div className="mt-3 max-w-xs">
                <ActionButton
                  url={`/api/requests/${item.id}/cancel`}
                  label={a("cancelShort")}
                  onDone={() => void queue.mutate()}
                />
              </div>
            ) : null}
          </li>
        ))}
      </ul>
    </main>
  );
}
