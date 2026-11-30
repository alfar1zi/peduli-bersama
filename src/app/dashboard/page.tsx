"use client";

import {
  BellIcon,
  ChevronRightIcon,
  DocumentTextIcon,
  MegaphoneIcon,
} from "@heroicons/react/24/outline";
import { useTranslations } from "next-intl";
import Image from "next/image";
import Link from "next/link";
import useSWR from "swr";
import { fetcher, type MeResponse } from "@/lib/client/fetcher";
import { CoordinatorDashboard } from "@/components/coordinator-dashboard";
import { useNeedCardLabels } from "@/lib/client/labels";

/**
 * Resident dashboard.
 *
 * A short photo hero (greeting plus two quiet buttons), then a sheet that rises
 * over it. Reading order is the product: the privacy promise first, the two
 * things you may do, then what the neighbourhood has already posted, then your
 * own record.
 *
 * The category image is chosen from the three the design supplied. There is no
 * fourth, so an unknown category falls back to the neutral staples image rather
 * than to a broken frame.
 */
interface NeedItem {
  id: string;
  category: string;
  householdSize: number;
  days: number;
  urgency: string;
  handoverMode: string;
  ageBucket: "JUST_NOW" | "HOURS" | "DAYS";
  ageValue: number;
  fitTags: string[];
  state: string;
}

const CATEGORY_IMAGES: Record<string, { src: string; width: number; height: number }> = {
  STAPLE_FOOD: { src: "/brand/cat-sembako.png", width: 168, height: 196 },
  COOKED_MEAL: { src: "/brand/cat-masakan.png", width: 168, height: 180 },
  BABY_OR_SPECIAL_FOOD: { src: "/brand/cat-bayi.png", width: 168, height: 165 },
};

const FALLBACK_IMAGE = { src: "/brand/cat-sembako.png", width: 168, height: 196 };
const URGENCY_ICON: Record<string, string> = {
  URGENT: "/brand/ic-lightning.svg",
  NORMAL: "/brand/ic-info.svg",
};

function ResidentDashboard() {
  const tn = useTranslations("nav");
  const t = useTranslations("home");
  const labels = useNeedCardLabels();
  const me = useSWR<MeResponse>("/api/me", fetcher);
  const notifications = useSWR<{ unreadCount: number }>("/api/notifications", fetcher);

  const community = me.data?.communities?.find((item) => item.status === "ACTIVE");
  const needs = useSWR<{ cards: NeedItem[] }>(
    community ? `/api/needs?communityId=${community.id}` : null,
    fetcher,
  );

  const waiting = needs.data?.cards ?? [];
  const unread = notifications.data?.unreadCount ?? 0;

  async function claim(id: string) {
    try {
      const response = await fetch(`/api/needs/${id}/claim`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{}",
      });
      if (response.ok) await needs.mutate();
    } catch {
      // The row stays unchanged; the button is available to try again.
    }
  }

  return (
    <div className="mx-auto w-full max-w-lg bg-[#fafdfb]">
      <header className="dash-hero">
        <Image
          src="/brand/resident-hero.jpg"
          alt=""
          fill
          priority
          sizes="(max-width: 640px) 100vw, 480px"
          className="dash-hero-photo"
        />

        <div className="dash-hero-actions">
          <Link href="/tips" aria-label={t("sendTip")} className="dash-action">
            <MegaphoneIcon aria-hidden="true" className="size-5" />
          </Link>
          <Link href="/notifikasi" aria-label={t("openNotifications")} className="dash-action">
            <BellIcon aria-hidden="true" className="size-5" />
            {unread > 0 ? <span className="dash-action-dot" aria-hidden="true" /> : null}
          </Link>
        </div>

        <div className="dash-greeting">
          <h1>
            {community?.role === "COORDINATOR" ? t("greetingCoordinator") : t("greetingResident")}
          </h1>
          <p>{t("tagline")}</p>
        </div>
      </header>

      <main className="dash-sheet">
        <section aria-labelledby="privacy-heading" className="dash-privacy">
          <svg
            aria-hidden="true"
            focusable="false"
            viewBox="0 0 48 48"
            fill="none"
            stroke="#0e702e"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="size-[30px] shrink-0"
          >
            <path d="M24 4 40 10v12c0 11-7 18-16 22C15 40 8 33 8 22V10l16-6Z" />
            <path d="m16 24 5 5 11-12" />
          </svg>
          <span className="dash-privacy-divider" aria-hidden="true" />
          <span className="min-w-0">
            <h2 id="privacy-heading">{t("privacyTitle")}</h2>
            <p>{t("privacyBody")}</p>
          </span>
        </section>

        <section aria-label={t("askCard")} className="dash-actions">
          <Link href="/butuh/baru" className="dash-card dash-card-ask">
            <figure>
              <Image
                src="/brand/cat-sembako.png"
                alt=""
                width={168}
                height={196}
                sizes="80px"
                className="h-auto w-[74px]"
              />
            </figure>
            <h3>{t("askCard")}</h3>
            <p>{t("askCardHint")}</p>
          </Link>

          <Link href="/penawaran" className="dash-card dash-card-offer">
            <figure>
              <Image
                src="/brand/offer-basket.png"
                alt=""
                width={200}
                height={241}
                sizes="80px"
                className="h-auto w-[74px]"
              />
            </figure>
            <h3>{t("offerCard")}</h3>
            <p>{t("offerCardHint")}</p>
          </Link>
        </section>

        <section aria-labelledby="needs-heading">
          <div className="dash-section-head">
            <h2 id="needs-heading">{t("verifiedTitle")}</h2>
            <Link href="/butuh" className="dash-seeall">
              {t("seeAll")}
            </Link>
          </div>

          {needs.isLoading ? (
            <ul className="dash-skeleton" aria-hidden="true">
              <li />
              <li />
            </ul>
          ) : waiting.length === 0 ? (
            <div className="dash-empty">
              <p>{t("emptyTitle")}</p>
              <p className="mt-1 text-[12px] text-ink-500">{t("emptyHint")}</p>
            </div>
          ) : (
            <ul className="dash-needs">
              {waiting.slice(0, 3).map((item) => {
                const image = CATEGORY_IMAGES[item.category] ?? FALLBACK_IMAGE;
                const urgent = item.urgency === "URGENT";
                const urgencyIcon = URGENCY_ICON[item.urgency] ?? URGENCY_ICON.NORMAL;
                return (
                  <li key={item.id} className="dash-need">
                    <Link href={`/permintaan/${item.id}`} className="contents">
                      <span className="dash-need-thumb">
                        <Image
                          src={image.src}
                          alt=""
                          width={image.width}
                          height={image.height}
                          sizes="54px"
                          className="h-auto w-[38px]"
                        />
                      </span>
                      <span className="dash-need-body">
                        <h3>{labels.categoryText(item.category)}</h3>
                        <span className="dash-need-meta block">
                          {t("peopleDays", { people: item.householdSize, days: item.days })}
                        </span>
                        <span className="dash-tags">
                          <span className={`dash-tag ${urgent ? "dash-tag-urgent" : "dash-tag-normal"}`}>
                            <span
                              className="request-badge-icon"
                              style={{ backgroundImage: `url(${urgencyIcon})` }}
                              aria-hidden="true"
                            />
                            {urgent ? "Mendesak" : "Biasa"}
                          </span>
                          <span className="dash-tag dash-tag-mode">
                            {item.handoverMode === "DOOR_DELIVERY" ? "Antar ke pintu" : "Titik serah"}
                          </span>
                        </span>
                      </span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => void claim(item.id)}
                      className="dash-claim"
                      aria-label={t("claimAria", { category: labels.categoryText(item.category) })}
                    >
                      {t("claim")}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <Link href="/aktivitas" className="dash-shortcut">
          <DocumentTextIcon aria-hidden="true" className="size-7 shrink-0 text-[#0e702e]" />
          <span className="min-w-0 flex-1">
            <h3>{tn("activity")}</h3>
            <p>{tn("activityHint")}</p>
          </span>
          <ChevronRightIcon aria-hidden="true" className="size-5 shrink-0 text-[#0e702e]" />
        </Link>
      </main>
    </div>
  );
}

/**
 * One route, two surfaces. The role comes from the server's membership list,
 * never from a name or a guessed first word.
 */
export default function DashboardPage() {
  const me = useSWR<MeResponse>("/api/me", fetcher);
  const isCoordinator = me.data?.communities?.some(
    (item) => item.status === "ACTIVE" && item.role === "COORDINATOR",
  ) ?? false;
  return isCoordinator ? <CoordinatorDashboard /> : <ResidentDashboard />;
}
