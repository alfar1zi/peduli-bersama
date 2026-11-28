import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages, getTranslations } from "next-intl/server";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { SWRConfig } from "swr";
import { AppNav } from "@/components/app-nav";
import "./globals.css";

export const metadata: Metadata = {
  title: "PeduliBersama",
  description: "Bantuan tetangga yang tenang dan menjaga privasi.",
  applicationName: "PeduliBersama",
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FAF8F2" },
    { media: "(prefers-color-scheme: dark)", color: "#0B0F0D" },
  ],
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const [locale, messages, t] = await Promise.all([getLocale(), getMessages(), getTranslations("common")]);
  return (
    <html lang={locale}>
      <body>
        <NextIntlClientProvider locale={locale} messages={messages}>
          <a
            href="#main"
            className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-xl focus:bg-forest-700 focus:px-4 focus:py-3 focus:font-bold focus:text-white"
          >
            {t("skipNav")}
          </a>
          <AppNav />
          <div id="main">
            <SWRConfig value={{ revalidateOnFocus: false, revalidateIfStale: true, dedupingInterval: 1000 }}>
              {children}
            </SWRConfig>
          </div>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
