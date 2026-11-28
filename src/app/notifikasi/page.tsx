"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import useSWR from "swr";
import { useNeedCardLabels } from "@/lib/client/labels";
import { fetcher } from "@/lib/client/fetcher";

interface Notification {
  id: string;
  type: string;
  readAt: string | null;
  createdAt: string;
  payload: { requestId?: string };
}

const KNOWN_TYPES = [
  "ITEMS_WAITING", "ITEMS_WAITING_FOR_DELIVERY", "SOMEONE_HELPING", "INFO_ANSWERED", "TIP_RECEIVED",
  "INFO_REQUESTED", "DELIVERED", "REQUEST_SUBMITTED", "REQUEST_VERIFIED", "CLAIM_CREATED", "CLAIM_RELEASED",
  "CLAIM_DROPPED_OFF", "CLAIM_EXPIRED", "REQUEST_CLOSED",
] as const;

export default function NotificationsPage() {
  const t = useTranslations("pages.notifications");
  const c = useTranslations("common");
  const notif = useTranslations("notifType");
  const labels = useNeedCardLabels();
  const notifications = useSWR<{ items: Notification[]; unreadCount: number }>("/api/notifications", fetcher);
  const items = notifications.data?.items ?? [];

  async function markAllRead() {
    const unread = (notifications.data?.items ?? []).filter((item) => !item.readAt);
    const results = await Promise.all(unread.map((item) =>
      fetch(`/api/notifications/${item.id}/read`, {
        method: "POST", headers: { "content-type": "application/json" }, body: "{}",
      }),
    ));
    if (results.every((response) => response.ok)) await notifications.mutate();
  }

  return (
    <main className="notifications-page">
      <header className="flow-header">
        <h1>{t("title")}</h1>
        <p>{t("unread", { count: notifications.data?.unreadCount ?? 0 })}</p>
        {(notifications.data?.unreadCount ?? 0) > 0 ? (
          <button type="button" className="flow-action ghost notif-mark-all" onClick={() => void markAllRead()}>
            {t("markAllRead")}
          </button>
        ) : null}
      </header>
      <div className="flow-body">
        {notifications.data && items.length === 0 ? (
          <div className="flow-empty"><p>{c("empty")}</p><p>{t("emptyHint")}</p></div>
        ) : null}
        <ul className="flow-list">
          {items.map((item) => {
            const known = (KNOWN_TYPES as readonly string[]).includes(item.type);
            return (
              <li key={item.id} className={`flow-card notif-card${item.readAt ? "" : " unread"}`}>
                <span className="notif-dot" aria-hidden="true" />
                <div className="notif-content">
                  <p className="notif-text">{known ? notif(item.type) : t("new")}</p>
                  <time className="flow-time">{labels.dateText(item.createdAt)}</time>
                  <div className="flow-actions">
                    {item.payload.requestId ? (
                      <Link href={`/permintaan/${item.payload.requestId}`} className="flow-action quiet">{c("detail")}</Link>
                    ) : null}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </main>
  );
}
