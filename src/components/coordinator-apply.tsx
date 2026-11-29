"use client";

import { PaperAirplaneIcon, XMarkIcon } from "@heroicons/react/24/outline";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";

const MAX_FILES = 6;
const MAX_BYTES = 10 * 1024 * 1024;
const ACCEPT = "image/jpeg,application/pdf";

const POSITION_LABEL: Record<string, string> = {
  KETUA_RT: "Ketua RT",
  KETUA_RW: "Ketua RW",
  SATPAM: "Satpam / keamanan",
  PENGURUS: "Pengurus komunitas",
  LAINNYA: "Lainnya",
};

const POSITIONS: Record<string, true> = {
  KETUA_RT: true,
  KETUA_RW: true,
  SATPAM: true,
  PENGURUS: true,
  LAINNYA: true,
};

interface PickedFile {
  file: File;
  key: string;
}

function formatSize(bytes: number): string {
  // Below a megabyte the one-decimal MB figure rounds to "0,0 MB", which reads
  // as an empty or broken file. Show KB there instead.
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`;
}

/**
 * Coordinator access request.
 *
 * Five fields and a file list. The files are the part that has to be real: the
 * server rejects fewer than two, a type outside JPG/PDF, and anything over
 * 10 MB, and the client applies the same three rules before sending so the
 * person sees the problem next to the dropzone instead of after a round trip.
 */
export function CoordinatorApply({
  onBack,
  onSubmitted,
  onSignIn,
}: {
  onBack: () => void;
  onSubmitted: () => void;
  onSignIn: () => void;
}) {
  const t = useTranslations("pages.coordinatorApply");
  const [files, setFiles] = useState<PickedFile[]>([]);
  const [position, setPosition] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  function addFiles(list: FileList | null) {
    if (!list) return;
    setError("");
    const accepted: PickedFile[] = [];
    for (const file of Array.from(list)) {
      if (file.type !== "image/jpeg" && file.type !== "application/pdf") {
        setError(t("badType"));
        continue;
      }
      if (file.size > MAX_BYTES) {
        setError(t("tooLarge", { name: file.name }));
        continue;
      }
      accepted.push({ file, key: `${file.name}-${file.size}-${file.lastModified}` });
    }
    setFiles((current) => {
      const seen = new Set(current.map((item) => item.key));
      return [...current, ...accepted.filter((item) => !seen.has(item.key))].slice(0, MAX_FILES);
    });
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (files.length < 2) {
      setError(t("needTwo"));
      return;
    }
    const form = new FormData(event.currentTarget);
    form.delete("files");
    for (const item of files) form.append("files", item.file);

    setBusy(true);
    try {
      const response = await fetch("/api/coordinator/applications", { method: "POST", body: form });
      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as { error?: string };
        const ERROR_KEY: Record<string, string> = {
          INVALID_FILE_COUNT: "needTwo",
          INVALID_FILE_TYPE: "errFileContent",
          INVALID_FILE_CONTENT: "errFileContent",
          FILE_TOO_LARGE: "errFileContent",
          ALREADY_SUBMITTED: "errDuplicate",
          TOO_MANY_ATTEMPTS: "errRate",
          STORAGE_FAILED: "errStorage",
          BAD_ORIGIN: "errOrigin",
          INVALID_INPUT: "errInput",
        };
        setError(t((ERROR_KEY[payload.error ?? ""] ?? "failed") as "failed"));
        return;
      }
      onSubmitted();
    } catch {
      setError(t("failed"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-state">
      <span className="auth-badge">
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="currentColor"
          className="size-[34px] text-[#0b6628]"
        >
          <circle cx="10.5" cy="7.5" r="3.5" />
          <path d="M4.5 18.5C4.5 15.3 7.1 13 10.5 13C11.7 13 12.8 13.3 13.8 13.8C12.7 14.8 12 16.2 12 17.8C12 18.4 12.1 19 12.3 19.5H5.5C4.9 19.5 4.5 19.1 4.5 18.5Z" />
          <path d="M17.5 13.2L18.7 14.1L20.2 14.1L20.7 15.5L21.9 16.4L21.4 17.8L21.9 19.2L20.7 20.1L20.2 21.5L18.7 21.5L17.5 22.4L16.3 21.5L14.8 21.5L14.3 20.1L13.1 19.2L13.6 17.8L13.1 16.4L14.3 15.5L14.8 14.1L16.3 14.1L17.5 13.2Z" />
          <polygon points="17.5,15.6 18.1,16.9 19.5,17.1 18.5,18.1 18.7,19.5 17.5,18.8 16.3,19.5 16.5,18.1 15.5,17.1 16.9,16.9" fill="#E3F3E4" />
        </svg>
      </span>

      <h1 className="auth-title">{t("title")}</h1>
      <p className="auth-help">{t("help")}</p>

      <form onSubmit={submit} className="auth-card" noValidate>
        <div className="auth-group">
          <label htmlFor="fullName" className="auth-field-label">
            {t("fullName")} <span className="text-[#e53935]">*</span>
          </label>
          <div className="auth-input">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-[18px] shrink-0 text-[#0b6628]">
              <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
              <circle cx="12" cy="7" r="4" />
            </svg>
            <input id="fullName" name="fullName" type="text" autoComplete="name" placeholder={t("fullNamePlaceholder")} required minLength={3} maxLength={80} />
          </div>
        </div>

        <div className="auth-group">
          <label htmlFor="coordPhone" className="auth-field-label">
            {t("wa")} <span className="text-[#e53935]">*</span>
          </label>
          <div className="auth-input">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-[18px] shrink-0 text-[#0b6628]">
              <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
            </svg>
            <input id="coordPhone" name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder={t("waPlaceholder")} required minLength={8} maxLength={20} />
          </div>
        </div>

        <div className="auth-group">
          <label htmlFor="position" className="auth-field-label">
            {t("position")} <span className="text-[#e53935]">*</span>
          </label>
          <div className="auth-input">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-[18px] shrink-0 text-[#0b6628]">
              <rect x="2" y="7" width="20" height="14" rx="2" ry="2" />
              <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
            </svg>
            <select
              id="position"
              name="position"
              required
              value={position}
              onChange={(event) => setPosition(event.target.value)}
              className={position ? "has-value" : undefined}
            >
              <option value="" disabled>
                {t("positionPlaceholder")}
              </option>
              {Object.keys(POSITIONS).map((key) => (
                <option key={key} value={key}>
                  {POSITION_LABEL[key] ?? t("positionPlaceholder")}
                </option>
              ))}
            </select>
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="size-4 shrink-0 text-[#162b20]">
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </div>
          <span className="auth-pill">{t("positionHint")}</span>
        </div>

        <div className="auth-group">
          <label htmlFor="communityName" className="auth-field-label">
            {t("community")} <span className="text-[#e53935]">*</span>
          </label>
          <div className="auth-input">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-[18px] shrink-0 text-[#0b6628]">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
              <path d="M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
            <input id="communityName" name="communityName" type="text" placeholder={t("communityPlaceholder")} required minLength={3} maxLength={80} />
          </div>
        </div>

        <div>
          <span className="auth-field-label">
            {t("files")} <span className="text-[#e53935]">*</span>
          </span>
          <p className="mt-1.5 text-[11.5px] leading-snug text-[#4a5750]">{t("filesHelp")}</p>

          <input
            ref={inputRef}
            type="file"
            accept={ACCEPT}
            multiple
            className="sr-only"
            onChange={(event) => {
              addFiles(event.target.files);
              event.target.value = "";
            }}
          />

          <div
            role="button"
            tabIndex={0}
            onClick={() => inputRef.current?.click()}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                inputRef.current?.click();
              }
            }}
            className="auth-drop"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="mx-auto size-8 text-[#0b6628]">
              <path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" />
              <polyline points="12 13 12 21" />
              <polyline points="9 16 12 13 15 16" />
            </svg>
            <span className="mt-1 block text-[13px] font-bold text-[#162b20]">{t("uploadTitle")}</span>
            <span className="mt-0.5 block text-[11px] text-[#5a665f]">{t("uploadSub")}</span>

            {files.length > 0 ? (
              <ul className="mt-3 flex flex-col gap-2 text-left">
                {files.map((item) => (
                  <li key={item.key} className="auth-file">
                    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="size-6 shrink-0 text-[#0b6628]">
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                      <polyline points="14 2 14 8 20 8" />
                    </svg>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[12px] font-bold text-[#162b20]">{item.file.name}</span>
                      <span className="mt-0.5 block text-[10.5px] text-[#6a7770]">{formatSize(item.file.size)}</span>
                    </span>
                    <button
                      type="button"
                      aria-label={t("removeFile", { name: item.file.name })}
                      onClick={(event) => {
                        event.stopPropagation();
                        setFiles((current) => current.filter((entry) => entry.key !== item.key));
                      }}
                      className="shrink-0 rounded-md p-1 text-[#4a5750] active:bg-[#feeceb] active:text-[#d32f2f]"
                    >
                      <XMarkIcon aria-hidden="true" className="size-4" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </div>

        {error ? (
          <p role="alert" className="mt-3 text-[12.5px] font-semibold text-[#8a2318]">
            {error}
          </p>
        ) : null}

        <button type="submit" className="auth-submit" disabled={busy}>
          <PaperAirplaneIcon aria-hidden="true" className="size-[18px]" />
          {busy ? t("submitting") : t("submit")}
        </button>
      </form>

      <button type="button" onClick={onSignIn} className="auth-change">
        {t("alreadyRegistered")}
      </button>
      <button type="button" onClick={onBack} className="auth-change">
        {t("changeRole")}
      </button>
    </div>
  );
}
