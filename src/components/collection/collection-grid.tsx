"use client";

import { useTranslations } from "next-intl";

import { CardImage } from "@/components/ui/card-image";
import { CardPocket } from "@/components/ui/card-pocket";
import type { CardGroup } from "@/lib/collection-view";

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
      className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-7"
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
            <button
              type="button"
              onClick={() => onOpen(group)}
              // `content-visibility` corta o que passa do item: o foco fica por dentro do bolso.
              className="block h-full w-full rounded-pocket text-left focus-visible:-outline-offset-3"
            >
              <CardPocket fill>
                <CardImage
                  key={card.imageUrl}
                  sources={[card.imageUrl]}
                  alt={card.printedName ?? ""}
                  loading="lazy"
                >
                  {card.printedName && <span className="font-medium">{card.printedName}</span>}
                  <span className="text-sm text-muted">{card.setName}</span>
                </CardImage>
                {/* Também quando a cópia é de outro idioma: a imagem mostra o nome impresso. */}
                <span className="mt-1.5 flex items-baseline justify-between gap-2 text-sm font-semibold">
                  <span className="min-w-0 break-words">{card.name}</span>{" "}
                  <span aria-hidden="true" className="tabular-nums">
                    {copies}
                  </span>
                </span>
                {editions > 1 && (
                  <span aria-hidden="true" className="block text-sm text-muted">
                    {t("editions", { count: editions })}
                  </span>
                )}
                {/* O número solto só se entende vendo a carta; o leitor de tela ouve a frase. */}
                <span className="sr-only">
                  {editions > 1
                    ? t("group.summary", { editions, copies })
                    : t("copies", { quantity: copies })}
                </span>
              </CardPocket>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
