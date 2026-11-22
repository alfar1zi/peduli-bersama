"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import useSWR from "swr";
import { ActionButton } from "@/components/action-button";
import { Notice, PrimaryButton, TextField } from "@/components/ui";
import { fetcher, type MemberNeedCard } from "@/lib/client/fetcher";

interface Detail {
  id: string;
  state: string;
  category: string;
  householdSize: number;
  days: number;
  fitTags: string[];
  urgency: string;
  handoverMode: string;
  privateNote: string | null;
  neederLabel: string | null;
  question: string | null;
  answer: string | null;
  closeOutcome: string | null;
}

interface DetailPayload {
  detail: Detail;
  canAnswer: boolean;
  canCancel: boolean;
  canClose: boolean;
  canConfirm: boolean;
  helperClaimId: string | null;
}

type Payload = DetailPayload | { card: MemberNeedCard };

export default function RequestDetailPage() {
  const params = useParams<{ id: string }>();
  const data = useSWR<Payload>(`/api/requests/${params.id}`, fetcher);
  const [answer, setAnswer] = useState("");
  const [error, setError] = useState("");

  async function submitAnswer(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const response = await fetch(`/api/requests/${params.id}/answer-info`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ answer }),
    });
    if (!response.ok) {
      setError("Jawaban gagal dikirim.");
      return;
    }
    setAnswer("");
    await data.mutate();
  }

  if (data.error) return <main className="mx-auto max-w-2xl px-6 py-12"><p role="alert">Gagal memuat.</p></main>;
  if (!data.data) return <main className="mx-auto max-w-2xl px-6 py-12"><p>Memuat...</p></main>;

  if (!("detail" in data.data)) {
    const card = data.data.card;
    return (
      <main className="mx-auto max-w-2xl px-6 py-12">
        <h1 className="text-2xl font-semibold">Kebutuhan komunitas</h1>
        <p className="mt-4 font-semibold">{card.category.replaceAll("_", " ")}</p>
        <p className="mt-2 text-sm text-neutral-600">
          {card.householdSize} orang, {card.days} hari, {card.ageLabel}
        </p>
        <p className="mt-2 text-sm text-neutral-600">{card.handoverLabel}</p>
        <p className="mt-2 text-xs text-neutral-500">{card.fitTags.join(", ")}</p>
      </main>
    );
  }

  const { detail, canAnswer, canCancel, canClose, canConfirm, helperClaimId } = data.data;

  return (
    <main className="mx-auto max-w-2xl px-6 py-12">
      <h1 className="text-2xl font-semibold">Detail permintaan</h1>
      <p className="mt-2 text-sm text-neutral-600">Status: {detail.state}</p>
      <dl className="mt-6 grid grid-cols-2 gap-4 text-sm">
        <dt className="font-medium">Jenis</dt>
        <dd>{detail.category.replaceAll("_", " ")}</dd>
        <dt className="font-medium">Jumlah orang</dt>
        <dd>{detail.householdSize}</dd>
        <dt className="font-medium">Jumlah hari</dt>
        <dd>{detail.days}</dd>
        <dt className="font-medium">Penerimaan</dt>
        <dd>{detail.handoverMode.replaceAll("_", " ")}</dd>
        <dt className="font-medium">Kebutuhan khusus</dt>
        <dd>{detail.fitTags.join(", ") || "Tidak ada"}</dd>
        <dt className="font-medium">Penerima</dt>
        <dd>{detail.neederLabel ?? "Diri sendiri"}</dd>
        <dt className="font-medium">Catatan pribadi</dt>
        <dd>{detail.privateNote ?? "Tidak ada"}</dd>
        {detail.question ? <><dt className="font-medium">Pertanyaan koordinator</dt><dd>{detail.question}</dd></> : null}
        {detail.answer ? <><dt className="font-medium">Jawaban</dt><dd>{detail.answer}</dd></> : null}
        {detail.closeOutcome ? <><dt className="font-medium">Hasil</dt><dd>{detail.closeOutcome}</dd></> : null}
      </dl>

      {canAnswer ? (
        <form onSubmit={submitAnswer} className="mt-8 flex flex-col gap-3">
          <TextField
            id="answer"
            label="Jawaban untuk koordinator"
            value={answer}
            onChange={(event) => setAnswer(event.target.value)}
            maxLength={500}
            required
          />
          {error ? <Notice>{error}</Notice> : null}
          <PrimaryButton type="submit">Kirim jawaban</PrimaryButton>
        </form>
      ) : null}

      <div className="mt-8 flex flex-wrap gap-3">
        {canCancel ? (
          <ActionButton
            url={`/api/requests/${detail.id}/cancel`}
            label="Batalkan permintaan"
            onDone={() => void data.mutate()}
          />
        ) : null}
        {helperClaimId ? (
          <>
            <ActionButton
              url={`/api/claims/${helperClaimId}/dropped-off`}
              label="Sudah dititipkan"
              onDone={() => void data.mutate()}
            />
            <ActionButton
              url={`/api/claims/${helperClaimId}/release`}
              label="Lepaskan bantuan"
              onDone={() => void data.mutate()}
            />
          </>
        ) : null}
        {canConfirm ? (
          <ActionButton
            url={`/api/requests/${detail.id}/confirm`}
            label="Sudah diterima"
            onDone={() => void data.mutate()}
          />
        ) : null}
        {canClose ? (
          <ActionButton
            url={`/api/requests/${detail.id}/close`}
            label="Tutup permintaan"
            onDone={() => void data.mutate()}
          />
        ) : null}
      </div>
      <Link href="/" className="mt-8 inline-block text-sm text-teal-800 underline">Kembali</Link>
    </main>
  );
}
