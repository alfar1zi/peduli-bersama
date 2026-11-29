"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Image from "next/image";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import useSWR from "swr";
import { z } from "zod";
import { Notice } from "@/components/ui";
import { fetcher, type MeResponse } from "@/lib/client/fetcher";

const FIT_TAGS = [
  { value: "SOFT_FOOD", icon: "/brand/ic-utensils.svg", colored: false },
  { value: "NO_SPICY", icon: "/brand/ic-no-spicy.svg", colored: true },
  { value: "EASY_TO_OPEN", icon: "/brand/ic-easy_open.svg", colored: false },
  { value: "BABY_FORMULA", icon: "/brand/ic-baby-formula.png", colored: true },
  { value: "LACTOSE_FREE", icon: "/brand/ic-lactose-free.svg", colored: true },
  { value: "OTHER", icon: "/brand/ic-info.svg", colored: false },
] as const;

const CATEGORY_OPTIONS = [
  { value: "STAPLE_FOOD", icon: "/brand/cat-sembako.png" },
  { value: "COOKED_MEAL", icon: "/brand/cat-masakan.png" },
  { value: "BABY_OR_SPECIAL_FOOD", icon: "/brand/cat-bayi.png" },
] as const;

const PEOPLE_OPTIONS = [1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20] as const;
const DAY_OPTIONS = [1, 2, 3, 5, 7, 10, 14, 21, 30] as const;

// Urgency is a level, not an alarm. Every option uses the same neutral dot
// and is distinguished by its label, as DESIGN.md requires for a person's need.
const URGENCY_LEVELS = [
  { value: "URGENT", labelKey: "URGENT" as const },
  { value: "IMPORTANT", labelKey: "IMPORTANT" as const },
  { value: "NORMAL", labelKey: "NORMAL" as const },
] as const;

const SECTIONS = [
  { index: "01", titleId: "sectionNeedTitle", subId: "sectionNeedSub" },
  { index: "02", titleId: "sectionFitTitle", subId: "sectionFitSub" },
  { index: "03", titleId: "sectionNoteTitle", subId: "sectionNoteSub" },
] as const;

const schema = z.object({
  category: z.enum(["STAPLE_FOOD", "COOKED_MEAL", "BABY_OR_SPECIAL_FOOD"]),
  householdSize: z.number().int().min(1).max(20),
  days: z.number().int().min(1).max(30),
  fitTags: z.array(z.string()).max(6),
  urgency: z.enum(["NORMAL", "URGENT", "IMPORTANT"]),
  handoverMode: z.enum(["PICKUP_POINT", "DOOR_DELIVERY"]),
  privateNote: z.string().min(1).max(500),
  assisted: z.boolean(),
  consentRecorded: z.boolean(),
});

type Values = z.infer<typeof schema>;

/**
 * Asking for help, as one focused sheet.
 *
 * The tab bar is gone on this route so the one bottom action has no rival.
 * Each section is a printed card; the choices are pictures and pills, not a
 * wall of labels. Identity stays with the coordinator, stated up front.
 */
export default function NewRequestPage() {
  const t = useTranslations("pages.newRequest");
  const l = useTranslations("labels");
  const c = useTranslations("common");
  const catT = useTranslations("categories");
  const tagT = useTranslations("fitTags");
  const urgT = useTranslations("urgency");
  const handT = useTranslations("handover");
  const router = useRouter();
  const me = useSWR<MeResponse>("/api/me", fetcher);
  const communityId = me.data?.communities.find((item) => item.status === "ACTIVE")?.id;
  const [serverError, setServerError] = useState("");

  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      category: "STAPLE_FOOD",
      householdSize: 3,
      days: 7,
      fitTags: [],
      urgency: "NORMAL",
      handoverMode: "PICKUP_POINT",
      privateNote: "",
      assisted: false,
      consentRecorded: true,
    },
  });

  const category = useWatch({ control, name: "category" });
  const urgency = useWatch({ control, name: "urgency" });
  const handoverMode = useWatch({ control, name: "handoverMode" });
  const selectedTags = useWatch({ control, name: "fitTags" }) ?? [];
  const note = useWatch({ control, name: "privateNote" }) ?? "";

  function toggleTag(value: string) {
    const next = selectedTags.includes(value)
      ? selectedTags.filter((tag) => tag !== value)
      : [...selectedTags, value];
    setValue("fitTags", next, { shouldValidate: true });
  }
  const submit = handleSubmit(async (values) => {
    setServerError("");
    if (!communityId) {
      setServerError(t("noCommunity"));
      return;
    }
    try {
      const response = await fetch("/api/needs", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...values, communityId }),
      });
      if (!response.ok) {
        const body = (await response.json()) as { error?: string };
        throw new Error(body.error ?? "REQUEST_FAILED");
      }
      router.push("/permintaan-saya?tab=aktif&submitted=1");
    } catch {
      setServerError(t("failed"));
    }
  });

  return (
    <main className="request-form-page">
      <div className="request-form-inner">
        <div className="request-form-top">
          <Link href="/butuh" className="form-back" aria-label={c("back")}>
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <line x1="19" y1="12" x2="5" y2="12" />
              <polyline points="12 19 5 12 12 5" />
            </svg>
          </Link>
        </div>

        <header className="request-form-header">
          <h1>{t("pageTitle")}</h1>
          <p>{t("pageSubtitle")}</p>
          <p className="form-privacy-note">
            <span className="form-privacy-icon" aria-hidden="true" />
            {t("privacyLine")}
          </p>
        </header>

        <form onSubmit={submit} noValidate>
          <section className="form-section-card" aria-labelledby="section-need">
            <div className="form-section-head">
              <span className="form-section-index" aria-hidden="true">{SECTIONS[0].index}</span>
              <div>
                <h2 id="section-need" className="form-section-title">{t(SECTIONS[0].titleId)}</h2>
                <p className="form-section-sub">{t(SECTIONS[0].subId)}</p>
              </div>
            </div>

            <p className="form-field-label">{l("category")}<span className="req">*</span></p>
            <div className="form-category-grid">
              {CATEGORY_OPTIONS.map((option) => {
                const active = category === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    className={`form-category-option${active ? " active" : ""}`}
                    aria-pressed={active}
                    onClick={() => setValue("category", option.value, { shouldValidate: true })}
                  >
                    <span className="form-check-badge" aria-hidden="true">
                      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
                    </span>
                    <Image src={option.icon} alt="" width={56} height={56} />
                    <span>{catT(option.value)}</span>
                  </button>
                );
              })}
            </div>

            <div className="form-split-card">
              <div className="form-split-col">
                <label htmlFor="householdSize" className="form-field-label">
                  <span className="form-label-icon" aria-hidden="true" />
                  {l("householdSize")}<span className="req">*</span>
                </label>
                <div className="form-select-box">
                  <select id="householdSize" {...register("householdSize", { valueAsNumber: true })}>
                    {PEOPLE_OPTIONS.map((n) => <option key={n} value={n}>{t("peopleOption", { count: n })}</option>)}
                  </select>
                  <span className="form-chevron" aria-hidden="true" />
                </div>
              </div>
              <div className="form-split-col">
                <label htmlFor="days" className="form-field-label">
                  <span className="form-label-icon form-label-icon-calendar" aria-hidden="true" />
                  {l("days")}<span className="req">*</span>
                </label>
                <div className="form-select-box">
                  <select id="days" {...register("days", { valueAsNumber: true })}>
                    {DAY_OPTIONS.map((n) => <option key={n} value={n}>{t("dayOption", { count: n })}</option>)}
                  </select>
                  <span className="form-chevron" aria-hidden="true" />
                </div>
              </div>
            </div>

            <p className="form-field-label form-field-label-spaced">
              {l("urgency")}<span className="req">*</span>
            </p>
            <div className="form-segment" role="group" aria-label={l("urgency")}>
              {URGENCY_LEVELS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  className={`form-segment-option${urgency === option.value ? " active" : ""}`}
                  aria-pressed={urgency === option.value}
                  onClick={() => setValue("urgency", option.value, { shouldValidate: true })}
                >
                  <span className="form-segment-dot" aria-hidden="true" />
                  {urgT(option.labelKey)}
                </button>
              ))}
            </div>

            <p className="form-field-label form-field-label-spaced">
              {l("handover")}<span className="req">*</span>
            </p>
            <div className="form-method-grid">
              <button
                type="button"
                className={`form-method-btn${handoverMode === "PICKUP_POINT" ? " active" : ""}`}
                aria-pressed={handoverMode === "PICKUP_POINT"}
                onClick={() => setValue("handoverMode", "PICKUP_POINT", { shouldValidate: true })}
              >
                <span className="form-check-badge" aria-hidden="true">
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
                </span>
                <span className="form-label-icon form-label-icon-pin" aria-hidden="true" />
                {handT("PICKUP_POINT")}
              </button>
              <button
                type="button"
                className={`form-method-btn${handoverMode === "DOOR_DELIVERY" ? " active" : ""}`}
                aria-pressed={handoverMode === "DOOR_DELIVERY"}
                onClick={() => setValue("handoverMode", "DOOR_DELIVERY", { shouldValidate: true })}
              >
                <span className="form-check-badge" aria-hidden="true">
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
                </span>
                <span className="form-label-icon form-label-icon-home" aria-hidden="true" />
                {handT("DOOR_DELIVERY")}
              </button>
            </div>
          </section>

          <section className="form-section-card" aria-labelledby="section-fit">
            <div className="form-section-head">
              <span className="form-section-index" aria-hidden="true">{SECTIONS[1].index}</span>
              <div>
                <h2 id="section-fit" className="form-section-title">{t(SECTIONS[1].titleId)}</h2>
                <p className="form-section-sub">{t(SECTIONS[1].subId)}</p>
              </div>
            </div>
            <div className="form-chip-wrap">
              {FIT_TAGS.map((tag) => {
                const active = selectedTags.includes(tag.value);
                return (
                  <button
                    key={tag.value}
                    type="button"
                    className={`form-need-chip${active ? " checked" : ""}`}
                    aria-pressed={active}
                    onClick={() => toggleTag(tag.value)}
                  >
                    <span className="form-chip-box" aria-hidden="true">
                      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
                    </span>
                    <span className={`form-chip-icon${tag.colored ? " colored" : ""}`} style={{ backgroundImage: `url(${tag.icon})` }} aria-hidden="true" />
                    {tagT(tag.value)}
                  </button>
                );
              })}
            </div>
          </section>

          <section className="form-section-card" aria-labelledby="section-note">
            <div className="form-section-head">
              <span className="form-section-index" aria-hidden="true">{SECTIONS[2].index}</span>
              <div>
                <h2 id="section-note" className="form-section-title">{t(SECTIONS[2].titleId)}</h2>
                <p className="form-section-sub">{t(SECTIONS[2].subId)}</p>
              </div>
            </div>
            <label htmlFor="privateNote" className="form-field-label">
              {t("privateTitle")}<span className="req">*</span>
            </label>
            <textarea
              id="privateNote"
              className={`form-textarea${errors.privateNote ? " invalid" : ""}`}
              maxLength={500}
              placeholder={t("privatePlaceholder")}
              aria-invalid={errors.privateNote ? true : undefined}
              aria-describedby="privateNote-help"
              {...register("privateNote")}
            />
            <p id="privateNote-help" className={`form-field-hint${errors.privateNote ? " error" : ""}`} role={errors.privateNote ? "alert" : undefined}>
              {errors.privateNote ? t("noteRequired") : t("noteHint")}
            </p>
            <p className="form-char-count">{note.length}/500</p>
          </section>

          <label className="form-consent">
            <input type="checkbox" className="form-consent-box" {...register("consentRecorded")} required />
            <span>{t("consentText")}</span>
          </label>

          {serverError ? <Notice>{serverError}</Notice> : null}

          <button type="submit" className="form-submit" disabled={isSubmitting}>
            <span className="form-submit-icon" aria-hidden="true" />
            {isSubmitting ? t("submitting") : t("submit")}
          </button>
        </form>
      </div>
    </main>
  );
}
