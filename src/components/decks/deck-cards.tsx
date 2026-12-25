"use client";

import { useTranslations } from "next-intl";
import { useId, type ReactNode } from "react";

import { CardImage } from "@/components/ui/card-image";
import { CardPocket } from "@/components/ui/card-pocket";
import { displayName } from "@/lib/collection-view";
import { isMissing, type DeckCard, type TypeGroup } from "@/lib/deck-view";

import { CardMark, OutsideMark } from "./deck-status";

type Mode = "list" | "grid";
/** As medidas são da folha, e não da tela. */
const COLUMNS = "gap-x-8 @2xl:columns-2 @5xl:columns-3";

type OnOpen = (card: DeckCard) => void;

/** As principais, um grupo por tipo. Na lista, os grupos correm por colunas quando a folha é larga. */
export function TypeGroups({
  groups,
  mode,
  onOpen,
}: {
  groups: TypeGroup[];
  mode: Mode;
  onOpen: OnOpen;
}) {
  const t = useTranslations("Decks.types");
  return (
    <div className={mode === "list" ? `-mb-5 ${COLUMNS}` : "space-y-6"}>
      {groups.map(({ type, copies, cards }) => (
        <CardGroup
          key={type}
          title={t(type)}
          copies={copies}
          className={mode === "list" ? "mb-5" : ""}
        >
          <CardList cards={cards} mode={mode} onOpen={onOpen} />
        </CardGroup>
      ))}
    </div>
  );
}

/** Título com a contagem e, embaixo, as cartas. */
export function CardGroup({
  title,
  copies,
  className = "",
  children,
}: {
  title: string;
  copies: number;
  className?: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className={className}>
      <h2
        id={id}
        className="flex break-after-avoid items-baseline justify-between gap-3 border-b border-muted pb-1 font-semibold"
      >
        <span>{title}</span> <span className="tabular-nums">{copies}</span>
      </h2>
      {children}
    </section>
  );
}

export function CardList({
  cards,
  mode,
  columns = false,
  onOpen,
}: {
  cards: DeckCard[];
  mode: Mode;
  /** Corre a lista por colunas, quando o grupo está sozinho na folha. */
  columns?: boolean;
  onOpen: OnOpen;
}) {
  return mode === "list" ? (
    <ul className={columns ? COLUMNS : ""}>
      {cards.map((one) => (
        <li key={keyOf(one)} className="break-inside-avoid">
          <CardRow card={one} onOpen={onOpen} />
        </li>
      ))}
    </ul>
  ) : (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(8rem,1fr))] gap-3 pt-3">
      {cards.map((one) => (
        <li key={keyOf(one)}>
          <CardTile card={one} onOpen={onOpen} />
        </li>
      ))}
    </ul>
  );
}

const keyOf = ({ card, board }: DeckCard) => `${card.id}|${board}`;

function CardRow({ card: one, onOpen }: { card: DeckCard; onOpen: OnOpen }) {
  const t = useTranslations("Decks");
  const tCollection = useTranslations("Collection");
  const { card, quantity, problems } = one;
  return (
    <button
      type="button"
      onClick={() => onOpen(one)}
      className="flex min-h-11 w-full items-center gap-3 rounded-[5px] text-left hover:bg-pocket focus-visible:-outline-offset-3"
    >
      <span className="min-w-7 text-right font-semibold tabular-nums">
        <span aria-hidden="true">{quantity}</span>
        <span className="sr-only">{t("size", { count: quantity })}</span>
      </span>{" "}
      <span className={`min-w-0 flex-1 ${problems.length > 0 || isMissing(one) ? "py-1" : ""}`}>
        <span className="block truncate" title={displayName(card)}>
          {displayName(card)}
        </span>{" "}
        <CardMark problems={problems} /> {isMissing(one) && <OutsideMark />}
      </span>{" "}
      <span className="shrink-0 pr-1 text-sm text-muted tabular-nums">
        {tCollection("printing", {
          set: card.setCode.toUpperCase(),
          number: card.collectorNumber,
        })}
      </span>
    </button>
  );
}

function CardTile({ card: one, onOpen }: { card: DeckCard; onOpen: OnOpen }) {
  const t = useTranslations("Decks");
  const { card, quantity, problems } = one;
  return (
    <button
      type="button"
      onClick={() => onOpen(one)}
      className="block h-full w-full rounded-pocket text-left"
    >
      <CardPocket fill flagged={problems.length > 0} vacant={isMissing(one)}>
        <CardImage
          key={card.imageUrl}
          sources={[card.imageUrl]}
          alt={displayName(card)}
          loading="lazy"
        >
          <span className="font-medium break-words">{displayName(card)}</span>
        </CardImage>
        {/* O nome já está na carta, e o leitor de tela o ouve pela imagem. */}
        <span className="mt-1.5 flex items-baseline justify-between gap-2 text-sm font-semibold">
          <span aria-hidden="true" className="min-w-0 truncate">
            {displayName(card)}
          </span>{" "}
          <span aria-hidden="true" className="tabular-nums">
            {quantity}
          </span>
          <span className="sr-only">{t("size", { count: quantity })}</span>
        </span>{" "}
        <CardMark problems={problems} /> {isMissing(one) && <OutsideMark />}
      </CardPocket>
    </button>
  );
}
