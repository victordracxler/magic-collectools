"use client";

import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { displayName } from "@/lib/collection-view";
import type { OfflineCard } from "@/lib/offline/snapshot";

import { mutedClass, useCardLabels } from "./ui";

const COLUMNS =
  "md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)_6rem_5rem_6rem_minmax(0,1.5fr)_3rem] md:gap-x-4";

/** Tabela no PC e lista compacta no celular, com o mesmo conteúdo. */
export function CollectionTable({
  label,
  cards,
  onOpen,
}: {
  label: string;
  cards: OfflineCard[];
  onOpen: (id: string) => void;
}) {
  const t = useTranslations("Collection");
  const labels = useCardLabels();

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
        {cards.map((card) => (
          <div
            key={card.id}
            role="row"
            className={`relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 py-2 [contain-intrinsic-size:auto_4rem] [content-visibility:auto] ${COLUMNS}`}
          >
            <span role="cell" className="min-w-0">
              {/* O botão cobre a linha toda, para ela inteira abrir o detalhe. */}
              <button
                type="button"
                onClick={() => onOpen(card.id)}
                className="block max-w-full truncate text-left font-medium after:absolute after:inset-0"
              >
                {displayName(card)}
              </button>
              {card.printedName && (
                <span className={`block truncate ${mutedClass}`}>{card.name}</span>
              )}
            </span>
            <span
              className={`col-start-1 flex min-w-0 flex-wrap gap-x-2 md:contents ${mutedClass}`}
            >
              <Cell title={card.setName}>
                {t("printing", { set: card.setCode.toUpperCase(), number: card.collectorNumber })}{" "}
                <span className="hidden md:inline">{card.setName}</span>
              </Cell>
              <Cell>{labels.finish(card.finish)}</Cell>
              <Cell title={labels.condition(card.condition)}>{card.condition}</Cell>
              <Cell>{labels.language(card.language)}</Cell>
              <Cell>{card.location?.name ?? t("noLocation")}</Cell>
            </span>
            <span
              role="cell"
              className="col-start-2 row-span-2 row-start-1 text-right text-lg tabular-nums md:col-start-auto md:row-span-1 md:row-start-auto md:text-base"
            >
              {card.quantity}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function Cell({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <span role="cell" title={title} className="truncate">
      {children}
    </span>
  );
}
