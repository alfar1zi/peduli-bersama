"use client";

import { useRouter } from "next/navigation";
import { useSyncExternalStore, useState } from "react";

export default function VerifyPage() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const phone = useSyncExternalStore(subscribe, readPhone, readEmpty);
  const demoCode = useSyncExternalStore(subscribe, readDemoCode, readEmpty);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/auth/otp/verify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ phone, code }),
      });
      if (!response.ok) throw new Error("VERIFY_FAILED");
      router.push("/menunggu-persetujuan");
    } catch {
      setError("Kode salah atau sudah kedaluwarsa.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-6 px-6 py-12">
      <div>
        <h1 className="text-2xl font-semibold">Masukkan kode</h1>
        <p className="mt-2 text-sm text-neutral-600">Kode enam digit untuk {phone}.</p>
      </div>
      {demoCode ? (
        <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-900">
          Kode demo: <span className="font-mono font-semibold">{demoCode}</span>
        </p>
      ) : null}
      <form onSubmit={submit} className="flex flex-col gap-4">
        <label className="flex flex-col gap-2 text-sm font-medium">
          Kode akses
          <input
            type="text"
            inputMode="numeric"
            pattern="[0-9]{6}"
            maxLength={6}
            required
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))}
            className="rounded-md border border-neutral-300 px-3 py-2 text-base tracking-widest"
            placeholder="000000"
          />
        </label>
        {error ? <p role="alert" className="text-sm text-red-700">{error}</p> : null}
        <button
          type="submit"
          disabled={busy}
          className="rounded-md bg-teal-800 px-4 py-3 text-base font-semibold text-white disabled:opacity-60"
        >
          {busy ? "Memeriksa" : "Verifikasi"}
        </button>
      </form>
    </main>
  );
}

function subscribe() {
  return () => {};
}

function readPhone() {
  return sessionStorage.getItem("pb_phone") ?? "";
}

function readDemoCode() {
  return sessionStorage.getItem("pb_demo_code") ?? "";
}

function readEmpty() {
  return "";
}
