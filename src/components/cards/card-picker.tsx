"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";

import { useErrorText } from "@/components/collection/ui";
import { Button, buttonClass } from "@/components/ui/button";
import { CardImage } from "@/components/ui/card-image";
import { Dialog } from "@/components/ui/dialog";
import { TextField } from "@/components/ui/field";
import { Message } from "@/components/ui/message";
import { ToggleGroup } from "@/components/ui/toggle-group";
import {
  collectionOptions,
  invertedCost,
  NO_FILTERS,
  NO_OPTIONS,
  type CardFilters,
} from "@/lib/card-filters";
import { smallImage } from "@/lib/card-image";
import { listCollection, type Result } from "@/lib/collection-client";
import { DEFAULT_VIEW, displayName, groupCards, searchCollection } from "@/lib/collection-view";
import type { Snapshot } from "@/lib/offline/snapshot";
import type { CardMatch } from "@/server/cards/search";

import { CardFilterPanel } from "./card-filters";
import { AllCardsStatus, matchesOf, MoreCards, SearchStatus } from "./search-results";
import { useCardSearch } from "./use-card-search";

/** Linhas na tela de uma vez; para achar as outras, digita-se o nome. */
const SHOWN = 50;

/** De onde vêm as cartas: só as que a pessoa tem ou qualquer uma que exista (REQ-CMP-06). */
export type CardSource = "collection" | "all";

type ResultsProps = {
  /** O nome digitado. */
  name: string;
  filters: CardFilters;
  /** `oracleId` das cartas já escolhidas. */
  exclude: string[];
  onPick: (cardId: string) => void;
};

/** Escolhe uma carta para a comparação. */
export function CardPicker({
  sources,
  source,
  onSource,
  onClose,
  ...picking
}: {
  sources: CardSource[];
  source: CardSource;
  onSource: (source: CardSource) => void;
  onClose: () => void;
} & Pick<ResultsProps, "exclude" | "onPick">) {
  const t = useTranslations("Comparison.picker");
  // Ficam aqui para continuar os mesmos ao trocar de origem.
  const [name, setName] = useState("");
  const [filters, setFilters] = useState(NO_FILTERS);
  const [collection, retry] = useCollection(source === "collection");
  const own = useMemo(
    () =>
      collection?.ok
        ? collectionOptions(collection.data.cards, collection.data.subtypeNames)
        : NO_OPTIONS,
    [collection],
  );
  const results = { name, filters, ...picking };

  return (
    <Dialog variant="full" label={t("title")} closeLabel={t("close")} onClose={onClose}>
      <div className="space-y-4 px-5 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[calc(2rem+env(safe-area-inset-bottom))] sm:min-h-[32rem]">
        {/* Ao lado do botão de voltar da janela. */}
        <h2 className="flex min-h-11 items-center pl-12 text-xl leading-tight font-bold">
          {t("title")}
        </h2>
        <ToggleGroup
          label={t("source")}
          options={sources.map((value) => ({ value, label: t(value) }))}
          value={source}
          onValue={onSource}
        />
        <TextField
          type="search"
          label={t("search")}
          value={name}
          autoFocus
          autoComplete="off"
          onChange={(event) => setName(event.target.value)}
        />
        <CardFilterPanel
          filters={filters}
          onChange={setFilters}
          own={source === "collection" ? own : undefined}
        />
        {source === "collection" ? (
          <FromCollection collection={collection} onRetry={retry} {...results} />
        ) : (
          <FromAll {...results} />
        )}
      </div>
    </Dialog>
  );
}

/** A coleção, lida na primeira vez que se busca nela, e como tentar de novo. */
function useCollection(needed: boolean) {
  const [attempt, setAttempt] = useState(0);
  const [collection, setCollection] = useState<Result<Snapshot>>();
  const missing = needed && !collection;

  useEffect(() => {
    if (!missing) return;
    let current = true;
    void listCollection().then((answer) => {
      if (current) setCollection(answer);
    });
    return () => {
      current = false;
    };
  }, [missing, attempt]);

  const retry = () => {
    setCollection(undefined);
    setAttempt((current) => current + 1);
  };
  return [collection, retry] as const;
}

function FromCollection({
  collection,
  onRetry,
  name,
  filters,
  exclude,
  onPick,
}: ResultsProps & { collection?: Result<Snapshot>; onRetry: () => void }) {
  const t = useTranslations("Comparison.picker");
  const tSearch = useTranslations("Search");
  const tCollection = useTranslations("Collection");
  const tOffline = useTranslations("Offline");
  const errorText = useErrorText();
  /** Nulo se a base ainda não tem os dados de um filtro. */
  const groups = useMemo(() => {
    if (!collection?.ok) return [];
    const found = searchCollection(collection.data.cards, { name }, filters);
    return found && groupCards(found, DEFAULT_VIEW);
  }, [collection, name, filters]);

  if (collection && !collection.ok) {
    return (
      <>
        <Message role="alert">{errorText(collection.code, "SEARCH_FAILED")}</Message>
        <Button onClick={onRetry}>{tOffline("retry")}</Button>
      </>
    );
  }
  if (collection?.data.cards.length === 0) {
    return (
      <>
        <p className="font-semibold">{tCollection("empty")}</p>
        <p className="text-muted">{t("emptyHint")}</p>
        <Link href="/buscar" className={buttonClass("outline")}>
          {t("register")}
        </Link>
      </>
    );
  }
  return (
    <>
      <SearchStatus>
        {!collection
          ? t("loading")
          : invertedCost(filters)
            ? tSearch("fixCost")
            : !groups
              ? tCollection("errors.FILTERS_NOT_READY")
              : groups.length === 0
                ? t("none")
                : groups.length > SHOWN && t("first", { shown: SHOWN, total: groups.length })}
      </SearchStatus>
      <Choices
        cards={(groups ?? []).slice(0, SHOWN).map(({ items: [card], copies }) => ({
          ...card,
          cardId: card.scryfallId,
          note: tCollection("copies", { quantity: copies }),
        }))}
        exclude={exclude}
        onPick={onPick}
      />
    </>
  );
}

function FromAll({ name, filters, exclude, onPick }: ResultsProps) {
  const search = useCardSearch(name, filters);
  return (
    <>
      <AllCardsStatus search={search} filters={filters} />
      <Choices cards={matchesOf(search, filters)} exclude={exclude} onPick={onPick} />
      {matchesOf(search, filters).length > 0 && <MoreCards search={search} />}
    </>
  );
}

type Choice = CardMatch & {
  /** O que mais se diz da carta, na ponta da linha. */
  note?: string;
};

function Choices({
  cards,
  exclude,
  onPick,
}: { cards: Choice[] } & Pick<ResultsProps, "exclude" | "onPick">) {
  const t = useTranslations("Comparison.picker");
  if (cards.length === 0) return null;
  return (
    <ul data-results aria-label={t("results")} className="divide-y divide-line">
      {cards.map((card) => {
        // A mesma carta não entra duas vezes, nem em outra edição.
        const present = exclude.includes(card.oracleId);
        return (
          <li key={card.oracleId}>
            <button
              type="button"
              onClick={() => onPick(card.cardId)}
              disabled={present}
              className="flex min-h-14 w-full items-center gap-4 py-2 text-left disabled:opacity-60"
            >
              <span className="w-12 shrink-0">
                <CardImage
                  key={card.imageUrl}
                  sources={[card.imageUrl && smallImage(card.imageUrl), card.imageUrl]}
                  alt=""
                  loading="lazy"
                />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold break-words">{displayName(card)}</span>
                {card.printedName && <span className="block text-sm text-muted">{card.name}</span>}
              </span>
              <span className="shrink-0 text-sm text-muted">
                {present ? t("present") : card.note}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
