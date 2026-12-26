"use client";

import { useRouter } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useLayoutEffect, useState, type FormEvent, type ReactNode } from "react";

import { AddToDeck } from "@/components/decks/add-to-deck";
import { RequiresConnection } from "@/components/offline/connection-status";
import { Button } from "@/components/ui/button";
import { Message } from "@/components/ui/message";
import {
  listPrintings,
  removeItem,
  updateItem,
  type StorageLocation,
} from "@/lib/collection-client";
import { artImage } from "@/lib/card-image";
import { displayName } from "@/lib/collection-view";
import { freeCopies } from "@/lib/decks";
import { comparisonPath } from "@/lib/navigation";
import type { OfflineCard } from "@/lib/offline/snapshot";
import type { Printing } from "@/server/cards/search";

import { CardArt, CardFaces, CardFacts, CardHeading, CardText, PlaceTab } from "./card-info";
import {
  attributesFor,
  ItemFields,
  toItemAttributes,
  type ItemErrors,
  type ItemValues,
} from "./item-fields";
import { PrintingPicker } from "./printing-picker";
import { parseQuantity } from "./quantity-field";
import { StepPanel, useErrorText, useSave } from "./ui";

type Save = ReturnType<typeof useSave>;

/** O que a edição precisa; sem isto, como na consulta sem internet, o detalhe é só de leitura. */
export type Editing = {
  locations: StorageLocation[];
  save: Save;
  /** Avisos da última gravação deste item. */
  notices: string[];
  /** Outro passo começou, e os avisos já foram lidos. */
  onStart: () => void;
  /** `to` é o item que ficou, que muda ao juntar dois, ou `undefined`, se não existe mais. */
  onChanged: (from: string, to: string | undefined, notices: string[]) => void;
  /** Há mudanças que se perderiam ao sair daqui. */
  onDirty: (dirty: boolean) => void;
};

/** A carta e os dados da cópia, ao lado da coleção ou em uma janela que ocupa a tela do celular. */
export function ItemDetail({
  card,
  closeButton,
  editing,
  onLocation,
}: {
  card: OfflineCard;
  /** Só ao lado da coleção; a janela tem o próprio botão. */
  closeButton?: ReactNode;
  editing?: Editing;
  onLocation: (locationId: string) => void;
}) {
  const t = useTranslations("Offline");
  const [turned, setTurned] = useState(false);
  // A edição trocada pode não ter verso.
  const back = turned && card.imageBackUrl !== null;
  const url = back ? card.imageBackUrl : card.imageUrl;
  const faces = (
    <CardFaces
      key={`${card.imageUrl}|${card.imageBackUrl}`}
      card={card}
      back={back}
      onBack={setTurned}
      large={Boolean(editing)}
      missing={editing ? undefined : t("noImage")}
    />
  );
  const placeTab = <PlaceTab card={card} onLocation={onLocation} />;
  const steps = <ItemSteps card={card} editing={editing} />;

  if (closeButton) {
    return (
      <>
        <div className="flex items-end justify-between gap-2 pl-3">
          {placeTab}
          {closeButton}
        </div>
        {faces}
        <div className="mt-5">{steps}</div>
      </>
    );
  }
  const art = url && artImage(url);
  return (
    <div className="relative isolate pb-[calc(2rem+env(safe-area-inset-bottom))]">
      <div className="absolute inset-x-0 top-0 h-[18.125rem]">
        <CardArt key={art} url={art} />
        {/* Os cantos de cima da folha, com a arte por trás deles. */}
        <div className="absolute inset-x-0 -bottom-px h-[13px] rounded-t-sheet bg-sheet" />
      </div>
      <div className="relative flex justify-between gap-3 px-5 pt-11">
        <div className="flex h-[14.625rem] min-w-0 items-end">{placeTab}</div>
        <div className="w-[12.875rem] shrink-0">{faces}</div>
      </div>
      <div className="relative px-5 pt-5">{steps}</div>
    </div>
  );
}

function ItemSteps({ card, editing }: { card: OfflineCard; editing?: Editing }) {
  if (editing) return <EditableItem card={card} {...editing} />;
  return (
    <div className="space-y-5">
      <CardHeading card={card} />
      <CardFacts card={card} />
      <CardText card={card} />
    </div>
  );
}

function EditableItem({
  card,
  locations,
  save,
  notices,
  onStart,
  onChanged,
  onDirty,
}: { card: OfflineCard } & Editing) {
  const t = useTranslations("Collection");
  const format = useFormatter();
  const router = useRouter();
  const [step, setStep] = useState<"view" | "edit" | "deck" | "remove">("view");
  // Fica aqui para continuar na lista mesmo que a edição seja cancelada.
  const [created, setCreated] = useState<StorageLocation[]>([]);

  function goTo(next: typeof step) {
    onStart();
    setStep(next);
  }

  const gone = (reason: string) => save.refresh(() => onChanged(card.id, undefined, [reason]));

  return (
    <StepPanel step={step} className="space-y-5">
      <CardHeading card={card} />
      <Message role="status">
        {notices.length > 0 && notices.map((notice) => <p key={notice}>{notice}</p>)}
      </Message>
      {step === "view" && (
        <>
          <CardFacts card={card} />
          <CardText card={card} />
          <RequiresConnection>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="primary" onClick={() => goTo("edit")}>
                {t("detail.edit")}
              </Button>
              <Button onClick={() => router.push(comparisonPath([card.scryfallId]))}>
                {t("detail.compare")}
              </Button>
              <Button onClick={() => goTo("deck")} className="col-span-2">
                {t("detail.addToDeck")}
              </Button>
              <Button onClick={() => goTo("remove")} className="col-span-2">
                {t("detail.remove")}
              </Button>
            </div>
          </RequiresConnection>
        </>
      )}
      {step === "edit" && (
        <EditForm
          card={card}
          save={save}
          onDirty={onDirty}
          locations={[
            ...locations,
            ...created.filter(({ id }) => !locations.some((location) => location.id === id)),
          ]}
          onLocationCreated={(location) => {
            setCreated((current) => [...current, location]);
            save.refresh();
          }}
          onCancel={() => goTo("view")}
          onRemove={() => goTo("remove")}
          onGone={gone}
          onSaved={({ id, merged, overAllocated }) => {
            const decks = overAllocated.map((one) => t("detail.inDeck", one));
            const lines = [
              ...(merged ? [t("detail.merged")] : []),
              ...(decks.length > 0
                ? [t("detail.overAllocated", { decks: format.list(decks) })]
                : []),
            ];
            save.refresh(() => {
              setStep("view");
              onChanged(card.id, id, lines);
            });
          }}
        />
      )}
      {step === "deck" && (
        <AddToDeck
          source={{ item: { id: card.id, free: freeCopies(card), owned: card.quantity } }}
          save={save}
          onCancel={() => goTo("view")}
          onGone={gone}
          onAdded={(lines) =>
            save.refresh(() => {
              setStep("view");
              onChanged(card.id, card.id, lines);
            })
          }
        />
      )}
      {step === "remove" && (
        <RemoveForm card={card} save={save} onCancel={() => goTo("view")} onGone={gone} />
      )}
    </StepPanel>
  );
}

type Saved = Extract<Awaited<ReturnType<typeof updateItem>>, { ok: true }>["data"];

function EditForm({
  card,
  save,
  locations,
  onDirty,
  onLocationCreated,
  onCancel,
  onRemove,
  onSaved,
  onGone,
}: {
  card: OfflineCard;
  save: Save;
  locations: StorageLocation[];
  onDirty: (dirty: boolean) => void;
  onLocationCreated: (location: StorageLocation) => void;
  onCancel: () => void;
  onRemove: () => void;
  onSaved: (saved: Saved) => void;
  onGone: (message: string) => void;
}) {
  const t = useTranslations("Collection");
  const errorText = useErrorText();
  const [error, setError] = useState<string>();
  const [errors, setErrors] = useState<ItemErrors>({});
  const [printings, setPrintings] = useState<Printing[]>([]);
  const [chosen, setChosen] = useState<Printing>();
  const [picking, setPicking] = useState(false);
  // Guardado ao abrir: se os dados se atualizarem, o que não foi mexido não conta como mudança.
  const [initial] = useState<ItemValues>({
    quantity: String(card.quantity),
    finish: card.finish,
    condition: card.condition,
    language: card.language,
    locationId: card.location?.id ?? null,
    newLocation: null,
  });
  const [values, setValues] = useState(initial);

  const dirty =
    chosen !== undefined ||
    (Object.keys(initial) as (keyof ItemValues)[]).some(
      (field) => values[field] !== initial[field],
    );
  // Antes do próximo evento: com `useEffect`, um Esc logo depois de digitar sairia sem perguntar.
  useLayoutEffect(() => {
    onDirty(dirty);
    return () => onDirty(false);
  }, [dirty, onDirty]);

  const { oracleId } = card;
  useEffect(() => {
    let current = true;
    void listPrintings(oracleId).then((result) => {
      if (!current) return;
      if (result.ok) setPrintings(result.data);
      else setError(errorText(result.code, "SEARCH_FAILED"));
    });
    return () => {
      current = false;
    };
    // Só ao abrir: `errorText` muda a cada desenho da tela.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [oracleId]);

  const own = printings.find(
    (one) => one.setCode === card.setCode && one.collectorNumber === card.collectorNumber,
  );
  // Os valores atuais valem mesmo que o Scryfall tenha corrigido a impressão depois do cadastro.
  const options = chosen ?? {
    finishes: [...new Set([card.finish, ...(own?.finishes ?? [])])],
    languages: [...new Set([card.language, ...(own?.languages ?? [])])],
  };

  function choosePrinting(printing: Printing) {
    const same = printing.cardId === own?.cardId;
    setChosen(same ? undefined : printing);
    setValues((current) => ({
      ...current,
      ...(same
        ? { finish: initial.finish, language: initial.language }
        : attributesFor(printing, current)),
    }));
    setPicking(false);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(undefined);
    setErrors({});
    if (values.newLocation !== null) return setErrors({ location: t("fields.pendingLocation") });
    // Só vai o que mudou: a soma de itens pode passar do limite que a API aceita por envio.
    const attributes = Object.entries(toItemAttributes(values)).filter(
      ([field, value]) => value !== initial[field as keyof ItemValues],
    );
    let changes: Parameters<typeof updateItem>[1] = Object.fromEntries(attributes);
    if (values.quantity.trim() !== initial.quantity) {
      const quantity = parseQuantity(values.quantity, 0);
      if (quantity === null) return setErrors({ quantity: t("fields.quantityError") });
      if (quantity === 0) return onRemove();
      changes = { ...changes, quantity };
    }
    if (chosen) changes = { ...changes, cardId: chosen.cardId };
    if (Object.keys(changes).length === 0) return onCancel();

    const result = await save.run(() => updateItem(card.id, changes));
    if (!result) return;
    if (result.ok) return onSaved(result.data);
    if (result.code === "ITEM_NOT_FOUND") return onGone(errorText(result.code, "SAVE_FAILED"));
    setError(errorText(result.code, "SAVE_FAILED"));
  }

  return (
    <StepPanel step={picking ? "printing" : "fields"}>
      {picking ? (
        <div className="space-y-4">
          <PrintingPicker
            narrow
            name={displayName(card)}
            printings={printings}
            onChoose={choosePrinting}
          />
          <Button onClick={() => setPicking(false)} className="w-full">
            {t("detail.cancel")}
          </Button>
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="space-y-4">
          {printings.length > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              {chosen && (
                <p className="min-w-0">
                  {chosen.setName}{" "}
                  {t("printing", {
                    set: chosen.setCode.toUpperCase(),
                    number: chosen.collectorNumber,
                  })}
                </p>
              )}
              <Button onClick={() => setPicking(true)} disabled={save.busy}>
                {t("addCard.otherPrinting")}
              </Button>
            </div>
          )}
          <ItemFields
            values={values}
            onChange={setValues}
            printing={options}
            locations={locations}
            onLocationCreated={onLocationCreated}
            errors={errors}
          />
          <Message role="alert">{error}</Message>
          <RequiresConnection>
            <div className="flex gap-2">
              <Button type="submit" variant="primary" disabled={save.busy} className="flex-1">
                {save.busy ? t("detail.saving") : t("detail.save")}
              </Button>
              <Button onClick={onCancel} disabled={save.busy} className="flex-1">
                {t("detail.cancel")}
              </Button>
            </div>
          </RequiresConnection>
        </form>
      )}
    </StepPanel>
  );
}

function RemoveForm({
  card,
  save,
  onCancel,
  onGone,
}: {
  card: OfflineCard;
  save: Save;
  onCancel: () => void;
  onGone: (message: string) => void;
}) {
  const t = useTranslations("Collection");
  const format = useFormatter();
  const errorText = useErrorText();
  const [error, setError] = useState<string>();
  const [decks, setDecks] = useState(card.decks.map((deck) => deck.name));
  const name = displayName(card);

  async function confirm() {
    setError(undefined);
    const result = await save.run(async () => {
      const first = await removeItem(card.id, { confirmed: false });
      // Só confirma pela pessoa se ela viu todos os decks: outra aba pode ter alocado mais cópias.
      const seen = !first.ok && first.decks?.every((deck) => decks.includes(deck));
      return seen ? removeItem(card.id, { confirmed: true }) : first;
    });
    if (!result) return;
    if (result.ok) return onGone(t("detail.removed", { name }));
    if (result.code === "ITEM_NOT_FOUND") return onGone(errorText(result.code, "REMOVE_FAILED"));
    if (result.code === "HAS_ALLOCATIONS" && result.decks) return setDecks(result.decks);
    setError(errorText(result.code, "REMOVE_FAILED"));
  }

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold">{t("detail.removeTitle")}</h3>
      <p>{t("detail.removeText", { name, quantity: card.quantity })}</p>
      <Message role="alert">
        {error ?? (decks.length > 0 && t("detail.removeDecks", { decks: format.list(decks) }))}
      </Message>
      <RequiresConnection>
        <Button variant="danger" onClick={confirm} disabled={save.busy} className="w-full">
          {save.busy ? t("detail.removing") : t("detail.confirmRemove")}
        </Button>
      </RequiresConnection>
      <Button onClick={onCancel} disabled={save.busy} className="w-full">
        {t("detail.cancel")}
      </Button>
    </div>
  );
}
