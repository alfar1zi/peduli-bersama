"use client";

import {
  Bars3Icon,
  ChevronDownIcon,
  BellIcon,
  ClipboardDocumentListIcon,
  HandRaisedIcon,
  PlusCircleIcon,
  QueueListIcon,
  XMarkIcon,
} from "@heroicons/react/24/outline";
import { signOut } from "next-auth/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useState } from "react";
import useSWR from "swr";
import { coordinatorNavHrefs, memberNavHrefs } from "@/i18n/ui";
import { fetcher, type MeResponse } from "@/lib/client/fetcher";

const memberKeys = ["needs", "newRequest", "myRequests", "myHelp", "tips", "offers", "notifications"] as const;
const coordinatorKeys = ["queue", "metrics", "residentTips", "invites"] as const;

// Four destinations fit a 360 px tab bar with 44 px targets. Everything else,
// plus the account actions, lives behind the menu.
const TAB_ICONS = [ClipboardDocumentListIcon, PlusCircleIcon, HandRaisedIcon, BellIcon];

function linkClass(active: boolean): string {
  return active
    ? "font-semibold text-teal-900 underline underline-offset-4"
    : "text-neutral-700 hover:text-teal-800";
}

export function AppNav() {
  const pathname = usePathname();
  const t = useTranslations("nav");
  const me = useSWR<MeResponse>("/api/me", fetcher);
  const [menuOpenFor, setMenuOpenFor] = useState<string | null>(null);
  const communities = me.data?.communities ?? [];
  const hasActiveMembership = communities.some((item) => item.status === "ACTIVE");
  const isCoordinator = communities.some(
    (item) => item.status === "ACTIVE" && item.role === "COORDINATOR",
  );

  const memberLinks = memberNavHrefs.map((href, index) => ({ href, label: t(memberKeys[index]) }));
  const coordinatorLinks = coordinatorNavHrefs.map((href, index) => ({
    href,
    label: t(coordinatorKeys[index]),
  }));
  const allLinks = hasActiveMembership ? [...memberLinks, ...(isCoordinator ? coordinatorLinks : [])] : [];
  const tabLinks = allLinks.slice(0, TAB_ICONS.length);

  // The menu belongs to one route: navigating anywhere closes it, with no
  // effect and no second render.
  const menuOpen = menuOpenFor === pathname;
  const closeMenu = useCallback(() => setMenuOpenFor(null), []);

  useEffect(() => {
    if (!menuOpen) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") closeMenu();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen, closeMenu]);

  return (
    <>
      <header className="border-b border-neutral-200 bg-white">
        <nav
          aria-label={t("main")}
          className="mx-auto flex max-w-7xl items-center gap-x-5 gap-y-1 px-4 py-1 lg:flex-wrap lg:gap-x-4 lg:px-6 lg:py-2"
        >
          <Link
            href="/"
            className={`${linkClass(pathname === "/")} inline-flex min-h-11 items-center`}
          >
            PeduliBersama
          </Link>

          {/* Wide screens: the destinations a member opens daily, inline.
              Coordinator destinations sit in one labelled disclosure, because
              twelve flat links need about 1410 px and cannot share a row. */}
          <ul className="hidden min-w-0 items-center gap-x-4 lg:flex">
            {memberLinks.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  aria-current={pathname === link.href ? "page" : undefined}
                  className={`${linkClass(pathname === link.href)} inline-flex min-h-11 items-center whitespace-nowrap`}
                >
                  {link.label}
                </Link>
              </li>
            ))}
            {isCoordinator ? (
              <li className="relative">
                <details className="group">
                  <summary
                    className={`inline-flex min-h-11 cursor-pointer list-none items-center gap-1 whitespace-nowrap ${
                      coordinatorLinks.some((link) => link.href === pathname)
                        ? "font-semibold text-teal-900"
                        : "text-neutral-700 hover:text-teal-800"
                    }`}
                  >
                    {t("coordinator")}
                    <ChevronDownIcon aria-hidden="true" className="size-4" />
                  </summary>
                  <ul className="absolute z-40 mt-1 w-56 rounded-lg border border-neutral-300 bg-white py-1 shadow-lg">
                    {coordinatorLinks.map((link) => (
                      <li key={link.href}>
                        <Link
                          href={link.href}
                          aria-current={pathname === link.href ? "page" : undefined}
                          className={`${linkClass(pathname === link.href)} flex min-h-11 items-center px-3`}
                        >
                          {link.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </details>
              </li>
            ) : null}
          </ul>

          {me.data ? (
            <div className="ml-auto hidden items-center gap-3 lg:flex">
              <span className="max-w-32 truncate text-neutral-600">{me.data.user.displayName}</span>
              <button
                type="button"
                onClick={() => void signOut({ callbackUrl: "/" })}
                className="inline-flex min-h-11 items-center rounded border border-neutral-300 px-3 font-medium hover:bg-neutral-50"
              >
                {t("logout")}
              </button>
            </div>
          ) : (
            <Link
              href="/masuk"
              className={`ml-auto ${linkClass(pathname === "/masuk")} inline-flex min-h-11 items-center`}
            >
              {t("login")}
            </Link>
          )}

          {allLinks.length > 0 ? (
            <button
              type="button"
              aria-expanded={menuOpen}
              aria-controls="app-menu"
              onClick={() => setMenuOpenFor(menuOpen ? null : pathname)}
              className="ml-auto inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-md border border-neutral-300 px-3 font-medium lg:hidden"
            >
              {menuOpen ? (
                <XMarkIcon aria-hidden="true" className="size-5" />
              ) : (
                <Bars3Icon aria-hidden="true" className="size-5" />
              )}
              <span>{t("menu")}</span>
            </button>
          ) : null}
        </nav>

        {menuOpen ? (
          <div id="app-menu" className="border-t border-neutral-200 lg:hidden">
            <ul className="mx-auto flex max-w-6xl flex-col px-4 py-2 text-sm">
              {allLinks.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    aria-current={pathname === link.href ? "page" : undefined}
                    className={`${linkClass(pathname === link.href)} flex min-h-11 items-center`}
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
              {me.data ? (
                <li className="flex min-h-11 items-center justify-between gap-3">
                  <span className="max-w-32 truncate text-neutral-600">{me.data.user.displayName}</span>
                  <button
                    type="button"
                    onClick={() => void signOut({ callbackUrl: "/" })}
                    className="inline-flex min-h-11 items-center rounded border border-neutral-300 px-3 font-medium hover:bg-neutral-50"
                  >
                    {t("logout")}
                  </button>
                </li>
              ) : null}
            </ul>
          </div>
        ) : null}
      </header>

      {/* Phone tab bar. The layout reserves its height through --tabbar-h, so no
          page content can hide behind it. */}
      {tabLinks.length > 0 ? (
        <nav
          aria-label={t("primary")}
          className="fixed inset-x-0 bottom-0 z-30 border-t border-neutral-200 bg-white pb-[env(safe-area-inset-bottom)] lg:hidden"
        >
          <ul className="mx-auto flex max-w-md items-stretch justify-around">
            {tabLinks.map((link, index) => {
              const Icon = TAB_ICONS[index] ?? QueueListIcon;
              const active = pathname === link.href;
              return (
                <li key={link.href} className="flex-1">
                  <Link
                    href={link.href}
                    aria-current={active ? "page" : undefined}
                    className={[
                      "flex min-h-14 flex-col items-center justify-center gap-1 px-0.5 py-1.5 text-[11px] leading-tight",
                      active ? "font-semibold text-teal-900" : "text-neutral-600",
                    ].join(" ")}
                  >
                    <Icon aria-hidden="true" className="size-6" />
                    <span className="w-full text-center">{link.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      ) : null}
    </>
  );
}
