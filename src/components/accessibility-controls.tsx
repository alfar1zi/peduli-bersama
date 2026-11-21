"use client";

import { Cog6ToothIcon } from "@heroicons/react/24/outline";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

export function AccessibilityControls() {
  const t = useTranslations("settings");
  const router = useRouter();

  useEffect(() => {
    document.documentElement.dataset.textSize = localStorage.getItem("pb_text_size") ?? "normal";
    document.documentElement.dataset.contrast = localStorage.getItem("pb_contrast") ?? "normal";
  }, []);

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
    <details className="fixed bottom-4 right-4 z-50 max-w-xs rounded-lg border border-neutral-300 bg-white p-3 shadow">
      <summary className="flex cursor-pointer items-center gap-2 text-sm font-medium">
        <Cog6ToothIcon aria-hidden="true" className="size-5" />
        {t("open")}
      </summary>
      <div className="mt-3 flex flex-col gap-3 text-sm">
        <fieldset className="flex gap-2">
          <legend className="mb-1 font-medium">{t("textSize")}</legend>
          <button type="button" onClick={() => setTextSize("normal")} className="rounded border border-neutral-300 px-2 py-1">
            {t("normal")}
          </button>
          <button type="button" onClick={() => setTextSize("large")} className="rounded border border-neutral-300 px-2 py-1">
            {t("large")}
          </button>
        </fieldset>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            onChange={(event) => setContrast(event.target.checked)}
          />
          {t("highContrast")}
        </label>
        <button type="button" onClick={toggleLocale} className="rounded border border-neutral-300 px-2 py-1 text-left">
          {t("language")}
        </button>
      </div>
    </details>
  );
}
