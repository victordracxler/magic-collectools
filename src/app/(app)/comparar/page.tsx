import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { ComparisonTable } from "@/components/cards/comparison-table";
import { getComparison } from "@/server/cards/comparison";
import { requireUser } from "@/server/session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Comparison");
  return { title: t("title") };
}

export default async function ComparisonPage({ searchParams }: PageProps<"/comparar">) {
  const user = await requireUser();

  const ids = [(await searchParams).cartas ?? []]
    .flat()
    .flatMap((value) => value.split(","))
    .filter(Boolean);
  return <ComparisonTable {...await getComparison(user.id, ids)} />;
}
