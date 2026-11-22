"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";

export default function PendingPage() {
  const t = useTranslations("pages.pending");
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-4 px-6 py-12">
      <h1 className="text-2xl font-semibold">{t("title")}</h1>
      <p className="text-sm text-neutral-600">{t("body")}</p>
      <Link href="/" className="text-sm font-semibold text-teal-800 underline">{t("home")}</Link>
    </main>
  );
}
