"use client";

import Image from "next/image";
import Link from "next/link";
import { Clock, Phone, Users } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import useSWR from "swr";
import { useNeedCardLabels } from "@/lib/client/labels";
import { fetcher, type MeResponse } from "@/lib/client/fetcher";

interface QueueItem {
  id: string;
  state: string;
  urgency: string;
  category: string;
  householdSize: number;
  days: number;
  fitTags: string[];
  privateNote: string | null;
  question: string | null;
  submittedAt: string;
  needer: { privateLabel: string; consentStatus: string; consentMethod: string | null; displayName: string | null; phone: string | null };
}

type TabKey = "menunggu" | "disetujui" | "ditolak";

/** Operator-supplied queue illustrations, chosen by category then urgency. */
function queueIllustration(category: string, urgency: string) {
  if (category === "BABY_OR_SPECIAL_FOOD") return "/brand/q-illus-bayi-khusus.svg";
  if (category === "COOKED_MEAL") return "/brand/q-illus-makanan-matang-bowl.svg";
  return urgency === "URGENT"
    ? "/brand/q-illus-sembako-bag.svg"
    : "/brand/q-illus-sembako-can.svg";
}

function tabFor(state: string): TabKey {
  if (["DECLINED", "CANCELLED", "EXPIRED"].includes(state)) return "ditolak";
  if (["VERIFIED", "CLAIMED", "HANDED_OVER", "DELIVERED", "CLOSED"].includes(state)) return "disetujui";
  return "menunggu";
}

function urgencyBadge(urgency: string, t: (key: string) => string) {
  if (urgency === "URGENT") return { icon: "/brand/q-urgent.svg", tone: "mendesak", label: t("urgencyMendesak") };
  if (urgency === "IMPORTANT") return { icon: "/brand/q-important.svg", tone: "penting", label: t("urgencyPenting") };
  // The neutral state needs no colour: the icon and label already say "biasa".
  return { icon: "/brand/q-normal.svg", tone: "netral", label: t("urgencyNormal") };
}

/**
 * The coordinator's verification queue.
 *
 * One screen, three states of the same list. Identity stays visible here by
 * design; the cards carry only the facts a decision needs, and every decision
 * action stays on the row it belongs to.
 */
export default function QueuePage() {
  const labels = useNeedCardLabels();
  const t = useTranslations("pages.queue");
  const common = useTranslations("common");
  const me = useSWR<MeResponse>("/api/me", fetcher);
  const communityId = me.data?.communities.find((item) => item.status === "ACTIVE")?.id;
  const queue = useSWR<{ items: QueueItem[] }>(
    communityId ? `/api/coordinator/requests?communityId=${communityId}` : null,
    fetcher,
  );
  const [tab, setTab] = useState<TabKey>("menunggu");

  const items = useMemo(() => queue.data?.items ?? [], [queue.data]);
  const counts = useMemo(
    () => ({
      menunggu: items.filter((item) => tabFor(item.state) === "menunggu").length,
      disetujui: items.filter((item) => tabFor(item.state) === "disetujui").length,
      ditolak: items.filter((item) => tabFor(item.state) === "ditolak").length,
    }),
    [items],
  );
  const visible = items.filter((item) => tabFor(item.state) === tab);




  return (
    <main className="queue-page">
      <header className="queue-header">
        <h1>{t("pageTitle")}</h1>
        <p>{t("pageSubtitle")}</p>
      </header>

      <nav className="queue-tabs" role="tablist" aria-label={t("pageTitle")}>
        {(
          [
            ["menunggu", t("tabWaiting"), counts.menunggu],
            ["disetujui", t("tabApproved"), counts.disetujui],
            ["ditolak", t("tabRejected"), counts.ditolak],
          ] as const
        ).map(([key, label, count]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            className={`queue-tab${tab === key ? " active" : ""}`}
            onClick={() => setTab(key)}
          >
            {label} ({count})
          </button>
        ))}
      </nav>

      <div className="queue-body">
        {queue.error ? <p role="alert" className="queue-error">{t("failed")}</p> : null}

        {!queue.error && visible.length === 0 ? <div className="queue-empty">{t("emptyTab")}</div> : null}

        <ul className="queue-list">
          {visible.map((item) => {
            const badge = urgencyBadge(item.urgency, t);
            const thumb = queueIllustration(item.category, item.urgency);
            return (
              <li key={item.id} className="queue-card">
                <Link href={`/permintaan/${item.id}`} className="queue-card-top">
                  <span className="queue-thumb">
                    <Image src={thumb} alt="" width={60} height={60} />
                  </span>
                  <span className="queue-info">
                    <span className="queue-title-row">
                      <span className="queue-title">{item.needer.displayName ?? item.needer.privateLabel}</span>
                      <span className={`queue-urgency ${badge.tone}`} style={badge.tone === "netral" ? { backgroundColor: "#f1f4f2", color: "#4f6156" } : undefined}>
                        <span className="queue-urgency-icon" style={{ WebkitMaskImage: `url(${badge.icon})`, maskImage: `url(${badge.icon})` }} aria-hidden="true" />
                        {badge.label}
                      </span>
                    </span>
                    <span className="queue-badges">
                      {item.needer.phone ? (
                        <span className="queue-meta-badge">
                          <Phone size={14} weight="regular" className="queue-meta-ic" aria-hidden="true" />
                          {item.needer.phone}
                        </span>
                      ) : null}
                      <span className="queue-meta-badge">
                        <Users size={14} weight="regular" className="queue-meta-ic" aria-hidden="true" />
                        {t("peopleDays", { people: item.householdSize, days: item.days })}
                      </span>
                      <span className="queue-meta-badge">
                        <Clock size={14} weight="regular" className="queue-meta-ic" aria-hidden="true" />
                        {t("submittedAt", { date: labels.dateText(item.submittedAt) })}
                      </span>
                    </span>
                  </span>
                </Link>

                {item.privateNote ? <p className="queue-note">{t("note", { note: item.privateNote })}</p> : null}
                {item.question ? (
                  <p className="queue-question">{t("question", { question: item.question })}</p>
                ) : null}
                <Link href={`/permintaan/${item.id}`} className="request-detail-cta">
                  <span className="request-detail-cta-icon" aria-hidden="true" />
                  {common("detail")}
                </Link>
              </li>
            );
          })}
        </ul>

        <aside className="queue-note-box">
          <span className="queue-note-icon" aria-hidden="true" />
          <div>
            <strong>{t("noteTitle")}</strong>
            <p>{t("noteBody")}</p>
          </div>
        </aside>
      </div>
    </main>
  );
}
