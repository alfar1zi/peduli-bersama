"use client";

import { signOut } from "next-auth/react";
import Link from "next/link";
import { FlowBack } from "@/components/flow-back";
import { useTranslations } from "next-intl";
import useSWR from "swr";
import { useEffect, useState } from "react";
import { fetcher, type MeResponse } from "@/lib/client/fetcher";

const MEMBER_LINKS = [
  { href: "/permintaan-saya", key: "myRequests" },
  { href: "/butuh", key: "needs" },
  { href: "/bantuan-saya", key: "myHelp" },
  { href: "/tips", key: "tips" },
  { href: "/notifikasi", key: "notifications" },
] as const;

const COORDINATOR_LINKS = [
  { href: "/koordinator/akun", key: "coordinatorAccount" },
  { href: "/koordinator/antrian", key: "queue" },
  { href: "/koordinator/metrik", key: "metrics" },
  { href: "/koordinator/tips", key: "residentTips" },
  { href: "/koordinator/undangan", key: "invites" },
] as const;

export default function AccountPage() {
  const t = useTranslations("nav");
  const pos = useTranslations("pages.coordinatorApply.positions");
  const positionLabel = (value?: string | null): string => {
    if (!value) return t("coordinator");
    const known = ["KETUA_RT", "KETUA_RW", "SATPAM", "PENGURUS", "LAINNYA"];
    return known.includes(value) ? pos(value as "KETUA_RT") : t("coordinator");
  };
  const me = useSWR<MeResponse>("/api/me", fetcher);
  const [confirmLogout, setConfirmLogout] = useState(false);
  // Arriving from a long detail page can preserve its scroll position, which
  // parks the logout button underneath the fixed tab bar.
  useEffect(() => { window.scrollTo(0, 0); }, []);
  const active = (me.data?.communities ?? []).filter((item) => item.status === "ACTIVE");
  const community = active[0];
  const isCoordinator = active.some((item) => item.role === "COORDINATOR");

  return (
    <main className="account-page">
      <header className="flow-header"><div className="flow-header-row"><FlowBack fallback="/dashboard" /><div><h1>{t("account")}</h1><p>{t("accountHint")}</p></div></div></header>
      <div className="flow-body">
        {me.data ? (
          <>
            <section className="flow-card account-profile">
              <span className="account-avatar" aria-hidden="true" />
              <div>
                <strong>{me.data.user.displayName}</strong>
                <p>{isCoordinator ? positionLabel(me.data.user.position) : t("member")}</p>
                <p className="account-community">{community?.name}</p>
              </div>
            </section>

            <nav aria-label={t("menu")} className="account-nav">
              {[...MEMBER_LINKS, ...(isCoordinator ? COORDINATOR_LINKS : [])].map((link) => (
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
              <button
                type="button"
                className="flow-action destructive account-logout"
                onClick={() => setConfirmLogout(true)}
              >
                {t("logout")}
              </button>
            )}
          </>
        ) : null}
      </div>
    </main>
  );
}
