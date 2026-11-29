"use client";

import Link from "next/link";
import useSWR from "swr";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { fetcher, type MeResponse } from "@/lib/client/fetcher";
import { isAdminRoute, isFullScreenRoute, isOnRampRoute } from "@/lib/routes";

// Every tab carries a solid and an outline of the same glyph. CSS picks the
// pair, so the active switch is paint only. Coordinator tabs differ: their work
// is the queue and the metrics, not a resident's browse and offer flow.
const HOME_ICON = {
  solid: (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
      <path d="M11.47 3.84a.75.75 0 011.06 0l8.69 8.69a.75.75 0 101.06-1.06l-8.689-8.69a2.25 2.25 0 00-3.182 0l-8.69 8.69a.75.75 0 001.061 1.06l8.69-8.69z" />
      <path d="M12 5.432l8.159 8.159c.03.03.06.058.091.086v6.198c0 1.035-.84 1.875-1.875 1.875H15a.75.75 0 01-.75-.75v-4.5a.75.75 0 00-.75-.75h-3a.75.75 0 00-.75.75V21a.75.75 0 01-.75.75H5.625a1.875 1.875 0 01-1.875-1.875v-6.198a2.29 2.29 0 00.091-.086L12 5.43z" />
    </svg>
  ),
  outline: (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 10.5L12 3l9 7.5" />
      <path d="M5 9.5V19a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9.5" />
      <path d="M9.5 21v-6a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v6" />
    </svg>
  ),
};

const QUEUE_ICON = {
  solid: (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 4h6a2 2 0 0 1 2 2v1h1a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1V6a2 2 0 0 1 2-2Z" />
      <path d="M9 7V5h6v2" />
      <path d="m8.5 13 2 2 4-4" />
    </svg>
  ),
  outline: (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 4h6a2 2 0 0 1 2 2v1h1a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1V6a2 2 0 0 1 2-2Z" />
      <path d="M9 7V5h6v2" />
      <path d="m9 13 2 2 4-4" />
    </svg>
  ),
};

const METRICS_ICON = {
  solid: (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
      <rect x="3" y="12" width="4" height="9" rx="1" />
      <rect x="10" y="7" width="4" height="14" rx="1" />
      <rect x="17" y="3" width="4" height="18" rx="1" />
    </svg>
  ),
  outline: (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="12" width="4" height="9" rx="1" />
      <rect x="10" y="7" width="4" height="14" rx="1" />
      <rect x="17" y="3" width="4" height="18" rx="1" />
    </svg>
  ),
};

const ACCOUNT_ICON = {
  solid: (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9Zm0 2.25c-4.42 0-8 2.46-8 5.5 0 .69.56 1.25 1.25 1.25h13.5c.69 0 1.25-.56 1.25-1.25 0-3.04-3.58-5.5-8-5.5Z" />
    </svg>
  ),
  outline: (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="8" r="4" />
      <path d="M4.5 19.5c0-3.3 3.36-5.5 7.5-5.5s7.5 2.2 7.5 5.5" />
    </svg>
  ),
};

const HAND_ICON = {
  solid: (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 2a3 3 0 0 1 3 3v5.5h1a2 2 0 0 1 2 2V19a3 3 0 0 1-3 3h-6a4 4 0 0 1-2.8-1.2L3 17.5a1.5 1.5 0 0 1 2.1-2.1L7 17.3V5a3 3 0 0 1 5-2.2Z" />
    </svg>
  ),
  outline: (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M8 13V5a2 2 0 0 1 4 0v6" /><path d="M12 11V6a2 2 0 0 1 4 0v7" />
      <path d="M16 12a2 2 0 0 1 4 0v5a6 6 0 0 1-6 6h-2a6 6 0 0 1-4.2-1.7L4 17.6a1.5 1.5 0 0 1 2.1-2.1L8 17.4" />
    </svg>
  ),
};

const BASKET_ICON = {
  solid: (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
      <path d="M3 9h18l-1.6 7.8A3 3 0 0 1 16.5 19.5h-9a3 3 0 0 1-2.9-2.7L3 9Zm3.5-5.5a1 1 0 0 1 1 1V7h11V4.5a1 1 0 1 1 2 0V7h1.5a1 1 0 0 1 0 2H2.5a1 1 0 0 1 0-2H4V4.5a1 1 0 0 1 2.5 0Z" />
    </svg>
  ),
  outline: (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 9h16l-1.6 7.8A3 3 0 0 1 15.5 19.5h-7A3 3 0 0 1 5.6 16.8L4 9Z" />
      <path d="M8 9 5.5 4M16 9l2.5-5" />
    </svg>
  ),
};

const RESIDENT_TABS = [
  { href: "/dashboard", key: "home", icon: HOME_ICON },
  { href: "/butuh", key: "ask", icon: HAND_ICON },
  { href: "/penawaran", key: "offers", icon: BASKET_ICON },
  { href: "/akun", key: "account", icon: ACCOUNT_ICON },
] as const;

const COORDINATOR_TABS = [
  { href: "/dashboard", key: "home", icon: HOME_ICON },
  { href: "/koordinator/antrian", key: "queue", icon: QUEUE_ICON },
  { href: "/koordinator/metrik", key: "metrics", icon: METRICS_ICON },
  { href: "/akun", key: "account", icon: ACCOUNT_ICON },
] as const;

/**
 * The four destinations, printed as one strip at the bottom of the phone.
 * The current one sits in a soft green pill with a solid icon.
 */
export function AppNav() {
  const pathname = usePathname();
  const t = useTranslations("nav");
  const me = useSWR<MeResponse>("/api/me", fetcher);
  if (isOnRampRoute(pathname) || isFullScreenRoute(pathname) || isAdminRoute(pathname)) return null;
  // Do not paint the resident tabs for a coordinator for even one frame.
  if (!me.data) return null;

  const isCoordinator = me.data?.communities.some(
    (item) => item.status === "ACTIVE" && item.role === "COORDINATOR",
  ) ?? false;
  const tabs = isCoordinator ? COORDINATOR_TABS : RESIDENT_TABS;

  return (
    <nav aria-label={t("primary")} className="bottom-navbar">
      <ul className="bottom-navbar-grid">
        {tabs.map((tab) => {
          const active = pathname === tab.href;
          return (
            <li key={tab.href} className="contents">
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={`nav-tab${active ? " active" : ""}`}
              >
                <span aria-hidden="true" className="nav-icon">
                  <span className="icon-solid">{tab.icon.solid}</span>
                  <span className="icon-outline">{tab.icon.outline}</span>
                </span>
                <span>{t(tab.key)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
