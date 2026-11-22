"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Notice, PrimaryButton, TextField } from "@/components/ui";

const schema = z.object({ phone: z.string().min(8, "phoneTooShort") });

type Values = z.infer<typeof schema>;

export default function PhoneEntryPage() {
  const t = useTranslations("pages.login");
  const l = useTranslations("labels");
  const a = useTranslations("actions");
  const router = useRouter();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema) });
  const [serverError, setServerError] = useState("");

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
      router.push("/masuk/verifikasi");
    } catch {
      setServerError(t("failed"));
    }
  });

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-6 px-6 py-12">
      <div>
        <h1 className="text-2xl font-semibold">{t("title")}</h1>
        <p className="mt-2 text-sm text-neutral-600">{t("help")}</p>
      </div>
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <TextField
          id="phone"
          label={l("phone")}
          type="tel"
          inputMode="numeric"
          autoComplete="tel"
          placeholder="081234567890"
          error={errors.phone?.message ? l("phoneTooShort") : undefined}
          {...register("phone")}
        />
        {serverError ? <Notice>{serverError}</Notice> : null}
        <PrimaryButton type="submit" disabled={isSubmitting}>
          {isSubmitting ? a("sendingCode") : a("sendCode")}
        </PrimaryButton>
      </form>
      <p className="text-xs text-neutral-500">{t("demo")}</p>
    </main>
  );
}
