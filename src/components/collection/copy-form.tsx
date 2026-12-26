"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";

import { RequiresConnection } from "@/components/offline/connection-status";
import { Button, textLinkClass } from "@/components/ui/button";
import { CardImage } from "@/components/ui/card-image";
import { CardPocket } from "@/components/ui/card-pocket";
import { Message } from "@/components/ui/message";
import { listPrintings, type StorageLocation } from "@/lib/collection-client";
import { displayName } from "@/lib/collection-view";
import type { CardMatch, Printing } from "@/server/cards/search";
import type { ItemInput } from "@/server/collection/items";

import {
  attributesFor,
  ItemFields,
  toItemAttributes,
  type ItemErrors,
  type ItemValues,
} from "./item-fields";
import { PrintingPicker } from "./printing-picker";
import { parseQuantity } from "./quantity-field";
import { StepPanel, useErrorText } from "./ui";

/** O que continua de uma carta para a próxima. */
export type CopyDefaults = {
  start: ItemValues;
  locations: StorageLocation[];
  onLocationCreated: (location: StorageLocation) => void;
};

/** Edição e dados de uma cópia nova: primeiro a edição, se ainda não se sabe qual é. */
export function CopyForm({
  match,
  start,
  locations,
  onLocationCreated,
  pick,
  busy,
  submitLabel,
  savingLabel,
  cancelLabel,
  onSubmit,
  onCancel,
  children,
}: CopyDefaults & {
  match: CardMatch;
  /** A edição que já vem escolhida; sem nenhuma, a pessoa escolhe. */
  pick: (printings: Printing[]) => Printing | undefined;
  busy: boolean;
  submitLabel: string;
  savingLabel: string;
  cancelLabel: string;
  /** Grava. Se não der certo, devolve o aviso, e o que foi preenchido continua. */
  onSubmit: (copy: ItemInput, values: ItemValues) => Promise<string | undefined>;
  onCancel: () => void;
  /** Mais campos, antes dos da cópia. */
  children?: ReactNode;
}) {
  const t = useTranslations("Collection");
  const errorText = useErrorText();
  const [printings, setPrintings] = useState<Printing[]>();
  const [printing, setPrinting] = useState<Printing>();
  const [values, setValues] = useState(start);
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
      const known = result.data.length === 1 ? result.data[0] : pick(result.data);
      if (known) choose(known);
    });
    return () => {
      current = false;
    };
    // Só ao abrir: `errorText` e `pick` mudam a cada desenho da tela.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [match.oracleId]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!printing) return;
    const quantity = parseQuantity(values.quantity, 1);
    setErrors({
      quantity: quantity === null ? t("fields.quantityError") : undefined,
      location: values.newLocation === null ? undefined : t("fields.pendingLocation"),
    });
    if (quantity === null || values.newLocation !== null) return;
    setError(undefined);
    setError(
      await onSubmit({ cardId: printing.cardId, quantity, ...toItemAttributes(values) }, values),
    );
  }

  const cancel = (
    <Button onClick={onCancel} disabled={busy} className="flex-1">
      {cancelLabel}
    </Button>
  );
  return (
    <StepPanel step={printing ? "copy" : "printing"}>
      {!printings || !printing ? (
        <div className="space-y-4">
          <h3 className="text-lg font-semibold break-words">{name}</h3>
          <Message role="alert">{error}</Message>
          {!error && !printings && <p role="status">{t("addCard.loading")}</p>}
          {printings && (
            <PrintingPicker name={name} printings={printings} narrow onChoose={choose} />
          )}
          <div className="flex">{cancel}</div>
        </div>
      ) : (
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
                {t("printing", {
                  set: printing.setCode.toUpperCase(),
                  number: printing.collectorNumber,
                })}
              </p>
              {printings.length > 1 && (
                <button
                  type="button"
                  onClick={() => setPrinting(undefined)}
                  disabled={busy}
                  className={textLinkClass}
                >
                  {t("addCard.otherPrinting")}
                </button>
              )}
            </div>
          </div>
          {children}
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
              <Button type="submit" variant="primary" disabled={busy} className="flex-1">
                {busy ? savingLabel : submitLabel}
              </Button>
              {cancel}
            </div>
          </RequiresConnection>
        </form>
      )}
    </StepPanel>
  );
}
