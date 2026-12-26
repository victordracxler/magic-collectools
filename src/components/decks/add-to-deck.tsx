"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState, type FormEvent } from "react";

import type { CopyDefaults } from "@/components/collection/copy-form";
import type { ItemValues } from "@/components/collection/item-fields";
import { parseQuantity, QuantityField } from "@/components/collection/quantity-field";
import { StepPanel, useErrorText, type useSave } from "@/components/collection/ui";
import { RequiresConnection } from "@/components/offline/connection-status";
import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/ui/field";
import { Message } from "@/components/ui/message";
import { displayName } from "@/lib/collection-view";
import { addCard, listDecks, type SavedDeck } from "@/lib/deck-client";
import type { Board } from "@/lib/decks";
import type { CardMatch } from "@/server/cards/search";

import { AddWithCopy } from "./add-with-copy";
import { DeckForm } from "./deck-form";
import { useShortageText } from "./shortage";
import { AlsoCollect, BoardToggle } from "./ui";

/** Um item da coleção ou qualquer carta, que pode ser cadastrada junto (REQ-BUS-03). */
type Source =
  | { item: { id: string; free: number; owned: number } }
  | {
      match: CardMatch;
      /** Edição escolhida no filtro da busca. */
      set: string;
      copy: CopyDefaults;
    };

/** Põe cópias de uma carta em um deck; sem nenhum, cria o primeiro antes. */
export function AddToDeck({
  source,
  save,
  onAdded,
  onGone,
  onCancel,
}: {
  source: Source;
  save: ReturnType<typeof useSave>;
  /** `values` são os dados da cópia, se a carta também foi cadastrada. */
  onAdded: (notices: string[], values?: ItemValues) => void;
  /** O item saiu da coleção em outro lugar. */
  onGone?: (message: string) => void;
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
  const [alsoCollect, setAlsoCollect] = useState(false);
  const [copying, setCopying] = useState(false);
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
    if (alsoCollect) return setCopying(true);

    const card =
      "item" in source ? { itemId: source.item.id } : { oracleId: source.match.oracleId };
    const result = await save.run(() => addCard(deck.id, { ...card, quantity: wanted, board }));
    if (!result) return;
    if (result.ok) {
      const { shortage } = result.data;
      return onAdded([
        "item" in source
          ? t("addToDeck.done", { deck: deck.name })
          : t("addToDeck.doneFor", { name: displayName(source.match), deck: deck.name }),
        ...(shortage ? [shortageText(shortage)] : []),
      ]);
    }
    const message = errorText(result.code, "SAVE_FAILED");
    if (result.code === "ITEM_NOT_FOUND" && onGone) return onGone(message);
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
    <StepPanel step={copying ? "copy" : "deck"} className="space-y-4">
      {copying && deck && "match" in source ? (
        <AddWithCopy
          {...source.copy}
          start={{ ...source.copy.start, quantity }}
          deckId={deck.id}
          match={source.match}
          set={source.set}
          startBoard={board}
          save={save}
          onSaved={({ values }) =>
            onAdded(
              [t("addToDeck.doneBoth", { name: displayName(source.match), deck: deck.name })],
              values,
            )
          }
          onGone={(message) => {
            setCopying(false);
            setError(message);
            setAttempt(attempt + 1);
          }}
          onCancel={() => setCopying(false)}
        />
      ) : (
        deckStep()
      )}
    </StepPanel>
  );

  function deckStep() {
    return (
      <>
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
            {"item" in source ? (
              <p className="text-sm text-muted">
                {t("addToDeck.free", { free: source.item.free, owned: source.item.owned })}
              </p>
            ) : (
              <>
                <AlsoCollect checked={alsoCollect} onChecked={setAlsoCollect} />
                {!alsoCollect && <p className="text-sm text-muted">{t("addToDeck.outsideHint")}</p>}
              </>
            )}
            <RequiresConnection>
              <div className="flex gap-2">
                <Button type="submit" variant="primary" disabled={save.busy} className="flex-1">
                  {save.busy
                    ? t("saving")
                    : t(alsoCollect ? "addToDeck.continue" : "addToDeck.submit")}
                </Button>
                {cancel}
              </div>
            </RequiresConnection>
          </form>
        )}
      </>
    );
  }
}
