"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import useSWR from "swr";
import { z } from "zod";
import { Notice, PrimaryButton, TextField } from "@/components/ui";
import { fetcher, type MeResponse } from "@/lib/client/fetcher";

const schema = z.object({
  body: z.string().min(1, "Tulis sesuatu").max(500),
  locationHint: z.string().max(120),
});
type Values = z.infer<typeof schema>;

export default function TipPage() {
  const me = useSWR<MeResponse>("/api/me", fetcher);
  const communityId = me.data?.communities.find((item) => item.status === "ACTIVE")?.id;
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { body: "", locationHint: "" },
  });

  const submit = handleSubmit(async (values) => {
    setError("");
    if (!communityId) return;
    const response = await fetch("/api/tips", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...values, communityId }),
    });
    if (!response.ok) {
      setError("Gagal mengirim.");
      return;
    }
    setDone(true);
  });

  return (
    <main className="mx-auto max-w-xl px-6 py-12">
      <h1 className="text-2xl font-semibold">Laporan privat</h1>
      <p className="mt-2 text-sm text-neutral-600">
        Hanya koordinator yang melihat laporan ini. Tidak ada kartu umum yang dibuat.
      </p>
      {done ? <p className="mt-6 text-sm text-teal-800">Laporan terkirim.</p> : null}
      <form onSubmit={submit} className="mt-8 flex flex-col gap-4" noValidate>
        <TextField id="body" label="Apa yang anda lihat?" error={errors.body?.message} {...register("body")} />
        <TextField id="locationHint" label="Petunjuk lokasi (opsional)" error={errors.locationHint?.message} {...register("locationHint")} />
        {error ? <Notice>{error}</Notice> : null}
        <PrimaryButton type="submit" disabled={isSubmitting}>Kirim laporan</PrimaryButton>
      </form>
    </main>
  );
}
