"use client";

import { useTranslations } from "next-intl";

import { CardImage } from "@/components/ui/card-image";
import { CardPocket } from "@/components/ui/card-pocket";
import { itemIds, type CardGroup } from "@/lib/collection-view";

// As medidas são da folha, e não da tela: a partir de 1.200 px, o detalhe ocupa parte dela.
const COLUMNS =
  "grid-cols-2 @xl:grid-cols-3 @min-[44rem]:grid-cols-4 @min-[50rem]:grid-cols-5 @4xl:grid-cols-[repeat(3,minmax(0,1fr))_1.125rem_repeat(3,minmax(0,1fr))]";
/** Com seis colunas, as três últimas pulam a coluna das argolas, que se repetem no fundo dela. */
const RINGS =
  "@4xl:[&>li:nth-child(6n+4)]:col-start-5 @4xl:before:pointer-events-none @4xl:before:absolute @4xl:before:inset-y-0 @4xl:before:left-1/2 @4xl:before:w-3.5 @4xl:before:-translate-x-1/2 @4xl:before:bg-(image:--ring-upright) @4xl:before:[background-repeat:no-repeat_space]";

/** Os bolsos de uma folha, em colunas; a folha precisa estar em um `@container`. */
export const pocketGridClass = `relative grid gap-3 ${COLUMNS} ${RINGS}`;

export function CollectionGrid({
  label,
  groups,
  selected,
  onOpen,
}: {
  label: string;
  groups: CardGroup[];
  /** Itens que o detalhe mostra. */
  selected: string[];
  onOpen: (group: CardGroup) => void;
}) {
  const t = useTranslations("Collection");

  return (
    <ul aria-label={label} className={pocketGridClass}>
      {groups.map((group) => {
        const {
          items: [card],
          copies,
          editions,
        } = group;
        const current = group.items.some(({ id }) => selected.includes(id));
        return (
          <li
            key={card.id}
            className="[contain-intrinsic-size:auto_20rem] [content-visibility:auto]"
          >
            <button
              type="button"
              data-items={itemIds(group)}
              aria-current={current || undefined}
              onClick={() => onOpen(group)}
              // `content-visibility` corta o que passa do item: o foco fica por dentro do bolso.
              className="block h-full w-full rounded-pocket text-left focus-visible:-outline-offset-3 aria-[current]:focus-visible:-outline-offset-7"
            >
              <CardPocket fill selected={current}>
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
