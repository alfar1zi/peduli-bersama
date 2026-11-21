"use client";

import { useState } from "react";
import { Notice, PrimaryButton } from "./ui";

interface Props {
  url: string;
  label: string;
  body?: Record<string, unknown>;
  onDone: () => void;
}

export function ActionButton({ url, label, body, onDone }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function run() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body ?? {}),
      });
      if (!response.ok) {
        const payload = (await response.json()) as { error?: string };
        throw new Error(payload.error ?? "ACTION_FAILED");
      }
      onDone();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "ACTION_FAILED");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <PrimaryButton type="button" onClick={run} disabled={busy}>
        {busy ? "Memproses" : label}
      </PrimaryButton>
      {error ? <Notice>{error}</Notice> : null}
    </div>
  );
}
