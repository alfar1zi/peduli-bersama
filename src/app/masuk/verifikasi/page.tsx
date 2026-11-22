"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { InformationCircleIcon } from "@heroicons/react/24/outline";
import { useTranslations } from "next-intl";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Notice, PrimaryButton, TextField } from "@/components/ui";

const schema = z.object({ code: z.string().regex(/^\d{6}$/, "codeRequired") });

type Values = z.infer<typeof schema>;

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
  const phone = useSyncExternalStore(subscribe, readPhone, readEmpty);
  const demoCode = useSyncExternalStore(subscribe, readDemoCode, readEmpty);

  const submit = handleSubmit(async ({ code }) => {
    setServerError("");
    const result = await signIn("credentials", { phone, code, redirect: false });
    if (result?.error) {
      setServerError(t("failed"));
      return;
    }
    router.push("/menunggu-persetujuan");
  });

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-6 px-6 py-12">
      <div>
        <h1 className="text-2xl font-semibold">{t("title")}</h1>
        <p className="mt-2 text-sm text-neutral-600">{t("help", { phone })}</p>
      </div>
      {demoCode ? (
        <p className="flex items-center gap-2 rounded-md bg-amber-50 p-3 text-sm text-amber-900">
          <InformationCircleIcon aria-hidden="true" className="size-5 shrink-0" />
          {t("demo")} <span className="font-mono font-semibold">{demoCode}</span>
        </p>
      ) : null}
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <TextField
          id="code"
          label={l("code")}
          inputMode="numeric"
          maxLength={6}
          autoComplete="one-time-code"
          placeholder="000000"
          error={errors.code?.message ? l("codeRequired") : undefined}
          {...register("code")}
        />
        {serverError ? <Notice>{serverError}</Notice> : null}
        <PrimaryButton type="submit" disabled={isSubmitting}>
          {isSubmitting ? a("checking") : a("verify")}
        </PrimaryButton>
      </form>
    </main>
  );
}

function subscribe() { return () => {}; }
function readPhone() { return sessionStorage.getItem("pb_phone") ?? ""; }
function readDemoCode() { return sessionStorage.getItem("pb_demo_code") ?? ""; }
function readEmpty() { return ""; }
