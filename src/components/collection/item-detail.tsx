"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";

import { RequiresConnection } from "@/components/offline/connection-status";
import { largeImage } from "@/lib/card-image";
import {
  listPrintings,
  removeItem,
  updateItem,
  type StorageLocation,
} from "@/lib/collection-client";
import { displayName } from "@/lib/collection-view";
import type { OfflineCard } from "@/lib/offline/snapshot";

import {
  ItemFields,
  parseQuantity,
  toItemAttributes,
  type ItemErrors,
  type ItemValues,
} from "./item-fields";
import {
  buttonClass,
  CardImage,
  Message,
  mutedClass,
  primaryClass,
  StepPanel,
  useCardLabels,
  useErrorText,
  useSave,
} from "./ui";

type DetailProps = {
  card: OfflineCard;
  locations: StorageLocation[];
  /** Avisos da última gravação deste item. */
  notices: string[];
  /** Outro passo começou, e os avisos já foram lidos. */
  onStart: () => void;
  /** `to` é o item que ficou, que muda ao juntar dois, ou `undefined`, se não existe mais. */
  onChanged: (from: string, to: string | undefined, notices: string[]) => void;
};
type Save = ReturnType<typeof useSave>;

export function ItemDialog({ onClose, ...detail }: DetailProps & { onClose: () => void }) {
  const t = useTranslations("Collection");
  const dialog = useRef<HTMLDialogElement>(null);
  const save = useSave();

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-label={displayName(detail.card)}
      onCancel={(event) => {
        if (save.busy) event.preventDefault();
      }}
      onClose={onClose}
      className="m-auto w-[min(44rem,calc(100vw-2rem))] rounded-lg bg-white p-4 text-zinc-900 backdrop:bg-black/60 sm:p-6 dark:bg-zinc-900 dark:text-zinc-50"
    >
      <ItemDetail {...detail} save={save} />
      <button
        type="button"
        onClick={() => dialog.current?.close()}
        disabled={save.busy}
        className={`${buttonClass} mt-4 w-full`}
      >
        {t("detail.close")}
      </button>
    </dialog>
  );
}

/** Só o conteúdo, sem a janela, para poder aparecer em outro lugar da página. */
export function ItemDetail({
  card,
  locations,
  notices,
  onStart,
  onChanged,
  save,
}: DetailProps & { save: Save }) {
  const t = useTranslations("Collection");
  const format = useFormatter();
  const labels = useCardLabels();
  const [step, setStep] = useState<"view" | "edit" | "remove">("view");
  // Fica aqui para continuar na lista mesmo que a edição seja cancelada.
  const [created, setCreated] = useState<StorageLocation[]>([]);
  const name = displayName(card);

  function goTo(next: typeof step) {
    onStart();
    setStep(next);
  }

  const gone = (reason: string) => save.refresh(() => onChanged(card.id, undefined, [reason]));

  return (
    <div className="grid gap-6 sm:grid-cols-[14rem_1fr]">
      <CardFaces key={`${card.imageUrl}|${card.imageBackUrl}`} card={card} />
      <StepPanel step={step} className="min-w-0 space-y-4">
        <div>
          <h2 className="text-xl font-semibold">{name}</h2>
          {card.printedName && <p className={mutedClass}>{card.name}</p>}
          <p className={mutedClass}>
            {card.setName}{" "}
            {t("printing", { set: card.setCode.toUpperCase(), number: card.collectorNumber })}
          </p>
        </div>
        <Message role="status">
          {notices.length > 0 && notices.map((notice) => <p key={notice}>{notice}</p>)}
        </Message>
        {step === "view" && (
          <>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
              <Attribute label={t("columns.quantity")}>{card.quantity}</Attribute>
              <Attribute label={t("columns.finish")}>{labels.finish(card.finish)}</Attribute>
              <Attribute label={t("columns.condition")}>
                {labels.condition(card.condition)}
              </Attribute>
              <Attribute label={t("columns.language")}>{labels.language(card.language)}</Attribute>
            </dl>
            <Places card={card} />
            <RequiresConnection>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => goTo("edit")}
                  className={`${primaryClass} flex-1`}
                >
                  {t("detail.edit")}
                </button>
                <button
                  type="button"
                  onClick={() => goTo("remove")}
                  className={`${buttonClass} flex-1`}
                >
                  {t("detail.remove")}
                </button>
              </div>
            </RequiresConnection>
          </>
        )}
        {step === "edit" && (
          <EditForm
            card={card}
            save={save}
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
        {step === "remove" && (
          <RemoveForm card={card} save={save} onCancel={() => goTo("view")} onGone={gone} />
        )}
      </StepPanel>
    </div>
  );
}

function Attribute({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className={mutedClass}>{label}</dt>
      <dd>{children}</dd>
    </>
  );
}

function CardFaces({ card }: { card: OfflineCard }) {
  const t = useTranslations("Collection");
  const [back, setBack] = useState(false);
  const name = displayName(card);
  const url = back ? card.imageBackUrl : card.imageUrl;

  return (
    <div className="mx-auto w-56 space-y-2 sm:w-full">
      <CardImage
        key={url}
        sources={[url && largeImage(url), url]}
        alt={back ? t("detail.backOf", { name }) : name}
      >
        <span className="font-medium">{name}</span>
        <span className={mutedClass}>{card.setName}</span>
      </CardImage>
      {card.imageBackUrl && (
        <button type="button" onClick={() => setBack(!back)} className={`${buttonClass} w-full`}>
          {t(back ? "detail.showFront" : "detail.showBack")}
        </button>
      )}
    </div>
  );
}

/** Os decks vêm primeiro; "Sem local" só aparece quando não há nem deck nem local (CA-COL-02). */
function Places({ card: { decks, location } }: { card: OfflineCard }) {
  const t = useTranslations("Collection");
  return (
    <div className="space-y-1">
      <h3 className="font-medium">{t("detail.where")}</h3>
      <ul aria-label={t("detail.where")}>
        {decks.map(({ name, quantity }, index) => (
          <li key={index}>{t("detail.inDeck", { deck: name, quantity })}</li>
        ))}
        {location && <li>{location.name}</li>}
        {!location && decks.length === 0 && <li>{t("noLocation")}</li>}
      </ul>
    </div>
  );
}

type Saved = Extract<Awaited<ReturnType<typeof updateItem>>, { ok: true }>["data"];

function EditForm({
  card,
  save,
  locations,
  onLocationCreated,
  onCancel,
  onRemove,
  onSaved,
  onGone,
}: {
  card: OfflineCard;
  save: Save;
  locations: StorageLocation[];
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
  // Os valores atuais valem mesmo que o Scryfall tenha corrigido a impressão depois do cadastro.
  const [printing, setPrinting] = useState({
    finishes: [card.finish],
    languages: [card.language],
  });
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

  const { oracleId, setCode, collectorNumber } = card;
  useEffect(() => {
    let current = true;
    void listPrintings(oracleId).then((result) => {
      if (!current) return;
      if (!result.ok) return setError(errorText(result.code));
      const own = result.data.find(
        (one) => one.setCode === setCode && one.collectorNumber === collectorNumber,
      );
      if (!own) return;
      setPrinting((known) => ({
        finishes: [...new Set([...known.finishes, ...own.finishes])],
        languages: [...new Set([...known.languages, ...own.languages])],
      }));
    });
    return () => {
      current = false;
    };
    // Só ao abrir: `errorText` muda a cada desenho da tela.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [oracleId, setCode, collectorNumber]);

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
    if (Object.keys(changes).length === 0) return onCancel();

    const result = await save.run(() => updateItem(card.id, changes));
    if (!result) return;
    if (result.ok) return onSaved(result.data);
    if (result.code === "ITEM_NOT_FOUND") return onGone(errorText(result.code));
    setError(errorText(result.code));
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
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
          <button type="submit" disabled={save.busy} className={`${primaryClass} flex-1`}>
            {t("detail.save")}
          </button>
          <button
            type="button"
            onClick={onCancel}
            disabled={save.busy}
            className={`${buttonClass} flex-1`}
          >
            {t("detail.cancel")}
          </button>
        </div>
      </RequiresConnection>
    </form>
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
    if (result.code === "ITEM_NOT_FOUND") return onGone(errorText(result.code));
    if (result.code === "HAS_ALLOCATIONS" && result.decks) return setDecks(result.decks);
    setError(errorText(result.code));
  }

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold">{t("detail.removeTitle")}</h3>
      <p>{t("detail.removeText", { name, quantity: card.quantity })}</p>
      <Message role="alert">
        {error ?? (decks.length > 0 && t("detail.removeDecks", { decks: format.list(decks) }))}
      </Message>
      <RequiresConnection>
        <button
          type="button"
          onClick={confirm}
          disabled={save.busy}
          className="min-h-11 w-full rounded-md bg-red-700 px-4 font-medium text-white disabled:opacity-60"
        >
          {t("detail.confirmRemove")}
        </button>
      </RequiresConnection>
      <button
        type="button"
        onClick={onCancel}
        disabled={save.busy}
        className={`${buttonClass} w-full`}
      >
        {t("detail.cancel")}
      </button>
    </div>
  );
}
