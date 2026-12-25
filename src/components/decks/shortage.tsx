"use client";

import { useFormatter, useTranslations } from "next-intl";

import type { Shortage } from "@/server/decks/cards";

/** O aviso de falta de cópias, igual onde quer que se adicione uma carta (REQ-DEC-04). */
export function useShortageText() {
  const t = useTranslations("Decks.shortage");
  const format = useFormatter();
  return ({ owned, allocated, otherDecks }: Shortage) => {
    const counts = t("counts", { owned, allocated });
    if (otherDecks.length === 0) return counts;
    const decks = format.list(otherDecks.map((deck) => t("deck", deck)));
    return `${counts} ${t("others", { decks })}`;
  };
}
