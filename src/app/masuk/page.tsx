"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ChevronRightIcon } from "@heroicons/react/24/outline";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { CoordinatorApply } from "@/components/coordinator-apply";
import { PendingVerification } from "@/components/pending-verification";

const schema = z.object({ phone: z.string().min(8, "phoneTooShort") });
type Values = z.infer<typeof schema>;
type Role = "WARGA" | "KOORDINATOR";
type Step = "role" | "phone" | "apply" | "pending";

/**
 * On-ramp screen: one photograph, two states.
 *
 * The background, the green wash and both waves never move. Only the block
 * between them changes: the mark and the two role cards first, then the role
 * badge and the number. That is why it reads as one screen asking two questions
 * rather than two pages.
 *
 * The role choice is not authentication. Both paths end in the same phone
 * credential and the server answers with the roles that number actually has, so
 * the choice only decides what the app opens with.
 */
export default function MasukPage() {
  const t = useTranslations("pages.login");
  const l = useTranslations("labels");
  const router = useRouter();
  const reduce = useReducedMotion();
  const [step, setStep] = useState<Step>("role");
  const [role, setRole] = useState<Role>("WARGA");
  const [serverError, setServerError] = useState("");
  const headingRef = useRef<HTMLHeadingElement>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema) });

  useEffect(() => {
    sessionStorage.setItem("pb_role", role);
  }, [role]);

  const chooseRole = useCallback((next: Role) => {
    setRole(next);
    setStep(next === "KOORDINATOR" ? "apply" : "phone");
  }, []);

  const back = useCallback(() => {
    setServerError("");
    setStep("role");
  }, []);

  // Focus follows the state change so a keyboard or screen reader lands on the
  // question that just appeared instead of the one that left.
  useEffect(() => {
    if (step !== "role") headingRef.current?.focus();
  }, [step]);

  const submit = handleSubmit(async ({ phone }) => {
    setServerError("");
    try {
      const response = await fetch("/api/auth/otp/request", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ phone }),
      });
      if (!response.ok) throw new Error("REQUEST_FAILED");
      const data = (await response.json()) as { demoCode?: string };
      sessionStorage.setItem("pb_phone", phone);
      if (data.demoCode) sessionStorage.setItem("pb_demo_code", data.demoCode);
      else sessionStorage.removeItem("pb_demo_code");
      router.push("/masuk/verifikasi");
    } catch {
      setServerError(t("failed"));
    }
  });

  // Travel is short and directional: forward slides in from the right, back
  // returns from the left. Reduced motion keeps the swap and drops the travel.
  const enter = reduce ? { opacity: 0 } : { opacity: 0, x: 28 };
  const leave = reduce ? { opacity: 0 } : { opacity: 0, x: -22 };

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
        <AnimatePresence mode="wait" initial={false}>
          {step === "role" ? (
            <motion.div
              key="role"
              initial={enter}
              animate={{ opacity: 1, x: 0 }}
              exit={leave}
              transition={{ duration: 0.26, ease: [0.23, 1, 0.32, 1] }}
              className="role-head"
            >
              <Image
                src="/brand/logo-white.png"
                alt="PeduliBersama"
                width={400}
                height={298}
                priority
                sizes="(max-width: 380px) 50vw, 190px"
                className="role-logo"
              />

              <h1 className="role-title">{t("chooseRole")}</h1>
              <p className="role-subtitle">{t("roleHelp")}</p>

              <div className="role-list">
                <RoleCard
                  icon="/brand/icon-warga.png"
                  label={t("resident")}
                  hint={t("residentHint")}
                  onSelect={() => chooseRole("WARGA")}
                />
                <RoleCard
                  icon="/brand/icon-coordinator.png"
                  label={t("coordinator")}
                  hint={t("coordinatorHint")}
                  onSelect={() => chooseRole("KOORDINATOR")}
                />
              </div>
            </motion.div>
          ) : step === "apply" ? (
            <motion.div
              key="apply"
              initial={enter}
              animate={{ opacity: 1, x: 0 }}
              exit={leave}
              transition={{ duration: 0.26, ease: [0.23, 1, 0.32, 1] }}
              className="w-full"
            >
              <CoordinatorApply
                onBack={back}
                onSubmitted={() => setStep("pending")}
                onSignIn={() => { setRole("KOORDINATOR"); setStep("phone"); }}
              />
            </motion.div>
          ) : step === "pending" ? (
            <motion.div
              key="pending"
              initial={enter}
              animate={{ opacity: 1, x: 0 }}
              exit={leave}
              transition={{ duration: 0.26, ease: [0.23, 1, 0.32, 1] }}
              className="w-full"
            >
              <PendingVerification variant="application" onBack={back} />
            </motion.div>
          ) : (
            <motion.div
              key="phone"
              initial={enter}
              animate={{ opacity: 1, x: 0 }}
              exit={leave}
              transition={{ duration: 0.26, ease: [0.23, 1, 0.32, 1] }}
              className="auth-state"
            >
              <span className="auth-badge">
                <Image
                  src="/brand/icon-warga.png"
                  alt=""
                  width={168}
                  height={168}
                  className="size-[34px]"
                />
              </span>

              <h1 ref={headingRef} tabIndex={-1} className="auth-title">
                {t("residentSignInTitle")}
              </h1>
              <p className="auth-help">{t("residentSignInHelp")}</p>

              <form onSubmit={submit} className="auth-card" noValidate>
                <label htmlFor="phone" className="auth-label">
                  {t("waLabel")}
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
                    <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
                    <path
                      d="M9.5 9.5c.3 1.5 1.8 3.2 3.5 3.8l1.2-1c.3-.2.7-.2 1 0l1.3.8c.3.2.4.6.2.9-.5.8-1.4 1.3-2.4 1.2-2.8-.3-5.6-3-6-5.8-.1-1 .4-1.9 1.2-2.4.3-.2.7-.1.9.2l.8 1.3c.2.3.2.7 0 1l-.7 1z"
                      fill="currentColor"
                      stroke="none"
                    />
                  </svg>
                  <input
                    id="phone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    enterKeyHint="send"
                    placeholder={t("phonePlaceholder")}
                    aria-invalid={errors.phone ? true : undefined}
                    aria-describedby={errors.phone || serverError ? "phone-error" : undefined}
                    {...register("phone")}
                  />
                </div>

                {errors.phone || serverError ? (
                  <p id="phone-error" role="alert" className="mt-2 text-[12.5px] font-semibold text-[#8a2318]">
                    {serverError || l("phoneTooShort")}
                  </p>
                ) : null}

                <button type="submit" className="auth-submit" disabled={isSubmitting}>
                  {isSubmitting ? t("sendingOtp") : t("sendOtp")}
                </button>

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
                  <p>{t("registeredNote")}</p>
                </div>
              </form>

              <button type="button" onClick={back} className="auth-change">
                {t("changeRole")}
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Bottom: two bands, the darker one last so the page ends on brand. */}
      <svg
        aria-hidden="true"
        focusable="false"
        viewBox="0 0 400 110"
        preserveAspectRatio="none"
        className="role-wave role-wave-bottom"
      >
        <path d="M0 55C95 45 165 95 265 65C325 47 368 25 400 20V110H0V55Z" fill="#7CD469" fillOpacity="0.65" />
        <path d="M0 95C85 105 175 95 265 55C320 30 365 25 400 32V110H0V95Z" fill="#0D6E2E" />
      </svg>
    </main>
  );
}

/** One role: badge, rule, name and hint, chevron. */
function RoleCard({
  icon,
  label,
  hint,
  onSelect,
}: {
  icon: string;
  label: string;
  hint: string;
  onSelect: () => void;
}) {
  return (
    <button type="button" onClick={onSelect} className="role-card group">
      <span className="role-badge">
        <Image src={icon} alt="" width={168} height={168} className="size-[30px]" />
      </span>
      <span className="role-divider" aria-hidden="true" />
      <span className="min-w-0 flex-1">
        <span className="role-name block">{label}</span>
        <span className="role-hint block">{hint}</span>
      </span>
      <ChevronRightIcon
        aria-hidden="true"
        className="size-5 shrink-0 text-[#0A5C27] transition-transform duration-150 group-active:translate-x-0.5"
      />
    </button>
  );
}
