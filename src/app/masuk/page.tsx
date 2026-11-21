"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export default function PhoneEntryPage() {
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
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
      setError("Nomor belum terdaftar atau terlalu banyak percobaan.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-6 px-6 py-12">
      <div>
        <h1 className="text-2xl font-semibold">Masuk ke PeduliBersama</h1>
        <p className="mt-2 text-sm text-neutral-600">
          Masukkan nomor telepon yang terdaftar di komunitas anda.
        </p>
      </div>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <label className="flex flex-col gap-2 text-sm font-medium">
          Nomor telepon
          <input
            type="tel"
            inputMode="numeric"
            autoComplete="tel"
            required
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            className="rounded-md border border-neutral-300 px-3 py-2 text-base"
            placeholder="081234567890"
          />
        </label>
        {error ? <p role="alert" className="text-sm text-red-700">{error}</p> : null}
        <button
          type="submit"
          disabled={busy}
          className="rounded-md bg-teal-800 px-4 py-3 text-base font-semibold text-white disabled:opacity-60"
        >
          {busy ? "Mengirim kode" : "Kirim kode"}
        </button>
      </form>
      <p className="text-xs text-neutral-500">
       Mode demo: kode tidak dikirim lewat SMS.
      </p>
    </main>
  );
}
