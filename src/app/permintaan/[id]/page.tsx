"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useRef, useState } from "react";
import useSWR, { mutate as globalMutate } from "swr";
import { Action } from "@/components/action";
import { ActionButton } from "@/components/action-button";
import { Notice, TextField } from "@/components/ui";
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
  applicantName: string | null;
  applicantPhone: string | null;
  question: string | null;
  answer: string | null;
  closeOutcome: string | null;
  submittedAt: string;
}

interface DetailPayload {
  detail: Detail;
  saved: boolean;
  canVerify: boolean;
  canAskInfo: boolean;
  canAnswer: boolean;
  canCancel: boolean;
  canClose: boolean;
  canConfirm: boolean;
  helperClaimId: string | null;
}

type Payload = DetailPayload | { card: MemberNeedCard; saved?: boolean };

const CATEGORY_ICONS: Record<string, string> = {
  STAPLE_FOOD: "/brand/cat-sembako.png",
  COOKED_MEAL: "/brand/cat-masakan.png",
  BABY_OR_SPECIAL_FOOD: "/brand/cat-bayi.png",

};

const GLYPHS = {
  back: <path d="M15 18l-6-6 6-6" />,
  users: <><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87" /></>,
  calendar: <><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></>,
  pin: <><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="3" /></>,
  siren: <><path d="M7 18h10M5 18a7 7 0 0 1 14 0M12 4v2" /></>,
  tag: <><path d="M20.6 13.4 12 22l-9-9V3h10l7.6 7.6a2 2 0 0 1 0 2.8Z" /><circle cx="7.5" cy="7.5" r="1.5" /></>,
  check: <path d="m5 12 4 4L19 6" />,
};

function Glyph({ name, className }: { name: keyof typeof GLYPHS; className?: string }) {
  return (
    <svg className={className ?? "detail-glyph"} width="18" height="18" viewBox="0 0 24 24"
      fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {GLYPHS[name]}
    </svg>
  );
}
/**
 * One request, in detail.
 *
 * The page is a sheet-shaped surface with a real URL: it opens from a card,
 * carries a drag-to-dismiss header, and keeps the requester/coordinator actions
 * below the public summary. The gesture only navigates back, never mutates data.
 */
export default function RequestDetailPage() {
  const t = useTranslations("pages.detail");
  const c = useTranslations("common");
  const labels = useNeedCardLabels();
  const a = useTranslations("actions");
  const l = useTranslations("labels");
  const fit = useTranslations("fitTags");
  const catT = useTranslations("categories");
  const handoverT = useTranslations("handover");
  const urgencyT = useTranslations("urgency");
  const CATEGORY_DESC: Record<string, string> = {
    STAPLE_FOOD: t("categoryDesc.STAPLE_FOOD"),
    COOKED_MEAL: t("categoryDesc.COOKED_MEAL"),
    BABY_OR_SPECIAL_FOOD: t("categoryDesc.BABY_OR_SPECIAL_FOOD"),
  };
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const data = useSWR<Payload>(`/api/requests/${params.id}`, fetcher);
  const [answer, setAnswer] = useState("");
  const [error, setError] = useState("");
  const [saveError, setSaveError] = useState("");
  const [askOpen, setAskOpen] = useState(false);
  const [busySave, setBusySave] = useState(false);
  const [busyDecision, setBusyDecision] = useState(false);
  const [confirmReject, setConfirmReject] = useState(false);
  const [busyAsk, setBusyAsk] = useState(false);
  const [dragY, setDragY] = useState(0);
  const [dragging, setDragging] = useState(false);
  const dragStart = useRef({ y: 0, at: 0 });
  async function revalidateRelated() {
    await Promise.all([
      data.mutate(),
      globalMutate("/api/coordinator/requests"),
      globalMutate("/api/needs"),
    ]);
  }
  async function decide(url: string) {
    if (busyDecision) return;
    setBusyDecision(true);
    setError("");
    try {
      const reason = url.endsWith("/decline")
        ? t("declineReason")
        : url.endsWith("/close")
          ? t("closeReason")
          : "";
      const response = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(reason ? { reason } : {}),
      });
      if (!response.ok) {
        setError(t("failed"));
        return;
      }
      await revalidateRelated();
    } finally {
      setBusyDecision(false);
    }
  }

  async function askCoordinatorQuestion(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busyAsk) return;
    setBusyAsk(true);
    setError("");
    try {
      const response = await fetch(`/api/coordinator/requests/${detail.id}/ask-info`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ question: answer }),
      });
      if (!response.ok) {
        setError(t("failed"));
        return;
      }
      setAnswer("");
      setAskOpen(false);
      await revalidateRelated();
    } finally {
      setBusyAsk(false);
    }
  }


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
    await revalidateRelated();
  }

  async function toggleSave(saved: boolean) {
    setBusySave(true);
    setSaveError("");
    try {
      const response = await fetch(`/api/requests/${params.id}/save`, {
        method: saved ? "DELETE" : "POST",
      });
      if (!response.ok) throw new Error("SAVE_FAILED");
      await revalidateRelated();
    } catch {
      setSaveError(t("saveFailed"));
    } finally {
      setBusySave(false);
    }
  }

  function onPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    dragStart.current = { y: event.clientY, at: Date.now() };
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragging(true);
  }

  function onPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    if (!dragging) return;
    const delta = event.clientY - dragStart.current.y;
    setDragY(delta > 0 ? delta : 0);
  }

  function onPointerUp(event: React.PointerEvent<HTMLDivElement>) {
    if (!dragging) return;
    setDragging(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    const velocity = dragY / Math.max(Date.now() - dragStart.current.at, 1);
    if (dragY > 110 || velocity > 0.55) {
      router.push("/butuh");
      return;
    }
    setDragY(0);
  }

  function categoryLabel(value: string) {
    return value === "STAPLE_FOOD" || value === "COOKED_MEAL" || value === "BABY_OR_SPECIAL_FOOD"
      ? catT(value)
      : labels.categoryText(value);
  }

  function fitLabel(value: string) {
    if (value === "SOFT_FOOD" || value === "NO_SPICY" || value === "EASY_TO_OPEN") return fit(value);
    const legacy: Record<string, string> = { beras: "Beras", minyak: "Minyak" };
    return legacy[value] ?? value.replaceAll("_", " ").toLocaleLowerCase("id-ID");
  }

  function fitTagIcon(value: string) {
    if (value === "EASY_TO_OPEN") return "/brand/ic-easy_open.svg";
    if (value === "NO_SPICY") return "/brand/ic-tag.svg";
    if (value === "SOFT_FOOD") return "/brand/ic-utensils.svg";
    return "/brand/ic-tag.svg";
  }

  function actionButton(url: string, label: string, tone: "primary" | "quiet" = "primary") {
    return (
      <ActionButton
        key={url}
        url={url}
        label={label}
        tone={tone}
        onDone={() => void revalidateRelated()}
      />
    );
  }

  if (data.error) {
    return (
      <main className="mx-auto w-full max-w-lg px-5 pb-8 pt-4">
        <p role="alert" className="border-l-2 border-danger-700 bg-danger-100 px-3 py-2 text-[13px] font-semibold text-danger-700">
          {t("failed")}
        </p>
      </main>
    );
  }
  if (!data.data) {
    return (
      <main className="mx-auto w-full max-w-lg px-5 pb-8 pt-4">
        <p className="meta">{c("loading")}</p>
      </main>
    );
  }

  if (!("detail" in data.data)) {
    const card = data.data.card;
    const heroIcon = CATEGORY_ICONS[card.category] ?? CATEGORY_ICONS.STAPLE_FOOD;
    return (
      <main className="detail-page">
        <div className="detail-sheet">
          <header className="detail-topbar">
            <button type="button" className="detail-back" onClick={() => router.push("/butuh")} aria-label={c("back")}>
              <Glyph name="back" />
            </button>
            <h1 className="detail-topbar-title">{t("memberTitle")}</h1>
          </header>

          <div className="sheet-scroll">
            <p className="detail-eyebrow">{t("memberEyebrow")}</p>
            <p className="detail-intro">{t("memberWhy")}</p>

            <section className="detail-surface-card">
              <div className="category-hero-box">
                <div className="category-hero-icon">
                  <Image src={heroIcon} alt="" width={68} height={68} />
                </div>
                <div className="category-hero-copy">
                  <span className="verified-badge">
                    <Glyph name="check" className="detail-glyph verified-glyph" />
                    {t("verified")}
                  </span>
                  <h2 className="category-hero-title">{categoryLabel(card.category)}</h2>
                  <p className="category-hero-desc">{CATEGORY_DESC[card.category] ?? catT(card.category as "STAPLE_FOOD")}</p>
                </div>
              </div>

              <div className="meta-grid-2x2">
                <div className="meta-cell">
                  <span className="meta-label"><Glyph name="users" className="detail-glyph" />{t("metaPeople")}</span>
                  <strong className="meta-value">{t("people", { count: card.householdSize })}</strong>
                </div>
                <div className="meta-cell">
                  <span className="meta-label"><Glyph name="calendar" className="detail-glyph" />{t("metaDays")}</span>
                  <strong className="meta-value">{t("days", { count: card.days })}</strong>
                </div>
                <div className="meta-cell">
                  <span className="meta-label"><Glyph name="siren" className="detail-glyph" />{t("metaUrgency")}</span>
                  <strong className="meta-value">{urgencyT(card.urgency)}</strong>
                </div>
                <div className="meta-cell">
                  <span className="meta-label"><Glyph name="pin" className="detail-glyph" />{t("metaHandover")}</span>
                  <strong className="meta-value">{handoverT(card.handoverMode)}</strong>
                </div>
              </div>

              {card.fitTags.length > 0 ? (
                <div className="special-needs-section">
                  <p className="section-label"><Glyph name="tag" className="detail-glyph" />{t("fitTags")}</p>
                  <div className="special-tags">
                    {card.fitTags.map((tag) => <span key={tag} className="special-tag">{fitLabel(tag)}</span>)}
                  </div>
                </div>
              ) : null}

              <div className="detail-note-box">
                <strong>{t("whyMatters")}</strong>
                <p>{t("whyMattersText")}</p>
              </div>
              <div className="detail-note-box">
                <strong>{t("handoverTitle")}</strong>
                <p>{t("handoverText")}</p>
              </div>
              <p className="detail-age-note">{labels.ageText(card)}</p>
            </section>

            <div className="detail-actions">
              <p className="claim-lead">{t("claimLead")}</p>
              <ActionButton
                url={`/api/needs/${card.id}/claim`}
                label={a("claim")}
                icon="/brand/ic-handshake.svg"
                onDone={() => void revalidateRelated()}
              />
              <p className="claim-note">{t("claimNote")}</p>
            </div>
          </div>
        </div>
      </main>
    );
  }

  const {
    detail,
    saved,
    canVerify,
    canAskInfo,
    canAnswer,
    canCancel,
    canClose,
    canConfirm,
    helperClaimId,
  } = data.data;
  const heroIcon = CATEGORY_ICONS[detail.category] ?? CATEGORY_ICONS.STAPLE_FOOD;
  return (
    <main className="detail-page">
      <div
        className="detail-sheet"
        style={{
          transform: `translateY(${dragY}px)`,
          transition: dragging ? "none" : undefined,
        }}
      >
        <div
          className="sheet-drag-zone"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          <span className="sheet-handle" aria-hidden="true" />
          <div className="sheet-title-row">
            <button type="button" className="detail-back" onClick={() => router.push("/butuh")} aria-label={c("back")}>
              <Glyph name="back" />
            </button>
            <h1 className="sheet-title">{t("sheetTitle")}</h1>
          </div>
          <p className="sheet-subtitle">{t("sheetSubtitle")}</p>
        </div>

        <div className="sheet-scroll">
          <div className="detail-surface-card">
            <div className="category-hero-box">
              <div className="category-hero-icon">
                <Image src={heroIcon} alt="" width={68} height={68} />
              </div>
              <div className="category-hero-copy">
                <span className="verified-badge">
                  <span className="verified-icon" aria-hidden="true" />
                  {detail.state === "VERIFIED" ? t("verified") : labels.stateText(detail.state)}
                </span>
                <h2 className="category-hero-title">{categoryLabel(detail.category)}</h2>
                <p className="category-hero-desc">{CATEGORY_DESC[detail.category] ?? catT(detail.category as "STAPLE_FOOD")}</p>
              </div>
            </div>

            <div className="meta-grid-2x2">
              <div className="meta-cell">
                <span className="meta-label">
                  <span className="meta-icon meta-icon-users" aria-hidden="true" />
                  {t("metaPeople")}
                </span>
                <strong className="meta-value">{t("people", { count: detail.householdSize })}</strong>
              </div>
              <div className="meta-cell">
                <span className="meta-label">
                  <span className="meta-icon meta-icon-calendar" aria-hidden="true" />
                  {t("metaDays")}
                </span>
                <strong className="meta-value">{detail.days} hari</strong>
              </div>
              <div className="meta-cell meta-cell-urgency">
                <span className="meta-label">
                  <span className="meta-icon meta-icon-siren" aria-hidden="true" />
                  {t("metaUrgency")}
                </span>
                <strong className="meta-value urgent">
                  {detail.urgency === "URGENT" ? t("urgent") : urgencyT(detail.urgency)}
                </strong>
              </div>
              <div className="meta-cell">
                <span className="meta-label">
                  <span className="meta-icon meta-icon-pin" aria-hidden="true" />
                  {t("metaHandover")}
                </span>
                <strong className="meta-value">{handoverT(detail.handoverMode)}</strong>
              </div>
            </div>

            {detail.fitTags.length > 0 ? (
              <div className="special-needs-section">
                <p className="section-label">
                  <span className="meta-icon meta-icon-tag" aria-hidden="true" />
                  {t("fitTags")}
                </p>
                <div className="special-tags">
                  {detail.fitTags.map((tag) => (
                    <span key={tag} className="special-tag">
                      <span
                        className="special-tag-icon"
                        style={{ backgroundImage: `url(${fitTagIcon(tag)})` }}
                        aria-hidden="true"
                      />
                      {fitLabel(tag)}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}

            {detail.privateNote ? (
              <div className="public-note-box">
                <span className="meta-icon meta-icon-info" aria-hidden="true" />
                <div>
                  <strong>{t("applicantNote")}</strong>
                  <p>{detail.privateNote}</p>
                </div>
              </div>
            ) : null}

            <div className="applicant-info-card">
              <div className="applicant-info-head">
                <strong>{t("privateTitle")}</strong>
                <span className="applicant-only-badge">
                  <span className="applicant-lock" aria-hidden="true" />
                  {t("privateOnly")}
                </span>
              </div>
              <p className="applicant-name">{detail.neederLabel ?? t("self")}</p>
              {detail.applicantName ? <p className="applicant-identity">{detail.applicantName}</p> : null}
              {detail.applicantPhone ? <p className="applicant-identity">{detail.applicantPhone}</p> : null}
              <p className="applicant-time">
                {t("submitted", { date: labels.dateText(detail.submittedAt ?? "") })}
              </p>
            </div>
          </div>

          {canAskInfo && askOpen ? (
            <form onSubmit={askCoordinatorQuestion} className="ask-form-inline">
              <TextField
                id="coordinator-question"
                label={t("askTitle")}
                value={answer}
                onChange={(event) => setAnswer(event.target.value)}
                placeholder={t("askHint")}
                maxLength={300}
                required
              />
              <Action type="submit" disabled={busyAsk}>{t("sendQuestion")}</Action>
            </form>
          ) : null}

          {canVerify ? (
            <>
              <div className="verify-sticky-actions">
              <button
                type="button"
                className="verify-action ask"
                onClick={() => setAskOpen(true)}
              >
                <span className="verify-action-icon ask" aria-hidden="true" />
                {t("askInfo")}
              </button>
              <button
                type="button"
                className="verify-action reject"
                disabled={busyDecision}
                onClick={() => setConfirmReject(true)}
              >
                <span className="verify-action-icon reject" aria-hidden="true" />
                {a("decline")}
              </button>
              <button
                type="button"
                className="verify-action approve"
                disabled={busyDecision}
                onClick={() => void decide(`/api/coordinator/requests/${detail.id}/verify`)}
              >
                <span className="verify-action-icon approve" aria-hidden="true" />
                {t("approve")}
              </button>
            </div>
            {confirmReject ? (
              <div className="verify-confirm" role="alertdialog" aria-label={t("confirmRejectTitle")}>
                <strong>{t("confirmRejectTitle")}</strong>
                <span>{t("confirmRejectBody")}</span>
                <div className="verify-confirm-actions">
                  <button
                    type="button"
                    className="verify-action reject"
                    disabled={busyDecision}
                    onClick={() => void decide(`/api/coordinator/requests/${detail.id}/decline`)}
                  >
                    {t("confirmRejectYes")}
                  </button>
                  <button
                    type="button"
                    className="verify-action ask"
                    onClick={() => setConfirmReject(false)}
                  >
                    {t("confirmRejectNo")}
                  </button>
                </div>
              </div>
            ) : null}
            </>
          ) : (
            <div className="detail-actions">
              {detail.state === "VERIFIED" && !canCancel ? (
                <ActionButton url={`/api/needs/${detail.id}/claim`} label={a("claim")} onDone={() => void revalidateRelated()} />
              ) : null}
              <button type="button" className={`detail-secondary-cta${saved ? " saved" : ""}`} disabled={busySave} onClick={() => void toggleSave(saved)}>
                <span className="cta-icon cta-icon-heart" aria-hidden="true" />
                {saved ? t("saved") : t("save")}
              </button>
              {saveError ? <Notice>{saveError}</Notice> : null}
              {canConfirm ? actionButton(`/api/requests/${detail.id}/confirm`, a("confirmReceived")) : null}
              {helperClaimId ? (
                <>
                  {actionButton(`/api/claims/${helperClaimId}/dropped-off`, a("droppedOff"))}
                  {actionButton(`/api/claims/${helperClaimId}/release`, a("release"), "quiet")}
                </>
              ) : null}
              {canClose ? actionButton(`/api/requests/${detail.id}/close`, a("close")) : null}
              {canCancel ? actionButton(`/api/requests/${detail.id}/cancel`, a("cancel"), "quiet") : null}
            </div>
          )}

            {canAnswer ? (
              <form onSubmit={submitAnswer} className="detail-answer-form">
                <TextField
                  id="answer"
                  label={l("answer")}
                  value={answer}
                  onChange={(event) => setAnswer(event.target.value)}
                  maxLength={500}
                  required
                />
                {error ? <Notice>{error}</Notice> : null}
                <Action type="submit">{a("sendAnswer")}</Action>
              </form>
            ) : null}


          {!canVerify ? (
            <Link
              href={canConfirm || canClose ? "/permintaan-saya" : "/butuh"}
              className="detail-back-link"
            >
              {c("back")}
            </Link>
          ) : null}
        </div>
      </div>
    </main>
  );
}
