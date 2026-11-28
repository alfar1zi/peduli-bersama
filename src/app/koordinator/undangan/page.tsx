"use client";

import Image from "next/image";
import { QRCodeSVG } from "qrcode.react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import useSWR from "swr";
import { Action } from "@/components/action";
import { Notice, TextField } from "@/components/ui";
import { fetcher, type MeResponse } from "@/lib/client/fetcher";

interface InviteStats {
  members: number;
  activity: { status: "JOINED" | "INVITED"; at: string }[];
}

function agoLabel(at: string, t: (key: string, values: Record<string, number>) => string) {
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(at).getTime()) / 60_000));
  if (minutes < 60) return t("minutesAgo", { count: minutes });
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return t("hoursAgo", { count: hours });
  return t("daysAgo", { count: Math.floor(hours / 24) });
}

/**
 * Inviting neighbours.
 *
 * The phone number is hashed and no SMS is sent, so this screen never shows a
 * name, a real link, or a QR token that does not exist in the database.
 */
export default function InvitesPage() {
  const t = useTranslations("pages.invites");
  const l = useTranslations("labels");
  const a = useTranslations("actions");
  const me = useSWR<MeResponse>("/api/me", fetcher);
  const communityId = me.data?.communities.find((item) => item.status === "ACTIVE")?.id;
  const stats = useSWR<InviteStats>(communityId ? `/api/coordinator/invites?communityId=${communityId}` : null, fetcher);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [inviteUrl, setInviteUrl] = useState("");
  const [expiresAt, setExpiresAt] = useState<number | null>(null);
  const [remaining, setRemaining] = useState(0);
  const [copied, setCopied] = useState(false);
  const [pending, setPending] = useState(false);
  const [phoneFormOpen, setPhoneFormOpen] = useState(false);

  useEffect(() => {
    if (!expiresAt) return;
    const tick = () => setRemaining(Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000)));
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [expiresAt]);

  async function createLink() {
    if (pending) return;
    setPending(true);
    setError("");
    try {
      if (!communityId) return;
      const response = await fetch("/api/coordinator/invites/link", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ communityId }),
      });
      if (!response.ok) {
        setError(t("failed"));
        return;
      }
      const body = (await response.json()) as { url: string; expiresAt: string };
      setInviteUrl(body.url);
      setExpiresAt(new Date(body.expiresAt).getTime());
      setCopied(false);
      await stats.mutate();
    } finally {
      setPending(false);
    }
  }

  async function copyLink() {
    if (!inviteUrl || !navigator.clipboard) return;
    await navigator.clipboard.writeText(inviteUrl);
    setCopied(true);
  }
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<{ phone: string }>({
    defaultValues: { phone: "" },
  });

  const submit = handleSubmit(async (values) => {
    setError("");
    if (!communityId) return;
    const response = await fetch("/api/coordinator/invites", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...values, communityId }),
    });
    if (!response.ok) {
      setError(t("failed"));
      return;
    }
    reset();
    setDone(true);
    await stats.mutate();
  });

  return (
    <main className="invites-page">
      

      <div className="invites-sheet">
        <section className="invites-hero">
          <div className="invites-hero-copy">
            <h1>{t("pageTitle")}</h1>
            <p>{t("pageSubtitle")}</p>
          </div>
          <Image src="/brand/invite-hero.png" alt="" width={377} height={213} priority />
        </section>

        <section className="invites-card invite-link-card">
          <div className="invites-card-head compact">
            <span className="invites-card-icon link" aria-hidden="true" />
            <div>
              <h2>{t("linkTitle")}</h2>
              <p>{t("linkHelp")}</p>
            </div>
          </div>
          {inviteUrl ? (
            <div className="invite-link-body">
              <div className="invite-qr"><QRCodeSVG value={inviteUrl} size={132} fgColor="#132a1c" /></div>
              <p className="invite-link-url">{inviteUrl}</p>
              <p className="invite-countdown">
                {t("expiresIn")} {String(Math.floor(remaining / 60)).padStart(2, "0")}:
                {String(remaining % 60).padStart(2, "0")}
              </p>
              <button type="button" className="invite-copy" onClick={() => void copyLink()} disabled={remaining === 0}>
                {copied ? t("copied") : t("copy")}
              </button>
            </div>
          ) : (
            <button type="button" className="invite-generate" onClick={() => void createLink()} disabled={!communityId || pending}>
              {t("createLink")}
            </button>
          )}
        </section>

        <details className="invites-card invites-phone-details" open={phoneFormOpen}>
          <summary className="invites-phone-summary" onClick={() => setPhoneFormOpen((value) => !value)}>
            {t("inviteTitle")}
          </summary>
          <p className="invites-muted">{t("inviteHelp")}</p>
          <form onSubmit={submit} className="invites-form" noValidate>
            <TextField
              id="phone"
              label={l("phone")}
              type="tel"
              inputMode="tel"
              placeholder={t("phonePlaceholder")}
              error={errors.phone?.message ? l("phoneTooShort") : undefined}
              {...register("phone", { required: true })}
            />
            {error ? <Notice>{error}</Notice> : null}
            {done ? <p role="status" className="invites-done">{t("done")}</p> : null}
            <Action type="submit" tone="quiet" size="lg" disabled={isSubmitting}>{a("createInvite")}</Action>
          </form>
        </details>

        <section className="invites-members">
          <span className="invites-members-icon" aria-hidden="true" />
          <div>
            <span className="invites-members-label">{t("membersTitle")}</span>
            <div className="invites-members-count">
              <strong>{stats.data?.members ?? "-"}</strong>
              <span>{t("membersUnit")}</span>
            </div>
          </div>
        </section>

        <section className="invites-card">
          <div className="invites-card-head compact">
            <span className="invites-card-icon clock" aria-hidden="true" />
            <h2>{t("activityTitle")}</h2>
          </div>
          {!stats.data?.activity.length ? (
            <p className="invites-muted">{t("noActivity")}</p>
          ) : (
            <ul className="invites-activity">
              {stats.data.activity.map((item, index) => (
                <li key={`${item.status}-${index}`}>
                  <Image src="/brand/icon-warga.png" alt="" width={38} height={38} className="invites-avatar" />
                  <span className="invites-activity-copy">
                    <time>{agoLabel(item.at, t as never)}</time>
                  </span>
                  <span className={`invites-status ${item.status === "JOINED" ? "joined" : "invited"}`}>
                    {item.status === "JOINED" ? t("joined") : t("invited")}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </main>
  );
}
