"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useCallback, useState, useSyncExternalStore } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

const schema = z.object({ code: z.string().regex(/^\d{6}$/, "codeRequired") });
type Values = z.infer<typeof schema>;

/**
 * The code step. Same screen as the phone step: one photograph, one white
 * sheet, the badge swapped for a shield.
 *
 * In demo mode the code is printed above the field, because the sender is a
 * stub: hiding that would make the screen look broken to the person testing it.
 */
export default function VerifyPage() {
  const t = useTranslations("pages.verify");
  const l = useTranslations("labels");
  const a = useTranslations("actions");
  const router = useRouter();
  const [serverError, setServerError] = useState("");
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema) });

  // sessionStorage is external state, so it is read through a subscription
  // rather than copied into state in an effect. The previous screen writes it,
  // so a read at mount is all this needs.
  const subscribe = useCallback((onChange: () => void) => {
    window.addEventListener("storage", onChange);
    return () => window.removeEventListener("storage", onChange);
  }, []);
  const readStore = (key: string) => () => sessionStorage.getItem(key) ?? "";
  const phone = useSyncExternalStore(subscribe, readStore("pb_phone"), () => "");
  const demoCode = useSyncExternalStore(subscribe, readStore("pb_demo_code"), () => "");

  const submit = handleSubmit(async ({ code }) => {
    setServerError("");
    const result = await signIn("credentials", { phone, code, redirect: false });
    if (result?.error) {
      setServerError(t("failed"));
      return;
    }
    // An active member has somewhere to be; only a pending approval waits here.
    try {
      const me = (await fetch("/api/me").then((r) => (r.ok ? r.json() : null))) as
        | { communities?: { status?: string }[] }
        | null;
      const active = me?.communities?.some((item) => item.status === "ACTIVE") ?? false;
      // A consumed code must not survive a Back press into this screen.
      sessionStorage.removeItem("pb_phone");
      sessionStorage.removeItem("pb_demo_code");
      sessionStorage.removeItem("pb_role");
      router.replace(active ? "/dashboard" : "/menunggu-persetujuan");
    } catch {
      router.replace("/menunggu-persetujuan");
    }
  });

  return (
    <main className="ramp role-screen">
      <Image
        src="/brand/role-bg.jpg"
        alt=""
        fill
        priority
        sizes="(max-width: 640px) 100vw, 480px"
        className="role-bg"
      />
      <div className="role-wash" aria-hidden="true" />

      {/* Top-right: two soft lime bands, brighter at the corner. */}
      <svg
        aria-hidden="true"
        focusable="false"
        viewBox="0 0 220 180"
        fill="none"
        className="role-wave role-wave-top"
      >
        <path d="M55 0C75 65 135 95 220 105V0H55Z" fill="#63C755" fillOpacity="0.35" />
        <path d="M135 0C140 55 175 110 220 135V0H135Z" fill="#8BE075" fillOpacity="0.35" />
      </svg>

      <div className="role-content">
        <div className="auth-state">
          <span className="auth-badge">
            <svg
              aria-hidden="true"
              focusable="false"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="size-[30px] text-[#0b6628]"
            >
              <path d="M12 2.5 4.5 5.6v5.6c0 4.9 3.2 8.5 7.5 10 4.3-1.5 7.5-5.1 7.5-10V5.6L12 2.5Z" />
              <path d="m9.2 12 2 2 3.6-3.8" />
            </svg>
          </span>

          <h1 className="auth-title">{t("title")}</h1>
          <p className="auth-help">{t("help", { phone })}</p>

          {demoCode ? (
            <div className="auth-note">
              <svg
                aria-hidden="true"
                focusable="false"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="mt-0.5 size-[18px] shrink-0 text-[#0b6628]"
              >
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="16" x2="12" y2="12" />
                <line x1="12" y1="8" x2="12.01" y2="8" />
              </svg>
              <p>
                {t("demo")}{" "}
                <strong className="font-mono text-[15px] tracking-[0.12em]">{demoCode}</strong>
              </p>
            </div>
          ) : null}

          <form onSubmit={submit} className="auth-card" noValidate>
            <label htmlFor="code" className="auth-label">
              {l("code")}
            </label>
            <div className="auth-field">
              <svg
                aria-hidden="true"
                focusable="false"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="mr-2.5 size-5 shrink-0 text-[#0b6628]"
              >
                <rect x="4" y="10.5" width="16" height="10" rx="2" />
                <path d="M8 10.5V7a4 4 0 0 1 8 0v3.5" />
                <circle cx="12" cy="15.5" r="1.2" fill="currentColor" stroke="none" />
              </svg>
              <input
                id="code"
                inputMode="numeric"
                maxLength={6}
                autoComplete="one-time-code"
                placeholder="000000"
                aria-invalid={errors.code ? true : undefined}
                aria-describedby={errors.code || serverError ? "code-error" : undefined}
                {...register("code")}
              />
            </div>

            {errors.code || serverError ? (
              <p id="code-error" role="alert" className="mt-2 text-[12.5px] font-semibold text-[#8a2318]">
                {serverError || l("codeRequired")}
              </p>
            ) : null}

            <button type="submit" className="auth-submit" disabled={isSubmitting}>
              {isSubmitting ? a("checking") : a("verify")}
            </button>

          </form>
        </div>
      </div>
    </main>
  );
}
