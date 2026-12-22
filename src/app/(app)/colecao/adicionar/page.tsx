import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { AddCard } from "@/components/collection/add-card";
import { listLocations } from "@/server/collection/locations";
import { requireUser } from "@/server/session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Collection.addCard");
  return { title: t("title") };
}

export default async function AddCardPage() {
  const user = await requireUser();

  return <AddCard locations={await listLocations(user.id)} />;
}
