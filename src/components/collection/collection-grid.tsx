"use client";

import { useTranslations } from "next-intl";

import type { CardGroup } from "@/lib/collection-view";

import { CardImage, mutedClass } from "./ui";

export function CollectionGrid({
  label,
  groups,
  onOpen,
}: {
  label: string;
  groups: CardGroup[];
  onOpen: (group: CardGroup) => void;
}) {
  const t = useTranslations("Collection");

  return (
    <ul
      aria-label={label}
      className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5"
    >
      {groups.map((group) => {
        const {
          items: [card],
          copies,
          editions,
        } = group;
        return (
          <li
            key={card.id}
            className="[contain-intrinsic-size:auto_20rem] [content-visibility:auto]"
          >
            <button type="button" onClick={() => onOpen(group)} className="block w-full text-left">
              <CardImage
                key={card.imageUrl}
                sources={[card.imageUrl]}
                alt={card.printedName ?? ""}
                loading="lazy"
              >
                {card.printedName && <span className="font-medium">{card.printedName}</span>}
                <span className={mutedClass}>{card.setName}</span>
              </CardImage>
              {/* Também quando a cópia é de outro idioma: a imagem mostra o nome impresso. */}
              <span className="mt-1 block text-sm font-medium">{card.name}</span>
              <span className={`block ${mutedClass}`}>
                {editions > 1
                  ? t("group.summary", { editions, copies })
                  : t("copies", { quantity: copies })}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
