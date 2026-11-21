"use client";

import useSWR from "swr";
import { useState } from "react";
import { Notice, PrimaryButton } from "@/components/ui";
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
  submittedAt: string;
  needer: { privateLabel: string; consentStatus: string; consentMethod: string | null };
}

export default function QueuePage() {
  const me = useSWR<MeResponse>("/api/me", fetcher);
  const communityId = me.data?.communities.find((item) => item.status === "ACTIVE")?.id;
  const queue = useSWR<{ items: QueueItem[] }>(
    communityId ? `/api/coordinator/requests?communityId=${communityId}` : null,
    fetcher,
  );
  const [error, setError] = useState("");

  async function decide(id: string, action: "verify" | "decline") {
    setError("");
    const response = await fetch(`/api/coordinator/requests/${id}/${action}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ reason: "Tidak memenuhi kriteria" }),
    });
    if (!response.ok) {
      setError("Tindakan gagal.");
      return;
    }
    await queue.mutate();
  }

  return (
    <main className="mx-auto max-w-3xl px-6 py-12">
      <h1 className="text-2xl font-semibold">Antrean koordinator</h1>
      {error ? <div className="mt-4"><Notice>{error}</Notice></div> : null}
      {queue.error ? <p role="alert" className="mt-4 text-sm text-red-700">Gagal memuat antrean.</p> : null}
      <ul className="mt-8 flex flex-col gap-4">
        {queue.data?.items.map((item) => (
          <li key={item.id} className="rounded-lg border border-neutral-200 bg-white p-5">
            <p className="font-semibold">{item.needer.privateLabel}</p>
            <p className="mt-1 text-sm text-neutral-600">
              {item.category.replaceAll("_", " ")}, {item.householdSize} orang, {item.days} hari
            </p>
            {item.privateNote ? (
              <p className="mt-2 text-sm text-neutral-600">Catatan: {item.privateNote}</p>
            ) : null}
            <p className="mt-2 text-xs text-neutral-500">Status: {item.state}</p>
            {item.state === "SUBMITTED" ? (
              <div className="mt-4 flex gap-3">
                <PrimaryButton type="button" onClick={() => decide(item.id, "verify")}>
                  Verifikasi
                </PrimaryButton>
                <button
                  type="button"
                  onClick={() => decide(item.id, "decline")}
                  className="rounded-md border border-neutral-300 px-4 py-3 text-sm font-semibold"
                >
                  Tolak
                </button>
              </div>
            ) : null}
          </li>
        ))}
      </ul>
    </main>
  );
}
