"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import useSWR from "swr";
import { z } from "zod";
import { Notice, PrimaryButton, TextField } from "@/components/ui";
import { fetcher, type MeResponse } from "@/lib/client/fetcher";

const schema = z.object({ phone: z.string().min(8, "Nomor telepon terlalu pendek") });
type Values = z.infer<typeof schema>;

export default function InvitesPage() {
  const me = useSWR<MeResponse>("/api/me", fetcher);
  const communityId = me.data?.communities.find((item) => item.status === "ACTIVE")?.id;
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { phone: "" } });

  const submit = handleSubmit(async (values) => {
    setError("");
    if (!communityId) return;
    const response = await fetch("/api/coordinator/invites", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...values, communityId }),
    });
    if (!response.ok) {
      setError("Undangan gagal dibuat.");
      return;
    }
    setDone(true);
  });

  return (
    <main className="mx-auto max-w-xl px-6 py-12">
      <h1 className="text-2xl font-semibold">Undang anggota</h1>
      <p className="mt-2 text-sm text-neutral-600">Nomor telepon disimpan sebagai hash. Tidak ada SMS yang dikirim.</p>
      {done ? <p className="mt-6 text-sm text-teal-800">Undangan dibuat.</p> : null}
      <form onSubmit={submit} className="mt-8 flex flex-col gap-4" noValidate>
        <TextField id="phone" label="Nomor telepon" type="tel" error={errors.phone?.message} {...register("phone")} />
        {error ? <Notice>{error}</Notice> : null}
        <PrimaryButton type="submit" disabled={isSubmitting}>Buat undangan</PrimaryButton>
      </form>
    </main>
  );
}
