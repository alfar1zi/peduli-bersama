"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import useSWR from "swr";
import { ActionButton } from "@/components/action-button";
import { Notice, PrimaryButton, TextField } from "@/components/ui";
import { useNeedCardLabels } from "@/lib/client/labels";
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
  const t = useTranslations("pages.detail");
  const c = useTranslations("common");
  const labels = useNeedCardLabels();
  const a = useTranslations("actions");
  const l = useTranslations("labels");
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
      setError(t("answerFailed"));
      return;
    }
    setAnswer("");
    await data.mutate();
  }

  if (data.error) return <main className="mx-auto max-w-2xl px-6 py-12"><p role="alert">{t("failed")}</p></main>;
  if (!data.data) return <main className="mx-auto max-w-2xl px-6 py-12"><p>{c("loading")}</p></main>;

  if (!("detail" in data.data)) {
    const card = data.data.card;
    return (
      <main className="mx-auto max-w-2xl px-6 py-12">
        <h1 className="text-2xl font-semibold">{t("communityTitle")}</h1>
        <p className="mt-4 font-semibold">{labels.categoryText(card.category)}</p>
        <p className="mt-2 text-sm text-neutral-600">
          {t("peopleDays", { people: card.householdSize, days: card.days, age: labels.ageText(card) })}
        </p>
        <p className="mt-2 text-sm text-neutral-600">{labels.handoverText(card.handoverMode)}</p>
        <p className="mt-2 text-xs text-neutral-500">{card.fitTags.join(", ")}</p>
      </main>
    );
  }

  const { detail, canAnswer, canCancel, canClose, canConfirm, helperClaimId } = data.data;

  return (
    <main className="mx-auto max-w-2xl px-6 py-12">
      <h1 className="text-2xl font-semibold">{t("title")}</h1>
      <p className="mt-2 text-sm text-neutral-600">{c("status")}: {detail.state}</p>
      <dl className="mt-6 grid grid-cols-2 gap-4 text-sm">
        <dt className="font-medium">{t("type")}</dt>
        <dd>{detail.category.replaceAll("_", " ")}</dd>
        <dt className="font-medium">{l("householdSize")}</dt>
        <dd>{detail.householdSize}</dd>
        <dt className="font-medium">{l("days")}</dt>
        <dd>{detail.days}</dd>
        <dt className="font-medium">{t("handover")}</dt>
        <dd>{detail.handoverMode.replaceAll("_", " ")}</dd>
        <dt className="font-medium">{t("fitTags")}</dt>
        <dd>{detail.fitTags.join(", ") || c("none")}</dd>
        <dt className="font-medium">{t("recipient")}</dt>
        <dd>{detail.neederLabel ?? t("self")}</dd>
        <dt className="font-medium">{t("privateNote")}</dt>
        <dd>{detail.privateNote ?? c("none")}</dd>
        {detail.question ? <><dt className="font-medium">{l("question")}</dt><dd>{detail.question}</dd></> : null}
        {detail.answer ? <><dt className="font-medium">{l("answer")}</dt><dd>{detail.answer}</dd></> : null}
        {detail.closeOutcome ? <><dt className="font-medium">{l("result")}</dt><dd>{detail.closeOutcome}</dd></> : null}
      </dl>

      {canAnswer ? (
        <form onSubmit={submitAnswer} className="mt-8 flex flex-col gap-3">
          <TextField
            id="answer"
            label={l("answer")}
            value={answer}
            onChange={(event) => setAnswer(event.target.value)}
            maxLength={500}
            required
          />
          {error ? <Notice>{error}</Notice> : null}
          <PrimaryButton type="submit">{a("sendAnswer")}</PrimaryButton>
        </form>
      ) : null}

      <div className="mt-8 flex flex-wrap gap-3">
        {canCancel ? (
          <ActionButton
            url={`/api/requests/${detail.id}/cancel`}
            label={a("cancel")}
            onDone={() => void data.mutate()}
          />
        ) : null}
        {helperClaimId ? (
          <>
            <ActionButton
              url={`/api/claims/${helperClaimId}/dropped-off`}
              label={a("droppedOff")}
              onDone={() => void data.mutate()}
            />
            <ActionButton
              url={`/api/claims/${helperClaimId}/release`}
              label={a("release")}
              onDone={() => void data.mutate()}
            />
          </>
        ) : null}
        {canConfirm ? (
          <ActionButton
            url={`/api/requests/${detail.id}/confirm`}
            label={a("confirmReceived")}
            onDone={() => void data.mutate()}
          />
        ) : null}
        {canClose ? (
          <ActionButton
            url={`/api/requests/${detail.id}/close`}
            label={a("close")}
            onDone={() => void data.mutate()}
          />
        ) : null}
      </div>
      <Link href="/" className="mt-8 inline-block text-sm text-teal-800 underline">{c("back")}</Link>
    </main>
  );
}
