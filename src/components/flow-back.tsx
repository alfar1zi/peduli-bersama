"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";

const ARROW = (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <line x1="19" y1="12" x2="5" y2="12" />
    <polyline points="12 19 5 12 12 5" />
  </svg>
);

/** Back control for screens outside the bottom-nav destinations. */
export function FlowBack({ fallback, className = "flow-back" }: { fallback: string; className?: string }) {
  const router = useRouter();
  const t = useTranslations("common");
  return (
    <button
      type="button"
      className={className}
      aria-label={t("back")}
      onClick={() => {
        if (window.history.length > 1) router.back();
        else router.push(fallback);
      }}
    >
      {ARROW}
    </button>
  );
}
