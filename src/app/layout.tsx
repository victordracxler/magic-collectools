import type { Metadata, Viewport } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import localFont from "next/font/local";
import type { ReactNode } from "react";

import { ServiceWorker } from "@/components/offline/service-worker";
import { THEME_COLORS } from "@/lib/theme-colors";

import "./globals.css";

// No repositório, e não do Google Fonts, para o build não depender de rede.
const familjen = localFont({
  src: "./fonts/FamiljenGrotesk.woff2",
  weight: "400 700",
  variable: "--font-familjen",
});

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("App");

  return {
    title: { default: t("name"), template: `%s | ${t("name")}` },
    description: t("description"),
  };
}

export const viewport: Viewport = {
  // Sem isto, o iPhone informa zero como área segura, e a barra ficaria sob o traço do sistema.
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: THEME_COLORS.light },
    { media: "(prefers-color-scheme: dark)", color: THEME_COLORS.dark },
  ],
};

export default async function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  const locale = await getLocale();

  return (
    <html lang={locale} className={familjen.variable}>
      <body className="flex min-h-dvh flex-col text-ink antialiased">
        <NextIntlClientProvider>
          {children}
          <ServiceWorker />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
