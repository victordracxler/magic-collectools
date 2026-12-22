"use client";

import { useTranslations } from "next-intl";

import { displayName } from "@/lib/collection-view";
import type { OfflineCard } from "@/lib/offline/snapshot";

import { CardImage, mutedClass } from "./ui";

export function CollectionGrid({
  label,
  cards,
  onOpen,
}: {
  label: string;
  cards: OfflineCard[];
  onOpen: (id: string) => void;
}) {
  const t = useTranslations("Collection");

  return (
    <ul
      aria-label={label}
      className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5"
    >
      {cards.map((card) => (
        <li key={card.id} className="[contain-intrinsic-size:auto_20rem] [content-visibility:auto]">
          <button type="button" onClick={() => onOpen(card.id)} className="block w-full text-left">
            <CardImage
              key={card.imageUrl}
              sources={[card.imageUrl]}
              alt={card.printedName ?? ""}
              loading="lazy"
            >
              <span className="font-medium">{displayName(card)}</span>
              <span className={mutedClass}>{card.setName}</span>
            </CardImage>
            {/* Também quando a cópia é de outro idioma: a imagem mostra o nome impresso. */}
            <span className="mt-1 block text-sm font-medium">{card.name}</span>
            <span className={`block ${mutedClass}`}>
              {t("copies", { quantity: card.quantity })}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
