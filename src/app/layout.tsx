import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages } from "next-intl/server";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AccessibilityControls } from "@/components/accessibility-controls";
import "./globals.css";

export const metadata: Metadata = {
  title: "PeduliBersama",
  description: "Discreet mutual aid for local communities",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const [locale, messages] = await Promise.all([getLocale(), getMessages()]);
  return (
    <html lang={locale}>
      <body>
        <NextIntlClientProvider locale={locale} messages={messages}>
          <AccessibilityControls />
          {children}
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
