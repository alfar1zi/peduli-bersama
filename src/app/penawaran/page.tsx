"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import useSWR from "swr";
import { z } from "zod";
import { PrimaryButton, TextField } from "@/components/ui";
import { fetcher, type MeResponse } from "@/lib/client/fetcher";

const schema = z.object({
  summary: z.string().min(1).max(200),
  quantityText: z.string().min(1).max(80),
  availableUntil: z.string().min(1),
  dropOffNote: z.string().max(200),
});
type Values = z.infer<typeof schema>;

interface Offer {
  id: string;
  summary: string;
  quantityText: string;
  availableUntil: string;
  dropOffNote: string | null;
}

export default function OffersPage() {
  const me = useSWR<MeResponse>("/api/me", fetcher);
  const communityId = me.data?.communities.find((item) => item.status === "ACTIVE")?.id;
  const offers = useSWR<{ items: Offer[] }>(
    communityId ? `/api/offers?communityId=${communityId}` : null,
    fetcher,
  );
  const {
    register,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { summary: "", quantityText: "", availableUntil: "", dropOffNote: "" },
  });

  const submit = handleSubmit(async (values) => {
    if (!communityId) return;
    await fetch("/api/offers", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        ...values,
        communityId,
        availableUntil: new Date(values.availableUntil).toISOString(),
      }),
    });
    await offers.mutate();
  });

  return (
    <main className="mx-auto max-w-2xl px-6 py-12">
      <h1 className="text-2xl font-semibold">Penawaran bantuan</h1>
      <form onSubmit={submit} className="mt-8 flex flex-col gap-4 rounded-lg border border-neutral-200 p-5">
        <TextField id="summary" label="Apa yang bisa anda berikan" {...register("summary")} />
        <TextField id="quantityText" label="Jumlah" {...register("quantityText")} />
        <TextField id="availableUntil" label="Berlaku sampai" type="datetime-local" {...register("availableUntil")} />
        <TextField id="dropOffNote" label="Catatan penyerahan" {...register("dropOffNote")} />
        <PrimaryButton type="submit" disabled={isSubmitting}>Tambah penawaran</PrimaryButton>
      </form>
      <ul className="mt-8 flex flex-col gap-4">
        {offers.data?.items.map((offer) => (
          <li key={offer.id} className="rounded-lg border border-neutral-200 bg-white p-5">
            <p className="font-semibold">{offer.summary}</p>
            <p className="mt-1 text-sm text-neutral-600">{offer.quantityText}</p>
          </li>
        ))}
      </ul>
    </main>
  );
}
