"use client";

import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { displayName, type CardGroup } from "@/lib/collection-view";
import type { OfflineCard } from "@/lib/offline/snapshot";

import { mutedClass, useCardLabels } from "./ui";

const COLUMNS =
  "md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)_6rem_5rem_6rem_minmax(0,1.5fr)_3rem] md:gap-x-4";

/** Tabela no PC e lista compacta no celular, com o mesmo conteúdo. */
export function CollectionTable({
  label,
  groups,
  onOpen,
}: {
  label: string;
  groups: CardGroup[];
  onOpen: (group: CardGroup) => void;
}) {
  const t = useTranslations("Collection");

  // `content-visibility` não vale em linhas de <table>; por isso a tabela é feita com papéis ARIA.
  return (
    <div role="table" aria-label={label}>
      <div role="rowgroup" className="hidden md:block">
        <div
          role="row"
          className={`grid border-b border-zinc-300 py-2 text-sm font-medium dark:border-zinc-700 ${COLUMNS}`}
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
      <div role="rowgroup" className="divide-y divide-zinc-200 dark:divide-zinc-800">
        {groups.map((group) => (
          <Row key={group.items[0].id} group={group} onOpen={() => onOpen(group)} />
        ))}
      </div>
    </div>
  );
}

function Row({ group, onOpen }: { group: CardGroup; onOpen: () => void }) {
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
      className={`grid cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 py-2 [contain-intrinsic-size:auto_4rem] [content-visibility:auto] ${COLUMNS}`}
    >
      <span role="cell" className="min-w-0">
        <button type="button" className="block max-w-full truncate text-left font-medium">
          {displayName(card)}
        </button>
        {card.printedName && <span className={`block truncate ${mutedClass}`}>{card.name}</span>}
      </span>
      <span className={`col-start-1 flex min-w-0 flex-wrap gap-x-2 md:contents ${mutedClass}`}>
        {editions > 1 ? (
          <Cell>{t("editions", { count: editions })}</Cell>
        ) : (
          <Cell title={card.setName}>
            {t("printing", { set: card.setCode.toUpperCase(), number: card.collectorNumber })}{" "}
            <span className="hidden md:inline">{card.setName}</span>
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
        className="col-start-2 row-span-2 row-start-1 text-right text-lg tabular-nums md:col-start-auto md:row-span-1 md:row-start-auto md:text-base"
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
      className={`truncate ${varied ? "hidden md:inline" : ""}`}
    >
      {varied ? t("varied") : children}
    </span>
  );
}
