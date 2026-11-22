"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useForm } from "react-hook-form";
import useSWR from "swr";
import { z } from "zod";
import { Notice, PrimaryButton, TextField } from "@/components/ui";
import { fetcher, type MeResponse } from "@/lib/client/fetcher";

const schema = z.object({
  body: z.string().min(1, "tooShort").max(500),
  locationHint: z.string().max(120),
});
type Values = z.infer<typeof schema>;

export default function TipPage() {
  const t = useTranslations("pages.tips");
  const l = useTranslations("labels");
  const a = useTranslations("actions");
  const me = useSWR<MeResponse>("/api/me", fetcher);
  const communityId = me.data?.communities.find((item) => item.status === "ACTIVE")?.id;
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { body: "", locationHint: "" } });

  const submit = handleSubmit(async (values) => {
    setError("");
    if (!communityId) return;
    const response = await fetch("/api/tips", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...values, communityId }),
    });
    if (!response.ok) { setError(t("failed")); return; }
    setDone(true);
  });

  return (
    <main className="mx-auto max-w-xl px-6 py-12">
      <h1 className="text-2xl font-semibold">{t("title")}</h1>
      <p className="mt-2 text-sm text-neutral-600">{t("privacy")}</p>
      {done ? <p className="mt-6 text-sm text-teal-800">{t("done")}</p> : null}
      <form onSubmit={submit} className="mt-8 flex flex-col gap-4" noValidate>
        <TextField id="body" label={l("tipBody")} error={errors.body?.message ? t("tooShort") : undefined} {...register("body")} />
        <TextField id="locationHint" label={l("locationHint")} {...register("locationHint")} />
        {error ? <Notice>{error}</Notice> : null}
        <PrimaryButton type="submit" disabled={isSubmitting}>{a("sendTip")}</PrimaryButton>
      </form>
    </main>
  );
}
