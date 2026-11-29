"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import useSWR from "swr";
import { ActionLink } from "@/components/action";
import { FlowBack } from "@/components/flow-back";
import { fetcher } from "@/lib/client/fetcher";
import { useNeedCardLabels } from "@/lib/client/labels";

type State =
  | "SUBMITTED" | "NEEDS_INFO" | "VERIFIED" | "CLAIMED" | "HANDED_OVER"
  | "DELIVERED" | "CLOSED" | "DECLINED" | "CANCELLED" | "EXPIRED";
type TabKey = "aktif" | "selesai" | "dibatalkan";

const PAGE_SIZE = 12;

interface MineItem {
  id: string;
  state: State;
  category: string;
  householdSize: number;
  days: number;
  urgency: string;
  submittedAt: string;
  neederLabel: string;
}

const ACTIVE_STATES: State[] = ["SUBMITTED", "NEEDS_INFO", "VERIFIED", "CLAIMED", "HANDED_OVER", "DELIVERED"];
const CANCELLED_STATES: State[] = ["CANCELLED", "DECLINED", "EXPIRED"];

function tabFor(state: State): TabKey {
  if (CANCELLED_STATES.includes(state)) return "dibatalkan";
  if (ACTIVE_STATES.includes(state)) return "aktif";
  return "selesai";
}

/**
 * The owner's private ledger.
 *
 * Three states only: live, finished, stopped. The row stays a link so the
 * detail page keeps a real URL, and every count comes from the loaded rows.
 */
export default function MyRequestsPage() {
  const t = useTranslations("pages.myRequests");
  const c = useTranslations("common");
  const labels = useNeedCardLabels();
  const router = useRouter();
  const params = useSearchParams();
  const tabFromUrl = params.get("tab");
  const [tab, setTab] = useState<TabKey>(
    tabFromUrl === "selesai" || tabFromUrl === "dibatalkan" ? tabFromUrl : "aktif",
  );
  const submitted = params.get("submitted") === "1";
  const [page, setPage] = useState(1);
  const listRef = useRef<HTMLUListElement>(null);
  const nextFocusIndex = useRef<number | null>(null);
  const mine = useSWR<{ items: MineItem[] }>("/api/needs/mine", fetcher);

  const items = useMemo(() => mine.data?.items ?? [], [mine.data]);
  const counts = useMemo(
    () => ({
      aktif: items.filter((item) => tabFor(item.state) === "aktif").length,
      selesai: items.filter((item) => tabFor(item.state) === "selesai").length,
      dibatalkan: items.filter((item) => tabFor(item.state) === "dibatalkan").length,
    }),
    [items],
  );
  const visible = items.filter((item) => tabFor(item.state) === tab);

  // The tabs still count every row; only the rendered list is capped.
  const shown = visible.slice(0, page * PAGE_SIZE);
  const hasMore = shown.length < visible.length;

  function selectTab(key: TabKey) {
    setTab(key);
    setPage(1);
    nextFocusIndex.current = null;
    router.replace(`/permintaan-saya?tab=${key}`, { scroll: false });
  }

  function loadMore() {
    if (!hasMore) return;
    nextFocusIndex.current = shown.length;
    setPage((current) => current + 1);
  }

  useEffect(() => {
    if (nextFocusIndex.current === null) return;
    const index = nextFocusIndex.current;
    nextFocusIndex.current = null;
    listRef.current?.children[index]?.querySelector<HTMLElement>("a")?.focus();
  }, [page]);

  function badge(state: State) {
    if (state === "SUBMITTED" || state === "NEEDS_INFO") {
      return { className: "waiting", icon: "/brand/req-clock-amber.svg", label: t("statusWaiting") };
    }
    if (state === "VERIFIED" || state === "CLAIMED" || state === "HANDED_OVER") {
      return { className: "verified", icon: "/brand/req-check-green.svg", label: labels.stateText(state) };
    }
    return { className: "plain", icon: "", label: labels.stateText(state) };
  }

  const NOTES: Record<State, string> = {
    SUBMITTED: t("noteSUBMITTED"),
    NEEDS_INFO: t("noteNEEDS_INFO"),
    VERIFIED: t("noteVERIFIED"),
    CLAIMED: t("noteCLAIMED"),
    HANDED_OVER: t("noteHANDED_OVER"),
    DELIVERED: t("noteDELIVERED"),
    CLOSED: t("noteCLOSED"),
    DECLINED: t("noteDECLINED"),
    CANCELLED: t("noteCANCELLED"),
    EXPIRED: t("noteEXPIRED"),
  };

  return (
    <main className="myreq-page">
      <header className="myreq-header">
        <FlowBack fallback="/dashboard" />
        <div className="myreq-header-copy">
          <h1>{t("pageTitle")}</h1>
          <p>{t("pageSubtitle")}</p>
        </div>
        <div className="myreq-header-art" aria-hidden="true">
          <Image src="/brand/illus-clipboard-task.svg" alt="" width={96} height={88} />
        </div>
      </header>

      <nav className="myreq-tabs" role="tablist" aria-label={t("pageTitle")}>
        {(
          [
            ["aktif", t("tabActive"), counts.aktif],
            ["selesai", t("tabDone"), counts.selesai],
            ["dibatalkan", t("tabCancelled"), counts.dibatalkan],
          ] as const
        ).map(([key, label, count]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            className={`myreq-tab${tab === key ? " active" : ""}`}
            onClick={() => selectTab(key)}
          >
            {label} ({count})
          </button>
        ))}
      </nav>

      <div className="myreq-body">
        {submitted ? (
          <div className="myreq-error" role="status" style={{ borderLeftColor: "#146c34", background: "#eef7f0", color: "#10381d" }}>
            <p style={{ fontWeight: 700 }}>{t("statusWaiting")}</p>
            <p>{t("noteSUBMITTED")}</p>
          </div>
        ) : null}
        {mine.error ? <p role="alert" className="myreq-error">{c("failedLoad")}</p> : null}

        {mine.data?.items.length === 0 ? (
          <div className="myreq-empty">
            <p>{t("empty")}</p>
            <ActionLink href="/butuh/baru" className="mt-4">{t("title")}</ActionLink>
          </div>
        ) : null}

        {visible.length === 0 && (mine.data?.items.length ?? 0) > 0 ? (
          <div className="myreq-empty">{t("empty")}</div>
        ) : null}

        <ul className="myreq-list" ref={listRef}>
          {shown.map((item) => {
            const status = badge(item.state);
            const thumb =
              item.category === "STAPLE_FOOD" ? "/brand/cat-sembako.png"
                : item.category === "BABY_OR_SPECIAL_FOOD" ? "/brand/cat-bayi.png"
                  : "/brand/cat-masakan.png";
            return (
              <li key={item.id}>
                <Link href={`/permintaan/${item.id}`} className="myreq-card">
                  <span className="myreq-thumb">
                    <Image src={thumb} alt="" width={60} height={60} />
                  </span>
                  <span className="myreq-info">
                    <span className="myreq-top">
                      <span className="myreq-title">{labels.categoryText(item.category)}</span>
                      <span className={`myreq-badge ${status.className}`}>
                        {status.icon ? (
                          <span className="myreq-badge-icon" style={{ backgroundImage: `url(${status.icon})` }} aria-hidden="true" />
                        ) : null}
                        {status.label}
                      </span>
                    </span>
                    <span className="myreq-meta">
                      <span className="myreq-meta-item">
                        <span className="myreq-meta-icon users" aria-hidden="true" />
                        {t("people", { count: item.householdSize })}
                      </span>
                      <span className="myreq-meta-item">
                        <span className="myreq-meta-icon calendar" aria-hidden="true" />
                        {t("days", { count: item.days })}
                      </span>
                    </span>
                    <span className="myreq-note">{NOTES[item.state]}</span>
                  </span>
                  <span className="myreq-chevron" aria-hidden="true" />
                </Link>
              </li>
            );
          })}
        </ul>

        <p className="load-more-status" role="status">
          {t("showing", { shown: shown.length, total: visible.length })}
        </p>
        {hasMore ? (
          <button type="button" className="load-more" onClick={loadMore}>
            {t("loadMore")}
          </button>
        ) : null}
      </div>
    </main>
  );
}
