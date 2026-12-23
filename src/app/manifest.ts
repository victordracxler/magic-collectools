import type { MetadataRoute } from "next";
import { getTranslations } from "next-intl/server";

import { defaultLocale } from "@/i18n/config";
import { THEME_COLORS } from "@/lib/theme-colors";

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const t = await getTranslations("App");

  return {
    id: "/",
    name: t("name"),
    short_name: t("shortName"),
    description: t("description"),
    lang: defaultLocale,
    dir: "ltr",
    start_url: "/colecao",
    scope: "/",
    display: "standalone",
    // O manifesto aceita uma cor só; as páginas informam a de cada aparência.
    background_color: THEME_COLORS.dark,
    theme_color: THEME_COLORS.dark,
    categories: ["games", "utilities"],
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
