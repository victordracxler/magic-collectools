import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { OfflineCollection } from "@/components/offline/offline-collection";
import { OfflineThemeMenu } from "@/components/offline/offline-theme-menu";
import { ThemeSync } from "@/components/offline/theme-sync";
import { PageMain } from "@/components/page-main";
import { SiteHeader } from "@/components/site-header";
import { deviceThemeScript } from "@/lib/offline/theme-script";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Offline");
  return { title: t("title") };
}

// Estática e sem dados: fica guardada no aparelho e lê a cópia local da coleção.
export default function OfflinePage() {
  return (
    <ThemeSync>
      {/* Antes do conteúdo e do app: a página já aparece no tema guardado no aparelho. */}
      <script dangerouslySetInnerHTML={{ __html: deviceThemeScript }} />
      <SiteHeader>
        <OfflineThemeMenu />
      </SiteHeader>
      <PageMain>
        <OfflineCollection />
      </PageMain>
    </ThemeSync>
  );
}
