"use client";

import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { FlowBack } from "@/components/flow-back";
import { Notice } from "@/components/ui";

export default function RedeemInvitePage() {
  const t = useTranslations("pages.redeem");
  const l = useTranslations("labels");
  const router = useRouter();
  const params = useSearchParams();
  const token = params.get("token") ?? "";
  const [step, setStep] = useState<"phone" | "code">("phone");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [demoCode, setDemoCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function requestCode() {
    setBusy(true);
    setError("");
    const response = await fetch("/api/invite/otp", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ phone }),
    });
    setBusy(false);
    if (!response.ok) {
      setError(t("failed"));
      return;
    }
    const body = (await response.json()) as { demoCode?: string };
    if (body.demoCode) setDemoCode(body.demoCode);
    setStep("code");
  }

  async function redeem() {
    setBusy(true);
    setError("");
    const response = await fetch("/api/invite/redeem", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token, phone, code }),
    });
    setBusy(false);
    if (!response.ok) {
      const body = (await response.json()) as { error?: string };
      setError(body.error === "INVALID_OR_EXPIRED" ? t("expired") : t("failed"));
      return;
    }
    router.replace("/masuk");
  }

  return (
    <main className="ramp role-screen">
      <Image src="/brand/role-bg.jpg" alt="" fill priority sizes="(max-width: 640px) 100vw, 480px" className="role-bg" />
      <div className="role-wash" aria-hidden="true" />
      <svg aria-hidden="true" focusable="false" viewBox="0 0 220 180" fill="none" className="role-wave role-wave-top">
        <path d="M55 0C75 65 135 95 220 105V0H55Z" fill="#63C755" fillOpacity="0.35" />
        <path d="M135 0C140 55 175 110 220 135V0H135Z" fill="#8BE075" fillOpacity="0.35" />
      </svg>
      <div className="role-content">
        <div className="auth-state">
          <div className="auth-back-row"><FlowBack fallback="/" className="auth-back" /></div>
          <h1 className="auth-title">{t("title")}</h1>
          <p className="auth-help">{t("subtitle")}</p>
          <div className="auth-card">
            {step === "phone" ? (
              <>
                <label htmlFor="invite-phone" className="auth-label">{l("phone")}</label>
                <div className="auth-field">
                  <input id="invite-phone" type="tel" inputMode="tel" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="08xxxxxxxxxx" />
                </div>
                {error ? <Notice>{error}</Notice> : null}
                <button type="button" className="auth-submit" onClick={() => void requestCode()} disabled={busy || !token}>{t("sendCode")}</button>
              </>
            ) : (
              <>
                <label htmlFor="invite-code" className="auth-label">{l("code")}</label>
                <div className="auth-field">
                  <input id="invite-code" inputMode="numeric" maxLength={6} value={code} onChange={(event) => setCode(event.target.value)} placeholder="000000" />
                </div>
                {demoCode ? <p className="auth-note">{t("demo")} <strong>{demoCode}</strong></p> : null}
                {error ? <Notice>{error}</Notice> : null}
                <button type="button" className="auth-submit" onClick={() => void redeem()} disabled={busy}>{t("join")}</button>
              </>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
