"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import useSWR from "swr";
import { ActionButton } from "@/components/action-button";
import { fetcher } from "@/lib/client/fetcher";

interface Notification {
  id: string;
  type: string;
  readAt: string | null;
  createdAt: string;
  payload: { requestId?: string };
}

export default function NotificationsPage() {
  const t = useTranslations("pages.notifications");
  const c = useTranslations("common");
  const a = useTranslations("actions");
  const notifications = useSWR<{ items: Notification[]; unreadCount: number }>("/api/notifications", fetcher);

  return (
    <main className="mx-auto max-w-2xl px-6 py-12">
      <h1 className="text-2xl font-semibold">{t("title")}</h1>
      {notifications.data ? (
        <p className="mt-2 text-sm text-neutral-600">{t("unread", { count: notifications.data.unreadCount })}</p>
      ) : null}
      <ul className="mt-8 flex flex-col gap-4">
        {notifications.data?.items.map((item) => (
          <li key={item.id} className="rounded-lg border border-neutral-200 bg-white p-5">
            <p className="text-sm font-medium">{item.type.replaceAll("_", " ")}</p>
            <p className="mt-1 text-xs text-neutral-500">{item.createdAt}</p>
            {item.payload.requestId ? (
              <Link href={`/permintaan/${item.payload.requestId}`} className="mt-2 inline-block text-sm font-semibold text-teal-800 underline">
                {c("detail")}
              </Link>
            ) : null}
            {!item.readAt ? (
              <div className="mt-3 max-w-xs">
                <ActionButton url={`/api/notifications/${item.id}/read`} label={a("markRead")} onDone={() => notifications.mutate()} />
              </div>
            ) : null}
          </li>
        ))}
      </ul>
    </main>
  );
}
