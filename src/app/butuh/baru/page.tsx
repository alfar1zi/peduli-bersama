"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import useSWR from "swr";
import { z } from "zod";
import { Notice, PrimaryButton, TextField } from "@/components/ui";
import { fetcher, type MeResponse } from "@/lib/client/fetcher";

const schema = z.object({
  category: z.enum(["STAPLE_FOOD", "COOKED_MEAL", "BABY_OR_SPECIAL_FOOD"]),
  householdSize: z.number().int().min(1).max(20),
  days: z.number().int().min(1).max(30),
  fitTags: z.array(z.string()).max(3),
  urgency: z.enum(["NORMAL", "URGENT"]),
  handoverMode: z.enum(["PICKUP_POINT", "DOOR_DELIVERY"]),
  privateNote: z.string().max(500),
  assisted: z.boolean(),
  consentRecorded: z.boolean(),
});

type Values = z.infer<typeof schema>;

export default function NewRequestPage() {
  const t = useTranslations("pages.newRequest");
  const l = useTranslations("labels");
  const a = useTranslations("actions");
  const cat = useTranslations("categories");
  const tags = useTranslations("fitTags");
  const urg = useTranslations("urgency");
  const hand = useTranslations("handover");
  const router = useRouter();
  const me = useSWR<MeResponse>("/api/me", fetcher);
  const communityId = me.data?.communities.find((item) => item.status === "ACTIVE")?.id;
  const [serverError, setServerError] = useState("");
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      category: "STAPLE_FOOD",
      householdSize: 1,
      days: 1,
      fitTags: [],
      urgency: "NORMAL",
      handoverMode: "PICKUP_POINT",
      privateNote: "",
      assisted: false,
      consentRecorded: false,
    },
  });
  const submit = handleSubmit(async (values) => {
    setServerError("");
    if (!communityId) {
      setServerError(t("noCommunity"));
      return;
    }
    try {
      const response = await fetch("/api/needs", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...values, communityId }),
      });
      if (!response.ok) {
        const body = (await response.json()) as { error?: string };
        throw new Error(body.error ?? "REQUEST_FAILED");
      }
      router.push("/butuh");
    } catch (error) {
      setServerError(error instanceof Error ? error.message : "REQUEST_FAILED");
    }
  });

  return (
    <main className="mx-auto max-w-xl px-6 py-12">
      <h1 className="text-2xl font-semibold">{t("title")}</h1>
      <p className="mt-2 text-sm text-neutral-600">
        {t("privacy")}
      </p>
      <form onSubmit={submit} className="mt-8 flex flex-col gap-5" noValidate>
        <fieldset className="flex flex-col gap-2">
          <legend className="text-sm font-medium">{l("category")}</legend>
          <select aria-label={l("category")} {...register("category")} className="rounded-md border border-neutral-300 px-3 py-2">
            <option value="STAPLE_FOOD">{cat("STAPLE_FOOD")}</option>
            <option value="COOKED_MEAL">{cat("COOKED_MEAL")}</option>
            <option value="BABY_OR_SPECIAL_FOOD">{cat("BABY_OR_SPECIAL_FOOD")}</option>
          </select>
        </fieldset>
        <div className="grid grid-cols-2 gap-4">
          <TextField
            id="householdSize"
            label={l("householdSize")}
            type="number"
            min={1}
            max={20}
            error={errors.householdSize?.message}
            {...register("householdSize", { valueAsNumber: true })}
          />
          <TextField
            id="days"
            label={l("days")}
            type="number"
            min={1}
            max={30}
            error={errors.days?.message}
            {...register("days", { valueAsNumber: true })}
          />
        </div>
        <fieldset className="flex flex-col gap-2">
          <legend className="text-sm font-medium">{l("fitTags")}</legend>
          {["SOFT_FOOD", "NO_SPICY", "EASY_TO_OPEN"].map((tag) => (
            <label key={tag} className="flex items-center gap-2 text-sm">
              <input type="checkbox" value={tag} {...register("fitTags")} />
              {tags(tag)}
            </label>
          ))}
        </fieldset>
        <fieldset className="flex flex-col gap-2">
          <legend className="text-sm font-medium">{l("urgency")}</legend>
          {[
            ["NORMAL", urg("NORMAL")],
            ["URGENT", urg("URGENT")],
          ].map(([value, label]) => (
            <label key={value} className="flex items-center gap-2 text-sm">
              <input type="radio" value={value} {...register("urgency")} />
              {label}
            </label>
          ))}
        </fieldset>
        <fieldset className="flex flex-col gap-2">
          <legend className="text-sm font-medium">{l("handover")}</legend>
          {[
            ["PICKUP_POINT", hand("PICKUP_POINT")],
            ["DOOR_DELIVERY", hand("DOOR_DELIVERY")],
          ].map(([value, label]) => (
            <label key={value} className="flex items-center gap-2 text-sm">
              <input type="radio" value={value} {...register("handoverMode")} />
              {label}
            </label>
          ))}
        </fieldset>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" {...register("assisted")} />
          {t("assisted")}
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" {...register("consentRecorded")} />
          {t("consent")}
        </label>
        <TextField
          id="privateNote"
          label={l("privateNote")}
          error={errors.privateNote?.message}
          {...register("privateNote")}
        />
        {serverError ? <Notice>{serverError}</Notice> : null}
        <PrimaryButton type="submit" disabled={isSubmitting}>
          {a("submitRequest")}
        </PrimaryButton>
      </form>
    </main>
  );
}
