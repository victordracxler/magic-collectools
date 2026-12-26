"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { CardFilterPanel } from "@/components/cards/card-filters";
import {
  AllCardsStatus,
  matchesOf,
  MoreCards,
  SearchStatus,
} from "@/components/cards/search-results";
import { useCardSearch } from "@/components/cards/use-card-search";
import type { ItemValues } from "@/components/collection/item-fields";
import { parseQuantity, QuantityField } from "@/components/collection/quantity-field";
import { StepPanel, useCardLabels, useErrorText, type useSave } from "@/components/collection/ui";
import { RequiresConnection } from "@/components/offline/connection-status";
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
import { listCollection, type Result, type StorageLocation } from "@/lib/collection-client";
import { displayName, searchCollection } from "@/lib/collection-view";
import { addCard } from "@/lib/deck-client";
import { freeCopies, type Board } from "@/lib/decks";
import type { OfflineCard, Snapshot } from "@/lib/offline/snapshot";
import type { CardMatch } from "@/server/cards/search";
import type { DeckCardInput } from "@/server/decks/cards";

import { AddWithCopy } from "./add-with-copy";
import { useShortageText } from "./shortage";
import { AlsoCollect, BoardToggle } from "./ui";

/** Linhas na tela de uma vez; para achar as outras, digita-se o nome. */
const SHOWN = 50;

const SOURCES = ["collection", "all"] as const;

const FIRST_COPY: ItemValues = {
  quantity: "1",
  finish: "nonfoil",
  condition: "NM",
  language: "en",
  locationId: null,
  newLocation: null,
};

/**
 * Busca na coleção, ou em todas as cartas, e adiciona ao deck. Fica aberta entre uma carta e outra,
 * com o foco de volta na busca, para montar o deck inteiro sem sair daqui.
 */
export function DeckCardPicker({
  deckId,
  locations: initialLocations,
  save,
  onGone,
  onClose,
}: {
  deckId: string;
  /** Para cadastrar a carta também na coleção. */
  locations: StorageLocation[];
  save: ReturnType<typeof useSave>;
  /** O deck foi excluído em outro lugar. */
  onGone: (message: string) => void;
  onClose: () => void;
}) {
  const t = useTranslations("Decks");
  const tCollection = useTranslations("Collection");
  const tSearch = useTranslations("Search");
  const tOffline = useTranslations("Offline");
  const errorText = useErrorText();
  const shortageText = useShortageText();
  const search = useRef<HTMLInputElement>(null);
  const [collection, setCollection] = useState<Result<Snapshot>>();
  // Recarrega depois de cada carta, para as cópias livres continuarem certas.
  const [version, setVersion] = useState(0);
  const [name, setName] = useState("");
  // Continuam depois de cada carta e ao trocar de origem.
  const [filters, setFilters] = useState(NO_FILTERS);
  const [quantity, setQuantity] = useState("1");
  const [quantityError, setQuantityError] = useState<string>();
  const [board, setBoard] = useState<Board>("main");
  const [notices, setNotices] = useState<string[]>([]);
  const [error, setError] = useState<string>();
  const [source, setSource] = useState<(typeof SOURCES)[number]>("collection");
  /** Cadastrar também na coleção; vale para as próximas cartas até a janela fechar. */
  const [alsoCollect, setAlsoCollect] = useState(false);
  const [copying, setCopying] = useState<CardMatch>();
  const [copyValues, setCopyValues] = useState(FIRST_COPY);
  const [locations, setLocations] = useState(initialLocations);

  useEffect(() => {
    let current = true;
    void listCollection().then((answer) => {
      // Se só a recarga falhar, a lista que já está na tela continua servindo.
      if (current) setCollection((known) => (!answer.ok && known?.ok ? known : answer));
    });
    return () => {
      current = false;
    };
  }, [version]);

  /** Nulo se a base ainda não tem os dados de um filtro. */
  const found = useMemo(
    () => (collection?.ok ? searchCollection(collection.data.cards, { name }, filters) : []),
    [collection, name, filters],
  );
  const cards = found ?? [];

  const own = useMemo(
    () =>
      collection?.ok
        ? collectionOptions(collection.data.cards, collection.data.subtypeNames)
        : NO_OPTIONS,
    [collection],
  );

  const owned = useMemo(
    () => Map.groupBy(collection?.ok ? collection.data.cards : [], ({ oracleId }) => oracleId),
    [collection],
  );

  // Quem volta do cadastro continua pela busca, que tinha saído da tela.
  const wasCopying = useRef(false);
  useEffect(() => {
    if (wasCopying.current && !copying) focusSearch();
    wasCopying.current = copying !== undefined;
  }, [copying]);

  /** A próxima carta começa pela busca, com o texto anterior pronto para ser trocado. */
  function focusSearch() {
    search.current?.focus();
    search.current?.select();
  }

  function pickFromAll(match: CardMatch) {
    if (!alsoCollect) return add(displayName(match), { oracleId: match.oracleId });
    setNotices([]);
    setError(undefined);
    setCopyValues((current) => ({ ...current, quantity }));
    setCopying(match);
  }

  async function add(cardName: string, card: { itemId: string } | { oracleId: string }) {
    setNotices([]);
    setError(undefined);
    const wanted = parseQuantity(quantity, 1);
    setQuantityError(wanted === null ? tCollection("fields.quantityError") : undefined);
    if (wanted === null) return;

    const result = await save.run(() =>
      addCard(deckId, { ...card, quantity: wanted, board } satisfies DeckCardInput),
    );
    if (!result) return;
    focusSearch();
    setVersion((current) => current + 1);
    if (result.ok) {
      const { shortage, quantity: total } = result.data;
      setQuantity("1");
      setNotices([
        t("added", { name: cardName, quantity: total, board }),
        ...(shortage ? [shortageText(shortage)] : []),
      ]);
      save.refresh();
    } else if (result.code === "DECK_NOT_FOUND") {
      onGone(errorText(result.code, "SAVE_FAILED"));
    } else {
      setError(errorText(result.code, "SAVE_FAILED"));
    }
  }

  function searchStep() {
    return (
      <>
        <ToggleGroup
          label={t("picker.source")}
          options={SOURCES.map((value) => ({ value, label: t(`picker.${value}`) }))}
          value={source}
          onValue={(value) => {
            setSource(value);
            setNotices([]);
            setError(undefined);
          }}
        />
        {source === "collection" && collection && !collection.ok && (
          <>
            <Message role="alert">{errorText(collection.code, "SEARCH_FAILED")}</Message>
            <Button
              onClick={() => {
                setCollection(undefined);
                setVersion((current) => current + 1);
              }}
            >
              {tOffline("retry")}
            </Button>
          </>
        )}
        {empty && (
          <>
            <p className="font-semibold">{tCollection("empty")}</p>
            <p className="text-muted">{t("picker.emptyHint")}</p>
            <Link href="/buscar" className={buttonClass("outline")}>
              {t("picker.register")}
            </Link>
          </>
        )}
        {(source === "all" || !collection || collection.ok) && !empty && (
          <>
            {/* Antes da busca: assim, um Tab a partir dela já cai na primeira carta. */}
            <div className="grid items-start gap-4 sm:grid-cols-2">
              <QuantityField
                value={quantity}
                min={1}
                error={quantityError}
                onChange={(update) => setQuantity(update)}
              />
              <div className="sm:pt-[1.625rem]">
                <BoardToggle value={board} onValue={setBoard} />
              </div>
            </div>
            {source === "all" && <AlsoCollect checked={alsoCollect} onChecked={setAlsoCollect} />}
            <CardFilterPanel
              filters={filters}
              onChange={setFilters}
              own={source === "collection" ? own : undefined}
            />
            <TextField
              ref={search}
              type="search"
              label={t(source === "all" ? "picker.searchAll" : "picker.search")}
              value={name}
              data-autofocus
              autoComplete="off"
              onChange={(event) => setName(event.target.value)}
            />
            <Message role="status">
              {notices.length > 0 && notices.map((notice) => <p key={notice}>{notice}</p>)}
            </Message>
            <Message role="alert">{error}</Message>
            {source === "all" ? (
              <FromAll
                name={name}
                filters={filters}
                owned={owned}
                disabled={save.busy}
                onPick={pickFromAll}
              />
            ) : (
              <>
                <SearchStatus>
                  {!collection
                    ? t("picker.loading")
                    : invertedCost(filters)
                      ? tSearch("fixCost")
                      : !found
                        ? tCollection("errors.FILTERS_NOT_READY")
                        : found.length === 0
                          ? t("picker.none")
                          : found.length > SHOWN &&
                            t("picker.first", { shown: SHOWN, total: found.length })}
                </SearchStatus>
                <RequiresConnection>
                  <Results
                    cards={cards.slice(0, SHOWN)}
                    disabled={save.busy}
                    onPick={(card) => add(displayName(card), { itemId: card.id })}
                  />
                </RequiresConnection>
              </>
            )}
          </>
        )}
      </>
    );
  }

  const empty = source === "collection" && collection?.ok && collection.data.cards.length === 0;
  return (
    <Dialog
      variant="full"
      label={t("picker.title")}
      closeLabel={t("picker.close")}
      onClose={onClose}
    >
      <div className="space-y-4 px-5 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[calc(2rem+env(safe-area-inset-bottom))] sm:min-h-[40rem]">
        {/* Ao lado do botão de voltar da janela. */}
        <h2 className="flex min-h-11 items-center pl-12 text-xl leading-tight font-bold">
          {t("picker.title")}
        </h2>
        <StepPanel step={copying ? "copy" : "search"} className="space-y-4">
          {copying ? (
            <AddWithCopy
              deckId={deckId}
              match={copying}
              set={filters.set}
              start={copyValues}
              startBoard={board}
              locations={locations}
              save={save}
              onLocationCreated={(location) => setLocations((current) => [...current, location])}
              onSaved={({ values, board: used }) => {
                setBoard(used);
                setQuantity("1");
                // O acabamento e o idioma são de cada carta; condição e local seguem para a próxima.
                setCopyValues({
                  ...FIRST_COPY,
                  condition: values.condition,
                  locationId: values.locationId,
                });
                setNotices([t("both.done", { name: displayName(copying) })]);
                setVersion((current) => current + 1);
                setCopying(undefined);
                save.refresh();
              }}
              onGone={onGone}
              onCancel={() => setCopying(undefined)}
            />
          ) : (
            searchStep()
          )}
        </StepPanel>
      </div>
    </Dialog>
  );
}

function FromAll({
  name,
  filters,
  owned,
  disabled,
  onPick,
}: {
  name: string;
  filters: CardFilters;
  /** Os itens da coleção, por carta. */
  owned: Map<string, OfflineCard[]>;
  disabled: boolean;
  onPick: (match: CardMatch) => void;
}) {
  const t = useTranslations("Decks.picker");
  const search = useCardSearch(name, filters);
  const matches = matchesOf(search, filters);
  return (
    <>
      <AllCardsStatus search={search} filters={filters} />
      <RequiresConnection>
        {matches.length > 0 && (
          <ul data-results aria-label={t("resultsAll")} className="divide-y divide-line">
            {matches.map((match) => {
              const copies = (owned.get(match.oracleId) ?? []).reduce(
                (sum, { quantity }) => sum + quantity,
                0,
              );
              return (
                <Choice
                  key={match.oracleId}
                  card={match}
                  disabled={disabled}
                  onPick={() => onPick(match)}
                  note={copies > 0 && t("owned", { owned: copies })}
                >
                  {match.printedName && match.name}
                </Choice>
              );
            })}
          </ul>
        )}
      </RequiresConnection>
      {matches.length > 0 && <MoreCards search={search} />}
    </>
  );
}

function Results({
  cards,
  disabled,
  onPick,
}: {
  cards: OfflineCard[];
  disabled: boolean;
  onPick: (card: OfflineCard) => void;
}) {
  const t = useTranslations("Decks.picker");
  const tCollection = useTranslations("Collection");
  const labels = useCardLabels();
  if (cards.length === 0) return null;
  return (
    <ul aria-label={t("results")} className="divide-y divide-line">
      {cards.map((card) => {
        const free = freeCopies(card);
        return (
          <Choice
            key={card.id}
            card={card}
            disabled={disabled}
            onPick={() => onPick(card)}
            note={
              <span className={free > 0 ? "text-ink" : ""}>
                {t("free", { free, owned: card.quantity })}
              </span>
            }
          >
            <span>
              {tCollection("printing", {
                set: card.setCode.toUpperCase(),
                number: card.collectorNumber,
              })}
            </span>{" "}
            <span>{labels.finish(card.finish)}</span> <span>{card.condition}</span>{" "}
            <span>{labels.language(card.language)}</span>
          </Choice>
        );
      })}
    </ul>
  );
}

/** Uma linha da busca: tocar nela adiciona a carta. */
function Choice({
  card,
  disabled,
  note,
  onPick,
  children,
}: {
  card: Pick<OfflineCard, "name" | "printedName" | "imageUrl">;
  disabled: boolean;
  /** Na ponta da linha. */
  note: ReactNode;
  onPick: () => void;
  /** Embaixo do nome. */
  children: ReactNode;
}) {
  return (
    <li>
      <button
        type="button"
        onClick={onPick}
        disabled={disabled}
        className="flex min-h-14 w-full items-center gap-4 py-2 text-left hover:bg-pocket focus-visible:-outline-offset-3"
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
          <span className="block font-semibold break-words">{displayName(card)}</span>{" "}
          <span className="flex flex-wrap gap-x-2 text-sm text-muted">{children}</span>
        </span>{" "}
        <span className="shrink-0 text-sm text-muted tabular-nums">{note}</span>
      </button>
    </li>
  );
}
