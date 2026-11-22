import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages, getTranslations } from "next-intl/server";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AccessibilityControls } from "@/components/accessibility-controls";
import { AppNav } from "@/components/app-nav";
import "./globals.css";

export const metadata: Metadata = {
  title: "PeduliBersama",
  description: "Discreet mutual aid for local communities",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const [locale, messages, t] = await Promise.all([getLocale(), getMessages(), getTranslations("common")]);
  return (
    <html lang={locale}>
      <body>
        <NextIntlClientProvider locale={locale} messages={messages}>
          <a
            href="#main"
            className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2"
          >
            {t("skipNav")}
          </a>
          <AppNav />
          <AccessibilityControls />
          {process.env.DEMO_MODE === "true" ? (
            <aside aria-label={t("demoData")} className="bg-amber-50 px-4 py-2 text-center text-sm text-amber-900">
              {t("demoData")}
            </aside>
          ) : null}
          <div id="main">{children}</div>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
