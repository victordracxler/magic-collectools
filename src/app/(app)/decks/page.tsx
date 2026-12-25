import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { DeckList } from "@/components/decks/deck-list";
import { listDecks } from "@/server/decks/decks";
import { requireUser } from "@/server/session";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Decks");
  return { title: t("title") };
}

export default async function DecksPage() {
  const user = await requireUser();

  return <DeckList decks={await listDecks(user.id)} />;
}
