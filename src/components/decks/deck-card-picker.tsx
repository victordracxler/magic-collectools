"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";

import { parseQuantity, QuantityField } from "@/components/collection/quantity-field";
import { useCardLabels, useErrorText, type useSave } from "@/components/collection/ui";
import { RequiresConnection } from "@/components/offline/connection-status";
import { Button, buttonClass } from "@/components/ui/button";
import { CardImage } from "@/components/ui/card-image";
import { Dialog } from "@/components/ui/dialog";
import { TextField } from "@/components/ui/field";
import { Message } from "@/components/ui/message";
import { smallImage } from "@/lib/card-image";
import { listCollection, type Result } from "@/lib/collection-client";
import { applyView, DEFAULT_VIEW, displayName } from "@/lib/collection-view";
import { addCard } from "@/lib/deck-client";
import { freeCopies, type Board } from "@/lib/decks";
import type { OfflineCard, Snapshot } from "@/lib/offline/snapshot";

import { useShortageText } from "./shortage";
import { BoardToggle } from "./ui";

/** Linhas na tela de uma vez; para achar as outras, digita-se o nome. */
const SHOWN = 50;

/**
 * Busca na coleção e adiciona ao deck. Fica aberta entre uma carta e outra, com o foco de volta na
 * busca, para montar o deck inteiro sem sair daqui.
 */
export function DeckCardPicker({
  deckId,
  save,
  onGone,
  onClose,
}: {
  deckId: string;
  save: ReturnType<typeof useSave>;
  /** O deck foi excluído em outro lugar. */
  onGone: (message: string) => void;
  onClose: () => void;
}) {
  const t = useTranslations("Decks");
  const tCollection = useTranslations("Collection");
  const tOffline = useTranslations("Offline");
  const errorText = useErrorText();
  const shortageText = useShortageText();
  const search = useRef<HTMLInputElement>(null);
  const [collection, setCollection] = useState<Result<Snapshot>>();
  // Recarrega depois de cada carta, para as cópias livres continuarem certas.
  const [version, setVersion] = useState(0);
  const [name, setName] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [quantityError, setQuantityError] = useState<string>();
  const [board, setBoard] = useState<Board>("main");
  const [notices, setNotices] = useState<string[]>([]);
  const [error, setError] = useState<string>();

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

  const cards = useMemo(
    () => (collection?.ok ? applyView(collection.data.cards, { ...DEFAULT_VIEW, name }) : []),
    [collection, name],
  );

  async function add(card: OfflineCard) {
    setNotices([]);
    setError(undefined);
    const wanted = parseQuantity(quantity, 1);
    setQuantityError(wanted === null ? tCollection("fields.quantityError") : undefined);
    if (wanted === null) return;

    const result = await save.run(() =>
      addCard(deckId, { itemId: card.id, quantity: wanted, board }),
    );
    if (!result) return;
    // A próxima carta começa pela busca, com o texto anterior pronto para ser trocado.
    search.current?.focus();
    search.current?.select();
    setVersion((current) => current + 1);
    if (result.ok) {
      const { shortage, quantity: total } = result.data;
      setQuantity("1");
      setNotices([
        t("added", { name: displayName(card), quantity: total, board }),
        ...(shortage ? [shortageText(shortage)] : []),
      ]);
      save.refresh();
    } else if (result.code === "DECK_NOT_FOUND") {
      onGone(errorText(result.code, "SAVE_FAILED"));
    } else {
      setError(errorText(result.code, "SAVE_FAILED"));
    }
  }

  const empty = collection?.ok && collection.data.cards.length === 0;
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
        {collection && !collection.ok && (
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
            <Link href="/colecao/adicionar" className={buttonClass("primary")}>
              {t("picker.register")}
            </Link>
          </>
        )}
        {(!collection || collection.ok) && !empty && (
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
            <TextField
              ref={search}
              type="search"
              label={t("picker.search")}
              value={name}
              data-autofocus
              autoComplete="off"
              onChange={(event) => setName(event.target.value)}
            />
            <Message role="status">
              {notices.length > 0 && notices.map((notice) => <p key={notice}>{notice}</p>)}
            </Message>
            <Message role="alert">{error}</Message>
            <p role="status" className="text-sm text-muted">
              {!collection && t("picker.loading")}
              {collection && cards.length === 0 && t("picker.none")}
              {cards.length > SHOWN && t("picker.first", { shown: SHOWN, total: cards.length })}
            </p>
            <RequiresConnection>
              <Results cards={cards.slice(0, SHOWN)} disabled={save.busy} onPick={add} />
            </RequiresConnection>
          </>
        )}
      </div>
    </Dialog>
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
          <li key={card.id}>
            <button
              type="button"
              onClick={() => onPick(card)}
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
                <span className="flex flex-wrap gap-x-2 text-sm text-muted">
                  <span>
                    {tCollection("printing", {
                      set: card.setCode.toUpperCase(),
                      number: card.collectorNumber,
                    })}
                  </span>{" "}
                  <span>{labels.finish(card.finish)}</span> <span>{card.condition}</span>{" "}
                  <span>{labels.language(card.language)}</span>
                </span>
              </span>{" "}
              <span className={`shrink-0 text-sm tabular-nums ${free > 0 ? "" : "text-muted"}`}>
                {t("free", { free, owned: card.quantity })}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
