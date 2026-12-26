import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { CardSearch } from "@/components/search/card-search";
import { findSubtypeNames } from "@/server/cards/filter-options";
import { listItems } from "@/server/collection/items";
import { listLocations } from "@/server/collection/locations";
import { requireUser } from "@/server/session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Search");
  return { title: t("title") };
}

export default async function SearchPage() {
  const user = await requireUser();

  const [cards, locations] = await Promise.all([listItems(user.id), listLocations(user.id)]);
  return (
    <CardSearch cards={cards} subtypeNames={await findSubtypeNames(cards)} locations={locations} />
  );
}
