"use client";

import { BellIcon } from "@heroicons/react/24/outline";
import Image from "next/image";
import Link from "next/link";
import { useTranslations } from "next-intl";
import useSWR from "swr";
import { fetcher, type MeResponse } from "@/lib/client/fetcher";

interface Metrics {
  summary?: {
    waiting: number;
    active: number;
    offers: number;
    delivered: number;
  };
}

const ACTIONS = [
  { href: "/koordinator/antrian", key: "verify", tone: "green", icon: "/brand/coord-doc-verified.svg" },
  { href: "/penawaran", key: "offers", tone: "green", icon: "/brand/offer-box.svg" },
  { href: "/koordinator/cocokkan", key: "match", tone: "green", icon: "/brand/coord-swap.svg" },
  { href: "/koordinator/undangan", key: "invite", tone: "green", icon: "/brand/coord-users.svg" },
] as const;

const STATS = [
  { key: "waiting", tone: "amber", icon: "/brand/coord-kpi-clock.svg", field: "waiting" },
  { key: "active", tone: "green", icon: "/brand/coord-kpi-active.svg", field: "active" },
  { key: "offersCount", tone: "green", icon: "/brand/coord-kpi-offers.svg", field: "offers" },
  { key: "delivered", tone: "blue", icon: "/brand/coord-kpi-delivered.svg", field: "delivered" },
] as const;

/**
 * The coordinator's landing surface.
 *
 * Same hero as the resident dashboard so the two roles feel like one app, with
 * the greeting taken from the position recorded at approval. The four counts
 * are raised textured tiles: icon and label above the number, one fact each.
 */
export function CoordinatorDashboard() {
  const t = useTranslations("coordinatorHome");
  const home = useTranslations("home");
  const me = useSWR<MeResponse>("/api/me", fetcher);
  const communityId = me.data?.communities.find((item) => item.status === "ACTIVE")?.id;
  const metrics = useSWR<Metrics>(communityId ? `/api/metrics?communityId=${communityId}` : null, fetcher);
  const s = metrics.data?.summary;

  const position = me.data?.user.position;
  const ROLE_LABEL: Record<string, string> = {
    KETUA_RT: t("roleKETUA_RT"),
    KETUA_RW: t("roleKETUA_RW"),
    SATPAM: t("roleSATPAM"),
    PENGURUS: t("rolePENGURUS"),
    LAINNYA: t("roleLAINNYA"),
  };
  const greeting = position
    ? home("greetingRole", { role: ROLE_LABEL[position] ?? t("roleLAINNYA") })
    : home("greetingCoordinator");

  return (
    <main className="coord-page">
      <header className="dash-hero coord-hero">
        <Image
          src="/brand/coord-hero.jpg"
          alt=""
          fill
          priority
          sizes="(max-width: 640px) 100vw, 480px"
          className="dash-hero-photo"
        />
        <div className="dash-hero-actions">
          <Link href="/notifikasi" aria-label={home("openNotifications")} className="dash-action">
            <BellIcon aria-hidden="true" className="size-5" />
          </Link>
        </div>

        <div className="dash-greeting">
          <h1>{greeting}</h1>
          <p>{home("tagline")}</p>
        </div>
      </header>

      <div className="coord-sheet">
        <section className="coord-stats" aria-label={t("summary")}>
          {STATS.map((stat) => (
            <div key={stat.key} className={`coord-stat theme-${stat.tone}`}>
              <span
                className="coord-stat-icon"
                style={{ WebkitMaskImage: `url(${stat.icon})`, maskImage: `url(${stat.icon})` }}
                aria-hidden="true"
              />
              <span className="coord-stat-label">{t(stat.key)}</span>
              <strong className="coord-stat-value">{s?.[stat.field] ?? "-"}</strong>
            </div>
          ))}
        </section>

        <section className="coord-actions-section">
          <h2>{t("quickActions")}</h2>
          <div className="coord-actions-grid">
            {ACTIONS.map((action) => (
              <Link key={action.key} href={action.href} className={`coord-action theme-${action.tone}`}>
                <span className="coord-action-icon">
                  <span className="coord-action-glyph" style={{ backgroundImage: `url(${action.icon})` }} aria-hidden="true" />
                </span>
                <span className="coord-action-label">{t(action.key)}</span>
                <span className="coord-action-chevron" aria-hidden="true" />
              </Link>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
