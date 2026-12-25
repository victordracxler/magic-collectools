import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { cache } from "react";

import { DeckPage } from "@/components/decks/deck-page";
import { listLocations } from "@/server/collection/locations";
import { getDeck } from "@/server/decks/decks";
import { requireUser } from "@/server/session";

/** O título e a página usam a mesma leitura. */
const readDeck = cache(getDeck);

export async function generateMetadata({ params }: PageProps<"/decks/[id]">): Promise<Metadata> {
  const user = await requireUser();
  const t = await getTranslations("Decks");
  const deck = await readDeck(user.id, (await params).id);
  return { title: deck?.name ?? t("title") };
}

export default async function DeckDetailPage({ params }: PageProps<"/decks/[id]">) {
  const user = await requireUser();

  // O deck de outra pessoa responde como um que não existe (REQ-DEC-12).
  const deck = (await readDeck(user.id, (await params).id)) ?? notFound();
  return <DeckPage deck={deck} locations={await listLocations(user.id)} />;
}
