"use client";

import { useState } from "react";
import { Action } from "./action";
import { Notice } from "./ui";

interface Props {
  url: string;
  label: string;
  tone?: "primary" | "quiet" | "bare";
  body?: Record<string, unknown>;
  /** Optional asset shown before the label, e.g. a handshake for offering help. */
  icon?: string;
  onDone: () => void;
}

/** A POST that reports its own failure, so a screen never guesses. */
export function ActionButton({ url, label, tone = "primary", body, icon, onDone }: Props) {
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
    <div className="flex flex-col gap-1.5">
      <Action type="button" tone={tone} onClick={run} disabled={busy}>
        {icon ? (
          <span
            className="action-button-icon"
            style={{ backgroundImage: `url(${icon})` }}
            aria-hidden="true"
          />
        ) : null}
        {busy ? "Memproses" : label}
      </Action>
      {error ? <Notice>{error}</Notice> : null}
    </div>
  );
}
