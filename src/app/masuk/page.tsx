"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Notice, PrimaryButton, TextField } from "@/components/ui";

const schema = z.object({
  phone: z.string().min(8, "Nomor telepon terlalu pendek"),
});

type Values = z.infer<typeof schema>;

export default function PhoneEntryPage() {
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
      setServerError("Nomor belum terdaftar atau terlalu banyak percobaan.");
    }
  });

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-6 px-6 py-12">
      <div>
        <h1 className="text-2xl font-semibold">Masuk ke PeduliBersama</h1>
        <p className="mt-2 text-sm text-neutral-600">
          Masukkan nomor telepon yang terdaftar di komunitas anda.
        </p>
      </div>
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        <TextField
          id="phone"
          label="Nomor telepon"
          type="tel"
          inputMode="numeric"
          autoComplete="tel"
          placeholder="081234567890"
          error={errors.phone?.message}
          {...register("phone")}
        />
        {serverError ? <Notice>{serverError}</Notice> : null}
        <PrimaryButton type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Mengirim kode" : "Kirim kode"}
        </PrimaryButton>
      </form>
      <p className="text-xs text-neutral-500">Mode demo: kode tidak dikirim lewat SMS.</p>
    </main>
  );
}
