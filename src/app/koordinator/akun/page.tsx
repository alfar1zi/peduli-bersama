"use client";

import { signOut } from "next-auth/react";
import { FlowBack } from "@/components/flow-back";
import Link from "next/link";
import { useTranslations } from "next-intl";
import useSWR from "swr";
import { useState } from "react";
import { fetcher, type MeResponse } from "@/lib/client/fetcher";

const LINKS = [
  { href: "/akun", key: "account" },
  { href: "/koordinator/antrian", key: "queue" },
  { href: "/koordinator/metrik", key: "metrics" },
  { href: "/koordinator/tips", key: "residentTips" },
  { href: "/koordinator/undangan", key: "invites" },
] as const;

const POSITION_LABEL: Record<string, string> = {
  KETUA_RT: "Ketua RT",
  KETUA_RW: "Ketua RW",
  SATPAM: "Satpam / keamanan",
  PENGURUS: "Pengurus komunitas",
  LAINNYA: "Lainnya",
};

export default function CoordinatorAccountPage() {
  const t = useTranslations("nav");
  const positions = useTranslations("pages.coordinatorApply.positions");
  const me = useSWR<MeResponse>("/api/me", fetcher);
  const [confirmLogout, setConfirmLogout] = useState(false);
  const active = (me.data?.communities ?? []).filter((item) => item.status === "ACTIVE");
  const community = active.find((item) => item.role === "COORDINATOR");

  return (
    <main className="account-page">
      <header className="flow-header"><div className="flow-header-row"><FlowBack fallback="/dashboard" /><div><h1>{t("account")}</h1><p>{t("coordinatorAccountHint")}</p></div></div></header>
      <div className="flow-body">
        {me.data ? (
          <>
            <section className="flow-card account-profile">
              <span className="account-avatar coordinator" aria-hidden="true" />
              <div>
                <strong>{me.data.user.displayName}</strong>
                <p>{POSITION_LABEL[me.data.user.position ?? ""] ? positions(me.data.user.position as keyof typeof POSITION_LABEL) : t("coordinator")}</p>
                <p className="account-community">{community?.name}</p>
              </div>
            </section>
            <nav aria-label={t("menu")} className="account-nav">
              {LINKS.map((link) => (
                <Link key={link.href} href={link.href} className="account-nav-item">
                  <span>{t(link.key)}</span><i aria-hidden="true" />
                </Link>
              ))}
            </nav>
            {confirmLogout ? (
              <div className="account-logout-confirm" role="alertdialog" aria-label={t("logoutConfirmTitle")}>
                <strong>{t("logoutConfirmTitle")}</strong>
                <div className="account-logout-actions">
                  <button type="button" className="flow-action destructive" onClick={() => void signOut({ callbackUrl: "/" })}>
                    {t("logoutYes")}
                  </button>
                  <button type="button" className="flow-action ghost" onClick={() => setConfirmLogout(false)}>
                    {t("logoutNo")}
                  </button>
                </div>
              </div>
            ) : (
              <button type="button" className="flow-action destructive account-logout" onClick={() => setConfirmLogout(true)}>
                {t("logout")}
              </button>
            )}
          </>
        ) : null}
      </div>
    </main>
  );
}
