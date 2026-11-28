"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";

/**
 * Waiting for review.
 *
 * One white card on the same photograph as the rest of the on-ramp. It states
 * where things stand and how long it usually takes, and nothing else: there is
 * no action here, so offering one would only be a false affordance.
 *
 * Two callers share it. A resident who has just verified a number lands here
 * because a coordinator has to activate the membership; a coordinator applicant
 * lands here because the application has to be reviewed. The difference is the
 * sentence, not the layout.
 */
export function PendingVerification({
  variant,
  onBack,
}: {
  variant: "membership" | "application";
  onBack?: () => void;
}) {
  const t = useTranslations("pages.pending");

  return (
    <section className="pending-card" aria-live="polite">
      <Image
        src="/brand/pending-illustration.png"
        alt=""
        width={588}
        height={538}
        sizes="(max-width: 380px) 56vw, 196px"
        priority
        className="pending-illustration"
      />

      <h1 className="pending-title">
        {variant === "application" ? t("applyTitle") : t("membershipTitle")}
      </h1>
      <p className="pending-desc">
        {variant === "application" ? t("applyBody") : t("membershipBody")}
      </p>

      <div className="pending-callout">
        <svg
          aria-hidden="true"
          focusable="false"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="size-[22px] shrink-0 text-[#116b29]"
        >
          <circle cx="12" cy="12" r="9.5" />
          <polyline points="12 7 12 12 15.5 14" />
        </svg>
        <p className="pending-duration">
          {t("durationPrefix")}
          <strong>{t("durationStrong")}</strong>
        </p>
      </div>

      {onBack ? (
        <button type="button" onClick={onBack} className="pending-change">
          {t("changeRole")}
        </button>
      ) : null}
    </section>
  );
}
