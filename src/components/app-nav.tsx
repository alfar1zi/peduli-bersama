"use client";

import { ChartBar, ClipboardText, HandHeart, Handshake, House, UserCircle } from "@phosphor-icons/react";
import Link from "next/link";
import useSWR from "swr";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import type { ComponentType } from "react";
import { fetcher, type MeResponse } from "@/lib/client/fetcher";
import { isAdminRoute, isFullScreenRoute, isOnRampRoute } from "@/lib/routes";

// One glyph per tab. Phosphor's fill weight marks the active tab, the regular
// weight marks the rest, so the switch is a paint change only.
const pair = (Icon: ComponentType<{ size?: number; weight?: "fill" | "regular" }>) => ({
  solid: <Icon size={22} weight="fill" />,
  outline: <Icon size={22} weight="regular" />,
});

const HOME_ICON = pair(House);
const ASK_ICON = pair(HandHeart);
const OFFER_ICON = pair(Handshake);
const ACCOUNT_ICON = pair(UserCircle);
const QUEUE_ICON = pair(ClipboardText);
const METRICS_ICON = pair(ChartBar);

const RESIDENT_TABS = [
  { href: "/dashboard", key: "home", icon: HOME_ICON },
  { href: "/butuh", key: "ask", icon: ASK_ICON },
  { href: "/penawaran", key: "offers", icon: OFFER_ICON },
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
