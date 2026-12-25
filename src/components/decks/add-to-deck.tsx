"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState, type FormEvent } from "react";

import { parseQuantity, QuantityField } from "@/components/collection/quantity-field";
import { useErrorText, type useSave } from "@/components/collection/ui";
import { RequiresConnection } from "@/components/offline/connection-status";
import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/ui/field";
import { Message } from "@/components/ui/message";
import { addCard, listDecks, type SavedDeck } from "@/lib/deck-client";
import { freeCopies, type Board } from "@/lib/decks";
import type { OfflineCard } from "@/lib/offline/snapshot";

import { DeckForm } from "./deck-form";
import { useShortageText } from "./shortage";
import { BoardToggle } from "./ui";

/** Põe cópias de uma carta da coleção em um deck; sem nenhum, cria o primeiro antes. */
export function AddToDeck({
  card,
  save,
  onAdded,
  onGone,
  onCancel,
}: {
  card: OfflineCard;
  save: ReturnType<typeof useSave>;
  onAdded: (notices: string[]) => void;
  /** A carta saiu da coleção em outro lugar. */
  onGone: (message: string) => void;
  onCancel: () => void;
}) {
  const t = useTranslations("Decks");
  const tCollection = useTranslations("Collection");
  const errorText = useErrorText();
  const shortageText = useShortageText();
  const [decks, setDecks] = useState<SavedDeck[]>();
  const [attempt, setAttempt] = useState(0);
  const [chosen, setChosen] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [quantityError, setQuantityError] = useState<string>();
  const [board, setBoard] = useState<Board>("main");
  const [error, setError] = useState<string>();

  useEffect(() => {
    let current = true;
    void listDecks().then((result) => {
      if (!current) return;
      if (result.ok) setDecks(result.data);
      else setError(errorText(result.code, "SEARCH_FAILED"));
    });
    return () => {
      current = false;
    };
    // `errorText` muda a cada desenho da tela.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt]);

  const deck = decks?.find(({ id }) => id === chosen) ?? decks?.[0];

  async function add(event: FormEvent) {
    event.preventDefault();
    if (!deck) return;
    setError(undefined);
    const wanted = parseQuantity(quantity, 1);
    setQuantityError(wanted === null ? tCollection("fields.quantityError") : undefined);
    if (wanted === null) return;

    const result = await save.run(() =>
      addCard(deck.id, { itemId: card.id, quantity: wanted, board }),
    );
    if (!result) return;
    if (result.ok) {
      const { shortage } = result.data;
      return onAdded([
        t("addToDeck.done", { deck: deck.name }),
        ...(shortage ? [shortageText(shortage)] : []),
      ]);
    }
    const message = errorText(result.code, "SAVE_FAILED");
    if (result.code === "ITEM_NOT_FOUND") return onGone(message);
    setError(message);
    // O deck escolhido foi excluído em outra aba: a lista precisa ser a atual.
    if (result.code === "DECK_NOT_FOUND") setAttempt(attempt + 1);
  }

  const cancel = (
    <Button onClick={onCancel} disabled={save.busy} className="flex-1">
      {t("cancel")}
    </Button>
  );
  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold">{t("addToDeck.title")}</h3>
      <Message role="alert">{error}</Message>
      {!decks && (
        <>
          {!error && <p role="status">{t("addToDeck.loading")}</p>}
          <div className="flex">{cancel}</div>
        </>
      )}
      {decks?.length === 0 && (
        <>
          <p>{t("empty")}</p>
          <DeckForm
            submit={t("createFirst")}
            onSaved={(created) => setDecks([created])}
            onCancel={onCancel}
          />
        </>
      )}
      {decks && deck && (
        <form onSubmit={add} noValidate className="space-y-4">
          <SelectField
            label={t("addToDeck.deck")}
            value={deck.id}
            options={decks.map(({ id, name }) => ({ value: id, label: name }))}
            onValue={setChosen}
          />
          <QuantityField
            value={quantity}
            min={1}
            error={quantityError}
            onChange={(update) => setQuantity(update)}
          />
          <BoardToggle value={board} onValue={setBoard} />
          <p className="text-sm text-muted">
            {t("addToDeck.free", { free: freeCopies(card), owned: card.quantity })}
          </p>
          <RequiresConnection>
            <div className="flex gap-2">
              <Button type="submit" variant="primary" disabled={save.busy} className="flex-1">
                {save.busy ? t("saving") : t("addToDeck.submit")}
              </Button>
              {cancel}
            </div>
          </RequiresConnection>
        </form>
      )}
    </div>
  );
}
