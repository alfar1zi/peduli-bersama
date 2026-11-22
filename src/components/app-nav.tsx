"use client";

import { signOut } from "next-auth/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import useSWR from "swr";
import { coordinatorNavHrefs, memberNavHrefs } from "@/i18n/ui";
import { fetcher, type MeResponse } from "@/lib/client/fetcher";

function linkClass(active: boolean): string {
  return active
    ? "font-semibold text-teal-900 underline underline-offset-4"
    : "text-neutral-700 hover:text-teal-800";
}

export function AppNav() {
  const pathname = usePathname();
  const t = useTranslations("nav");
  const me = useSWR<MeResponse>("/api/me", fetcher);
  const communities = me.data?.communities ?? [];
  const hasActiveMembership = communities.some((item) => item.status === "ACTIVE");
  const isCoordinator = communities.some(
    (item) => item.status === "ACTIVE" && item.role === "COORDINATOR",
  );
  const links = hasActiveMembership
    ? [
        ...memberNavHrefs.map((href, index) => ({ href, label: t(["needs", "newRequest", "myRequests", "myHelp", "tips", "offers", "notifications"][index]) })),
        ...(isCoordinator
          ? coordinatorNavHrefs.map((href, index) => ({ href, label: t(["queue", "metrics", "residentTips", "invites"][index]) }))
          : []),
      ]
    : [];

  return (
    <header className="border-b border-neutral-200 bg-white">
      <nav
        aria-label={t("main")}
        className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-5 gap-y-2 px-6 py-3 text-sm"
      >
        <Link href="/" className={linkClass(pathname === "/")}>
          PeduliBersama
        </Link>
        {links.map((link) => (
          <Link key={link.href} href={link.href} aria-current={pathname === link.href ? "page" : undefined} className={linkClass(pathname === link.href)}>
            {link.label}
          </Link>
        ))}
        {me.data ? (
          <div className="ml-auto flex items-center gap-3">
            <span className="text-neutral-600">{me.data.user.displayName}</span>
            <button
              type="button"
              onClick={() => void signOut({ callbackUrl: "/" })}
              className="rounded border border-neutral-300 px-3 py-1.5 font-medium hover:bg-neutral-50"
            >
              {t("logout")}
            </button>
          </div>
        ) : (
          <Link href="/masuk" className={`ml-auto ${linkClass(pathname === "/masuk")}`}>
            {t("login")}
          </Link>
        )}
      </nav>
    </header>
  );
}
