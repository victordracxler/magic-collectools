"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState, type FormEvent } from "react";

import {
  attributesFor,
  ItemFields,
  toItemAttributes,
  type ItemErrors,
  type ItemValues,
} from "@/components/collection/item-fields";
import { PrintingPicker } from "@/components/collection/printing-picker";
import { parseQuantity } from "@/components/collection/quantity-field";
import { useErrorText, type useSave } from "@/components/collection/ui";
import { RequiresConnection } from "@/components/offline/connection-status";
import { Button, textLinkClass } from "@/components/ui/button";
import { CardImage } from "@/components/ui/card-image";
import { CardPocket } from "@/components/ui/card-pocket";
import { Message } from "@/components/ui/message";
import { listPrintings, type StorageLocation } from "@/lib/collection-client";
import { displayName } from "@/lib/collection-view";
import { addCard } from "@/lib/deck-client";
import type { Board } from "@/lib/decks";
import type { CardMatch, Printing } from "@/server/cards/search";

import { BoardToggle } from "./ui";

/** A mesma escolha do app para as cartas de fora: a mais nova com imagem, em inglês. */
const suggest = (printings: Printing[]) => {
  const english = printings.filter(({ languages }) => languages.includes("en"));
  const options = english.length > 0 ? english : printings;
  return options.find(({ imageUrl }) => imageUrl) ?? options[0]!;
};

/** Cadastra as cópias de uma carta e já as põe no deck, em uma só gravação (REQ-DEC-16). */
export function AddWithCopy({
  deckId,
  match,
  start,
  startBoard,
  locations,
  save,
  onLocationCreated,
  onSaved,
  onGone,
  onCancel,
}: {
  deckId: string;
  match: CardMatch;
  /** Condição e local continuam os da carta anterior; o resto vem da edição. */
  start: ItemValues;
  startBoard: Board;
  locations: StorageLocation[];
  save: ReturnType<typeof useSave>;
  onLocationCreated: (location: StorageLocation) => void;
  onSaved: (saved: { values: ItemValues; board: Board; quantity: number }) => void;
  /** O deck foi excluído em outro lugar. */
  onGone: (message: string) => void;
  onCancel: () => void;
}) {
  const t = useTranslations("Decks");
  const tCollection = useTranslations("Collection");
  const errorText = useErrorText();
  const [printings, setPrintings] = useState<Printing[]>();
  const [printing, setPrinting] = useState<Printing>();
  const [values, setValues] = useState(start);
  const [board, setBoard] = useState(startBoard);
  const [errors, setErrors] = useState<ItemErrors>({});
  const [error, setError] = useState<string>();
  const name = displayName(match);

  function choose(chosen: Printing) {
    setPrinting(chosen);
    setValues((current) => ({ ...current, ...attributesFor(chosen, current) }));
  }

  useEffect(() => {
    let current = true;
    void listPrintings(match.oracleId).then((result) => {
      if (!current) return;
      if (!result.ok) return setError(errorText(result.code, "SEARCH_FAILED"));
      setPrintings(result.data);
      choose(suggest(result.data));
    });
    return () => {
      current = false;
    };
    // `errorText` muda a cada desenho da tela.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [match.oracleId]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!printing) return;
    const quantity = parseQuantity(values.quantity, 1);
    setErrors({
      quantity: quantity === null ? tCollection("fields.quantityError") : undefined,
      location: values.newLocation === null ? undefined : tCollection("fields.pendingLocation"),
    });
    if (quantity === null || values.newLocation !== null) return;

    setError(undefined);
    const item = { cardId: printing.cardId, ...toItemAttributes(values) };
    const result = await save.run(() => addCard(deckId, { item, quantity, board }));
    if (!result) return;
    if (result.ok) return onSaved({ values, board, quantity: result.data.quantity });
    const message = errorText(result.code, "SAVE_FAILED");
    if (result.code === "DECK_NOT_FOUND") onGone(message);
    else setError(message);
  }

  const back = (
    <Button onClick={onCancel} disabled={save.busy} className="flex-1">
      {t("both.back")}
    </Button>
  );
  if (!printings || !printing) {
    return (
      <div className="space-y-4">
        <h3 className="text-lg font-semibold break-words">{name}</h3>
        <Message role="alert">{error}</Message>
        {!error && !printings && <p role="status">{t("both.loading")}</p>}
        {printings && <PrintingPicker name={name} printings={printings} narrow onChoose={choose} />}
        <div className="flex">{back}</div>
      </div>
    );
  }
  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <div className="flex items-start gap-4">
        <div className="w-24 shrink-0">
          <CardPocket>
            <CardImage key={printing.imageUrl} sources={[printing.imageUrl]} alt={name}>
              <span className="text-sm font-medium">{name}</span>
            </CardImage>
          </CardPocket>
        </div>
        <div className="min-w-0 space-y-1">
          <h3 className="text-lg leading-tight font-semibold break-words">{name}</h3>
          <p className="text-sm text-muted">
            {printing.setName}{" "}
            {tCollection("printing", {
              set: printing.setCode.toUpperCase(),
              number: printing.collectorNumber,
            })}
          </p>
          {printings.length > 1 && (
            <button
              type="button"
              onClick={() => setPrinting(undefined)}
              disabled={save.busy}
              className={textLinkClass}
            >
              {tCollection("addCard.otherPrinting")}
            </button>
          )}
        </div>
      </div>
      <BoardToggle value={board} onValue={setBoard} />
      <ItemFields
        values={values}
        onChange={setValues}
        printing={printing}
        locations={locations}
        onLocationCreated={onLocationCreated}
        errors={errors}
      />
      <Message role="alert">{error}</Message>
      <RequiresConnection>
        <div className="flex gap-2">
          <Button type="submit" variant="primary" disabled={save.busy} className="flex-1">
            {save.busy ? t("saving") : t("both.submit")}
          </Button>
          {back}
        </div>
      </RequiresConnection>
    </form>
  );
}
