"use client";

import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { CardImage } from "@/components/ui/card-image";
import { CardPocket } from "@/components/ui/card-pocket";
import { displayName, itemIds, type CardGroup } from "@/lib/collection-view";
import type { OfflineCard } from "@/lib/offline/snapshot";

import { useCardLabels } from "./ui";

// Como na grade, as medidas são da folha.
const COLUMNS =
  "@min-[43rem]:grid-cols-[minmax(0,3fr)_minmax(0,2fr)_5.5rem_4.75rem_5.5rem_minmax(0,1.5fr)_2.5rem] @min-[43rem]:gap-x-3";
/** Lugar da miniatura, à esquerda do nome. */
const INDENT = "pr-3 pl-[4.25rem]";

/** Tabela no PC e lista compacta no celular, com o mesmo conteúdo. */
export function CollectionTable({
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

  // `content-visibility` não vale em linhas de <table>; por isso a tabela é feita com papéis ARIA.
  return (
    <div role="table" aria-label={label}>
      <div role="rowgroup" className="hidden @min-[43rem]:block">
        <div
          role="row"
          className={`grid border-b border-muted py-2 text-sm font-medium text-muted ${INDENT} ${COLUMNS}`}
        >
          {(["name", "set", "finish", "condition", "language", "location"] as const).map(
            (column) => (
              <span key={column} role="columnheader" className="truncate">
                {t(`columns.${column}`)}
              </span>
            ),
          )}
          <span role="columnheader" className="text-right">
            <abbr title={t("columns.quantity")} className="no-underline">
              {t("columns.quantityShort")}
            </abbr>
          </span>
        </div>
      </div>
      <div role="rowgroup" className="divide-y divide-line">
        {groups.map((group) => (
          <Row
            key={group.items[0].id}
            group={group}
            current={group.items.some(({ id }) => selected.includes(id))}
            onOpen={() => onOpen(group)}
          />
        ))}
      </div>
    </div>
  );
}

function Row({
  group,
  current,
  onOpen,
}: {
  group: CardGroup;
  current: boolean;
  onOpen: () => void;
}) {
  const t = useTranslations("Collection");
  const labels = useCardLabels();
  const { items, copies, editions } = group;
  const [card] = items;
  /** O que muda de um item para outro da mesma carta aparece como "Vários". */
  const varies = (pick: (item: OfflineCard) => unknown) =>
    items.some((item) => pick(item) !== pick(card));

  return (
    <div
      role="row"
      // A linha inteira abre a carta; pelo teclado, é o botão com o nome.
      onClick={onOpen}
      className={`relative grid min-h-[4.25rem] cursor-pointer grid-cols-[minmax(0,1fr)_auto] content-center items-center gap-x-4 py-1.5 hover:bg-pocket [contain-intrinsic-size:auto_4.25rem] [content-visibility:auto] ${INDENT} ${COLUMNS} ${
        current ? "rounded-pocket bg-pocket inset-ring-3 inset-ring-accent" : ""
      }`}
    >
      <span role="cell" className="min-w-0">
        <span className="absolute top-1/2 left-3 w-11 -translate-y-1/2">
          <CardPocket small>
            <CardImage key={card.imageUrl} sources={[card.imageUrl]} alt="" loading="lazy" />
          </CardPocket>
        </span>
        <button
          type="button"
          data-items={itemIds(group)}
          aria-current={current || undefined}
          className="block max-w-full truncate text-left font-semibold"
        >
          {displayName(card)}
        </button>
        {card.printedName && <span className="block truncate text-sm text-muted">{card.name}</span>}
      </span>
      <span className="col-start-1 flex min-w-0 flex-wrap gap-x-2 text-sm text-muted @min-[43rem]:contents">
        {editions > 1 ? (
          <Cell>{t("editions", { count: editions })}</Cell>
        ) : (
          <Cell title={card.setName}>
            {t("printing", { set: card.setCode.toUpperCase(), number: card.collectorNumber })}{" "}
            <span className="hidden @min-[43rem]:inline">{card.setName}</span>
          </Cell>
        )}
        <Cell varied={varies((item) => item.finish)}>{labels.finish(card.finish)}</Cell>
        <Cell varied={varies((item) => item.condition)} title={labels.condition(card.condition)}>
          {card.condition}
        </Cell>
        <Cell varied={varies((item) => item.language)}>{labels.language(card.language)}</Cell>
        <Cell varied={varies((item) => item.location?.id)}>
          {card.location?.name ?? t("noLocation")}
        </Cell>
      </span>
      <span
        role="cell"
        className="col-start-2 row-span-2 row-start-1 text-right text-lg font-semibold tabular-nums @min-[43rem]:col-start-auto @min-[43rem]:row-span-1 @min-[43rem]:row-start-auto @min-[43rem]:text-base"
      >
        {copies}
      </span>
    </div>
  );
}

function Cell({
  title,
  varied = false,
  children,
}: {
  title?: string;
  varied?: boolean;
  children: ReactNode;
}) {
  const t = useTranslations("Collection");
  // Na lista do celular não há colunas, e "Vários" solto não diria nada.
  return (
    <span
      role="cell"
      title={varied ? undefined : title}
      className={`truncate ${varied ? "hidden @min-[43rem]:inline" : ""}`}
    >
      {varied ? t("varied") : children}
    </span>
  );
}
