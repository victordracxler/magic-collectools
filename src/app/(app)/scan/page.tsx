import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { ScanTrial } from "@/components/scan/scan-trial";
import { PageTitle } from "@/components/ui/page-title";
import { requireUser } from "@/server/session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Scan");
  return { title: t("title") };
}

/** Ainda fora da navegação: o botão central só passa a abri-la com o scan completo (tarefa 4.5). */
export default async function ScanPage() {
  await requireUser();
  const t = await getTranslations("Scan");

  return (
    <div className="space-y-5">
      <PageTitle>{t("title")}</PageTitle>
      <ScanTrial />
    </div>
  );
}
