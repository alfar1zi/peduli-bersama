"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Action } from "@/components/action";
import { FlowBack } from "@/components/flow-back";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import useSWR from "swr";
import { z } from "zod";
import { Notice } from "@/components/ui";
import { fetcher, type MeResponse } from "@/lib/client/fetcher";

const schema = z.object({ body: z.string().min(10).max(500), locationHint: z.string().max(120) });
type Values = z.infer<typeof schema>;

export default function TipsPage() {
  const t = useTranslations("pages.tips");
  const me = useSWR<MeResponse>("/api/me", fetcher);
  const communityId = me.data?.communities.find((item) => item.status === "ACTIVE")?.id;
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const { register, handleSubmit, reset, control, formState: { errors, isSubmitting } } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { body: "", locationHint: "" },
  });
  const body = useWatch({ control, name: "body" }) ?? "";

  const submit = handleSubmit(async (values) => {
    if (submitting) return;
    setSubmitting(true);
    try {
      setError("");
      setDone(false);
      if (!communityId) return;
      const response = await fetch("/api/tips", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...values, communityId }),
      });
      if (!response.ok) { setError(t("failed")); return; }
      setDone(true);
      reset();
    } finally {
      setSubmitting(false);
    }
  });

  return (
    <main className="tips-page">
      <header className="flow-header"><div className="flow-header-row"><FlowBack fallback="/dashboard" /><div>
        <h1>{t("title")}</h1>
        <p>{t("subtitle")}</p>
      </div></div></header>
      <div className="flow-body">
        <form onSubmit={submit} className="flow-card tips-form" noValidate>
          {done ? <p role="status" className="tips-done">{t("done")}</p> : null}
          <div className="tips-field">
            <label htmlFor="body">{t("bodyLabel")}</label>
            <textarea id="body" maxLength={500} placeholder={t("bodyHint")} {...register("body")} />
            <span className="tips-counter">{body.length}/500</span>
            {errors.body ? <Notice>{t("tooShort")}</Notice> : null}
          </div>
          <div className="tips-field">
            <label htmlFor="locationHint">{t("locationLabel")}</label>
            <input id="locationHint" type="text" maxLength={120} {...register("locationHint")} />
          </div>
          {error ? <Notice>{error}</Notice> : null}
          <Action type="submit" tone="primary" size="lg" className="tips-submit" disabled={isSubmitting}>{t("send")}</Action>
        </form>
      </div>
    </main>
  );
}
