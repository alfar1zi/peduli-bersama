"use client";

import { HeartIcon } from "@heroicons/react/24/outline";
import { useTranslations } from "next-intl";
import { motion } from "motion/react";

export default function HomePage() {
  const t = useTranslations("home");
  return (
    <main className="mx-auto max-w-2xl px-6 py-16">
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24 }}
        className="flex flex-col gap-4"
      >
        <span className="flex size-12 items-center justify-center rounded-full bg-teal-50">
          <HeartIcon aria-hidden="true" className="size-7 text-teal-800" />
        </span>
        <h1 className="text-3xl font-semibold">{t("title")}</h1>
        <p className="text-lg text-neutral-700">{t("tagline")}</p>
      </motion.div>
    </main>
  );
}
