"use client";

import { zodResolver } from "@hookform/resolvers/zod";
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
      setServerError("Komunitas belum tersedia.");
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
      <h1 className="text-2xl font-semibold">Ajukan bantuan</h1>
      <p className="mt-2 text-sm text-neutral-600">
        Hanya koordinator yang melihat siapa anda dan catatan pribadi anda.
      </p>
      <form onSubmit={submit} className="mt-8 flex flex-col gap-5" noValidate>
        <fieldset className="flex flex-col gap-2">
          <legend className="text-sm font-medium">Jenis kebutuhan</legend>
          <select {...register("category")} className="rounded-md border border-neutral-300 px-3 py-2">
            <option value="STAPLE_FOOD">Bahan pokok</option>
            <option value="COOKED_MEAL">Makanan siap saji</option>
            <option value="BABY_OR_SPECIAL_FOOD">Makanan bayi atau khusus</option>
          </select>
        </fieldset>
        <div className="grid grid-cols-2 gap-4">
          <TextField
            id="householdSize"
            label="Jumlah orang"
            type="number"
            min={1}
            max={20}
            error={errors.householdSize?.message}
            {...register("householdSize", { valueAsNumber: true })}
          />
          <TextField
            id="days"
            label="Jumlah hari"
            type="number"
            min={1}
            max={30}
            error={errors.days?.message}
            {...register("days", { valueAsNumber: true })}
          />
        </div>
        <fieldset className="flex flex-col gap-2">
          <legend className="text-sm font-medium">Kebutuhan khusus</legend>
          {["SOFT_FOOD", "NO_SPICY", "EASY_TO_OPEN"].map((tag) => (
            <label key={tag} className="flex items-center gap-2 text-sm">
              <input type="checkbox" value={tag} {...register("fitTags")} />
              {tag.replaceAll("_", " ")}
            </label>
          ))}
        </fieldset>
        <fieldset className="flex flex-col gap-2">
          <legend className="text-sm font-medium">Kedaluwarsa</legend>
          {[
            ["NORMAL", "Biasa"],
            ["URGENT", "Mendesak hari ini"],
          ].map(([value, label]) => (
            <label key={value} className="flex items-center gap-2 text-sm">
              <input type="radio" value={value} {...register("urgency")} />
              {label}
            </label>
          ))}
        </fieldset>
        <fieldset className="flex flex-col gap-2">
          <legend className="text-sm font-medium">Cara menerima</legend>
          {[
            ["PICKUP_POINT", "Ambil di titik penyerahan"],
            ["DOOR_DELIVERY", "Diantar koordinator"],
          ].map(([value, label]) => (
            <label key={value} className="flex items-center gap-2 text-sm">
              <input type="radio" value={value} {...register("handoverMode")} />
              {label}
            </label>
          ))}
        </fieldset>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" {...register("assisted")} />
          Saya mengajukan untuk orang lain
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" {...register("consentRecorded")} />
          Persetujuan sudah tercatat
        </label>
        <TextField
          id="privateNote"
          label="Catatan untuk koordinator (opsional)"
          error={errors.privateNote?.message}
          {...register("privateNote")}
        />
        {serverError ? <Notice>{serverError}</Notice> : null}
        <PrimaryButton type="submit" disabled={isSubmitting}>
          Kirim permintaan
        </PrimaryButton>
      </form>
    </main>
  );
}
