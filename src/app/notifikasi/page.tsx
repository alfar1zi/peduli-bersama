"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";
import useSWR from "swr";
import { Action, ActionLink } from "@/components/action";
import { FlowBack } from "@/components/flow-back";
import { useNeedCardLabels } from "@/lib/client/labels";
import { fetcher } from "@/lib/client/fetcher";

interface Notification {
  id: string;
  type: string;
  readAt: string | null;
  createdAt: string;
  payload: { requestId?: string };
}

interface NotificationGroup {
  key: string;
  requestId: string | null;
  items: Notification[];
  latest: Notification;
  unread: number;
}

const KNOWN_TYPES = [
  "ITEMS_WAITING", "ITEMS_WAITING_FOR_DELIVERY", "SOMEONE_HELPING", "INFO_ANSWERED", "TIP_RECEIVED",
  "INFO_REQUESTED", "DELIVERED", "REQUEST_SUBMITTED", "REQUEST_VERIFIED", "CLAIM_CREATED", "CLAIM_RELEASED",
  "CLAIM_DROPPED_OFF", "CLAIM_EXPIRED", "REQUEST_CLOSED", "REQUEST_EXPIRED",
] as const;

/**
 * One card per request, ordered by the newest update inside it. Standalone
 * events (no request id) keep their own card so nothing gets hidden inside a
 * group it does not belong to. Items arrive newest first from the API.
 */
function groupNotifications(items: Notification[]): NotificationGroup[] {
  const groups: NotificationGroup[] = [];
  const byRequest = new Map<string, NotificationGroup>();

  for (const item of items) {
    const requestId = item.payload?.requestId ?? null;
    const existing = requestId ? byRequest.get(requestId) : undefined;
    if (existing) {
      existing.items.push(item);
      if (!item.readAt) existing.unread += 1;
      continue;
    }
    const group: NotificationGroup = {
      key: requestId ?? item.id,
      requestId,
      items: [item],
      latest: item,
      unread: item.readAt ? 0 : 1,
    };
    groups.push(group);
    if (requestId) byRequest.set(requestId, group);
  }

  return groups;
}

export default function NotificationsPage() {
  const t = useTranslations("pages.notifications");
  const c = useTranslations("common");
  const notif = useTranslations("notifType");
  const labels = useNeedCardLabels();
  const [expanded, setExpanded] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const notifications = useSWR<{ items: Notification[]; unreadCount: number; truncated?: boolean }>("/api/notifications", fetcher);
  const items = notifications.data?.items ?? [];
  const groups = groupNotifications(items);
  const totalUnread = notifications.data?.unreadCount ?? 0;
  const visibleUnread = items.filter((item) => !item.readAt).length;
  const hiddenUnread = notifications.data?.truncated ? totalUnread - visibleUnread : 0;

  async function markAllRead() {
    setBusy(true);
    setError(false);
    const response = await fetch("/api/notifications/read-all", {
      method: "POST", headers: { "content-type": "application/json" }, body: "{}",
    }).catch(() => null);
    setBusy(false);
    if (response?.ok) {
      await notifications.mutate();
    } else {
      setError(true);
    }
  }
  return (
    <main className="notifications-page">
      <header className="flow-header">
        <div className="flow-header-row">
          <FlowBack fallback="/dashboard" />
          <div>
            <h1>{t("title")}</h1>
            <p>{t("unread", { count: totalUnread })}</p>
            {totalUnread > 0 ? (
              <Action tone="quiet" size="md" className="notif-mark-all" onClick={() => void markAllRead()} disabled={busy}>
                {busy ? t("marking") : t("markAllRead")}
              </Action>
            ) : null}
          </div>
        </div>
      </header>
      <div className="flow-body">
        {error ? <p className="flow-error" role="alert">{t("failed")}</p> : null}
        {hiddenUnread > 0 ? <p className="notif-limit-note">{t("olderNote", { count: hiddenUnread })}</p> : null}
        {notifications.data && items.length === 0 ? (
          <div className="flow-empty"><p>{c("empty")}</p><p>{t("emptyHint")}</p></div>
        ) : null}
        <ul className="flow-list">
          {groups.map((group) => {
            const latest = group.latest;
            const known = (KNOWN_TYPES as readonly string[]).includes(latest.type);
            const isOpen = expanded === group.key;
            const label = known ? notif(latest.type) : t("new");
            return (
              <li key={group.key} className={`flow-card notif-card${group.unread > 0 ? " unread" : ""}`}>
                <span className="notif-dot" aria-hidden="true" />
                <div className="notif-content">
                  <button
                    type="button"
                    className="notif-toggle"
                    aria-expanded={isOpen}
                    aria-controls={`notif-group-${group.key}`}
                    onClick={() => setExpanded(isOpen ? null : group.key)}
                  >
                    <span className="notif-text">{label}</span>
                    <span className="notif-chevron" aria-hidden="true" />
                  </button>
                  {group.items.length > 1 ? (
                    <p className="notif-summary">
                      {t("requestGroup", { count: group.items.length })}
                      {group.unread > 0 ? <span className="notif-unread-count">{t("groupUnread", { count: group.unread })}</span> : null}
                    </p>
                  ) : null}
                  <time className="flow-time">{labels.dateText(latest.createdAt)}</time>
                  {isOpen ? (
                    <ul className="notif-items" id={`notif-group-${group.key}`}>
                      {group.items.map((item) => {
                        const itemKnown = (KNOWN_TYPES as readonly string[]).includes(item.type);
                        return (
                          <li key={item.id} className="notif-item">
                            <span>{itemKnown ? notif(item.type) : t("new")}</span>
                            <time>{labels.dateText(item.createdAt)}</time>
                          </li>
                        );
                      })}
                    </ul>
                  ) : null}
                  {group.requestId ? (
                    <div className="flow-actions">
                      <ActionLink href={`/permintaan/${group.requestId}`} tone="quiet" size="md">{c("detail")}</ActionLink>
                    </div>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </main>
  );
}
