"use client";

import { Cog6ToothIcon, XMarkIcon } from "@heroicons/react/24/outline";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export function AccessibilityControls() {
  const t = useTranslations("settings");
  const router = useRouter();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    document.documentElement.dataset.textSize = localStorage.getItem("pb_text_size") ?? "normal";
    document.documentElement.dataset.contrast = localStorage.getItem("pb_contrast") ?? "normal";
  }, []);

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  function setTextSize(size: string) {
    localStorage.setItem("pb_text_size", size);
    document.documentElement.dataset.textSize = size;
  }

  function setContrast(enabled: boolean) {
    const value = enabled ? "high" : "normal";
    localStorage.setItem("pb_contrast", value);
    document.documentElement.dataset.contrast = value;
  }

  function toggleLocale() {
    const next = document.documentElement.lang === "id" ? "en" : "id";
    document.cookie = `NEXT_LOCALE=${next}; path=/; max-age=31536000; samesite=lax`;
    router.refresh();
  }

  return (
    <>
      {open ? (
        <div
          aria-hidden="true"
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-40 bg-neutral-900/40"
        />
      ) : null}

      {/* On a phone the panel is a full-height sheet, so it can never sit on top
          of a form control. From md up there is room for a corner panel. */}
      <div
        className={[
          "fixed z-50 bg-white",
          open
            ? "inset-x-0 bottom-0 max-h-[85dvh] overflow-y-auto rounded-t-2xl border-t border-neutral-300 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-xl lg:inset-x-auto lg:bottom-4 lg:right-4 lg:max-h-none lg:w-80 lg:rounded-lg lg:border"
            : "bottom-[calc(var(--tabbar-h)+0.5rem)] left-2 rounded-lg border border-neutral-300 bg-white p-0 shadow lg:bottom-4 lg:left-auto lg:right-4 lg:p-1",
        ].join(" ")}
      >
        {open ? (
          <>
            <div className="mb-3 flex items-center justify-between gap-3">
              <p className="font-medium">{t("open")}</p>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded border border-neutral-300"
              >
                <XMarkIcon aria-hidden="true" className="size-5" />
                <span className="sr-only">{t("close")}</span>
              </button>
            </div>
            <div className="flex flex-col gap-3 text-sm">
              <fieldset className="flex flex-wrap gap-2">
                <legend className="mb-1 font-medium">{t("textSize")}</legend>
                <button
                  type="button"
                  onClick={() => setTextSize("normal")}
                  className="inline-flex min-h-11 items-center rounded border border-neutral-300 px-3"
                >
                  {t("normal")}
                </button>
                <button
                  type="button"
                  onClick={() => setTextSize("large")}
                  className="inline-flex min-h-11 items-center rounded border border-neutral-300 px-3"
                >
                  {t("large")}
                </button>
              </fieldset>
              <label className="flex min-h-11 items-center gap-2">
                <input
                  type="checkbox"
                  className="size-5"
                  onChange={(event) => setContrast(event.target.checked)}
                />
                {t("highContrast")}
              </label>
              <button
                type="button"
                onClick={toggleLocale}
                className="inline-flex min-h-11 items-center rounded border border-neutral-300 px-3 text-left"
              >
                {t("language")}
              </button>
            </div>
          </>
        ) : (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="inline-flex min-h-11 items-center gap-2 px-3 text-sm font-medium"
          >
            <Cog6ToothIcon aria-hidden="true" className="size-5" />
            {t("open")}
          </button>
        )}
      </div>
    </>
  );
}
