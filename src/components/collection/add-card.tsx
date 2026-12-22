"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState, type Dispatch, type FormEvent, type SetStateAction } from "react";

import { RequiresConnection } from "@/components/offline/connection-status";
import { addItem, listPrintings, searchCards, type StorageLocation } from "@/lib/collection-client";
import { LANGUAGES } from "@/lib/cards";
import { displayName } from "@/lib/collection-view";
import { normalizeText } from "@/lib/search";
import type { CardMatch, Printing } from "@/server/cards/search";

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
  TextField,
  useAction,
  useErrorText,
} from "./ui";

const MIN_LETTERS = 3;

/** Nome, depois edição, depois dados da cópia. Ao salvar, volta ao nome para a próxima carta. */
export function AddCard({ locations: initialLocations }: { locations: StorageLocation[] }) {
  const t = useTranslations("Collection");
  const errorText = useErrorText();
  const [locations, setLocations] = useState(initialLocations);
  const [card, setCard] = useState<CardMatch>();
  const [printings, setPrintings] = useState<Printing[]>([]);
  const [printing, setPrinting] = useState<Printing>();
  const [error, setError] = useState<string>();
  const [done, setDone] = useState<string>();
  // Condição, idioma e local continuam para a carta seguinte.
  const [values, setValues] = useState<ItemValues>({
    quantity: "1",
    finish: "nonfoil",
    condition: "NM",
    language: "pt",
    locationId: null,
    newLocation: null,
  });
  const [pending, run] = useAction();

  async function chooseCard(match: CardMatch) {
    setDone(undefined);
    setError(undefined);
    const result = await run(() => listPrintings(match.oracleId));
    if (!result) return;
    if (!result.ok) return setError(errorText(result.code));
    setCard(match);
    setPrintings(result.data);
    if (result.data.length === 1) choosePrinting(result.data[0]!);
  }

  function choosePrinting(chosen: Printing) {
    setPrinting(chosen);
    setValues((current) => ({
      ...current,
      quantity: "1",
      finish: chosen.finishes.includes(current.finish) ? current.finish : chosen.finishes[0]!,
      language: startingLanguage(chosen, current.language),
    }));
  }

  function restart() {
    setCard(undefined);
    setPrinting(undefined);
    setError(undefined);
  }

  return (
    <div className="space-y-6">
      <Link href="/colecao" className="inline-flex min-h-11 items-center underline">
        {t("addCard.back")}
      </Link>
      <h1 className="text-3xl font-semibold tracking-tight">{t("addCard.title")}</h1>
      <Message role="status">{done}</Message>
      <Message role="alert">{error}</Message>
      <StepPanel step={!card ? "card" : !printing ? "printing" : "copy"} className="space-y-6">
        {!card && (
          <CardSearch disabled={pending} onChoose={chooseCard} onType={() => setDone(undefined)} />
        )}
        {card && (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="text-xl font-semibold">{displayName(card)}</h2>
            <button type="button" onClick={restart} disabled={pending} className={buttonClass}>
              {t("addCard.otherCard")}
            </button>
          </div>
        )}
        {card && !printing && (
          <PrintingPicker
            name={displayName(card)}
            printings={printings}
            onChoose={choosePrinting}
          />
        )}
        {card && printing && (
          <CopyForm
            name={displayName(card)}
            printing={printing}
            pending={pending}
            run={run}
            values={values}
            onChange={setValues}
            locations={locations}
            onLocationCreated={(location) => setLocations((current) => [...current, location])}
            onOtherPrinting={printings.length > 1 ? () => setPrinting(undefined) : undefined}
            onSaved={(quantity) => {
              setDone(t("addCard.done", { name: displayName(card), quantity }));
              // O acabamento é de cada carta: não faz sentido repetir o da anterior.
              setValues((current) => ({ ...current, finish: "nonfoil" }));
              restart();
            }}
          />
        )}
      </StepPanel>
    </div>
  );
}

/** Mantém o idioma da carta anterior, a não ser que esta edição só exista em idiomas raros. */
function startingLanguage({ languages }: Printing, previous: string) {
  const known: readonly string[] = LANGUAGES;
  if (languages.includes(previous)) return previous;
  if (!languages.some((language) => known.includes(language))) return languages[0]!;
  return known.includes(previous) ? previous : "pt";
}

type SearchState =
  | { kind: "idle" | "searching" }
  | { kind: "found"; matches: CardMatch[] }
  | { kind: "failed"; code: string };

function CardSearch({
  disabled,
  onChoose,
  onType,
}: {
  /** Enquanto uma carta abre, escolher outra misturaria as duas. */
  disabled: boolean;
  onChoose: (match: CardMatch) => Promise<void>;
  onType: () => void;
}) {
  const t = useTranslations("Collection");
  const errorText = useErrorText();
  const [text, setText] = useState("");
  const [state, setState] = useState<SearchState>({ kind: "idle" });
  const short = [...text.trim()].length < MIN_LETTERS;

  useEffect(() => {
    if (short) return;
    // Uma resposta atrasada não pode trocar os resultados da busca mais nova.
    let current = true;
    const timer = setTimeout(async () => {
      setState({ kind: "searching" });
      const result = await searchCards(text);
      if (!current) return;
      setState(
        result.ok ? { kind: "found", matches: result.data } : { kind: "failed", code: result.code },
      );
    }, 300);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [text, short]);

  return (
    <div className="space-y-4">
      <TextField
        type="search"
        label={t("addCard.search")}
        value={text}
        autoFocus
        autoComplete="off"
        onChange={(event) => {
          setText(event.target.value);
          onType();
        }}
      />
      <p role="status" className={mutedClass}>
        {short && t("addCard.hint")}
        {!short && state.kind === "searching" && t("addCard.searching")}
        {!short && state.kind === "failed" && errorText(state.code)}
        {!short && state.kind === "found" && state.matches.length === 0 && t("addCard.none")}
      </p>
      {!short && state.kind === "found" && state.matches.length > 0 && (
        <ul
          aria-label={t("addCard.results")}
          className="divide-y divide-zinc-200 dark:divide-zinc-800"
        >
          {state.matches.map((match) => (
            <li key={match.oracleId}>
              <button
                type="button"
                onClick={() => onChoose(match)}
                disabled={disabled}
                className="block min-h-14 w-full py-2 text-left"
              >
                <span className="block font-medium">{displayName(match)}</span>
                {match.printedName && <span className={mutedClass}>{match.name}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function PrintingPicker({
  name,
  printings,
  onChoose,
}: {
  name: string;
  printings: Printing[];
  onChoose: (printing: Printing) => void;
}) {
  const t = useTranslations("Collection");
  const [filter, setFilter] = useState("");
  const wanted = normalizeText(filter);
  const shown = printings.filter(({ setName, setCode, collectorNumber }) =>
    normalizeText(`${setName} ${setCode} #${collectorNumber}`).includes(wanted),
  );

  return (
    <section className="space-y-4" aria-label={t("addCard.choosePrinting")}>
      <h3 className="font-medium">{t("addCard.choosePrinting")}</h3>
      {printings.length > 8 && (
        <TextField
          type="search"
          label={t("addCard.filterPrintings")}
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
        />
      )}
      {shown.length === 0 && <p className={mutedClass}>{t("addCard.noPrintings")}</p>}
      <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
        {shown.map((printing) => (
          <li
            key={printing.cardId}
            className="[contain-intrinsic-size:auto_20rem] [content-visibility:auto]"
          >
            <button
              type="button"
              onClick={() => onChoose(printing)}
              className="block w-full text-left"
            >
              <CardImage sources={[printing.imageUrl]} alt="" loading="lazy">
                <span className="font-medium">{name}</span>
              </CardImage>
              <span className="mt-1 block text-sm font-medium">{printing.setName}</span>
              <span className={mutedClass}>
                {t("printingYear", {
                  set: printing.setCode.toUpperCase(),
                  number: printing.collectorNumber,
                  year: printing.releasedAt.slice(0, 4),
                })}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function CopyForm({
  name,
  printing,
  pending,
  run,
  values,
  onChange,
  locations,
  onLocationCreated,
  onOtherPrinting,
  onSaved,
}: {
  name: string;
  printing: Printing;
  values: ItemValues;
  pending: boolean;
  run: ReturnType<typeof useAction>[1];
  onChange: Dispatch<SetStateAction<ItemValues>>;
  locations: StorageLocation[];
  onLocationCreated: (location: StorageLocation) => void;
  onOtherPrinting?: () => void;
  onSaved: (quantity: number) => void;
}) {
  const t = useTranslations("Collection");
  const errorText = useErrorText();
  const router = useRouter();
  const [error, setError] = useState<string>();
  const [errors, setErrors] = useState<ItemErrors>({});

  async function submit(event: FormEvent) {
    event.preventDefault();
    const quantity = parseQuantity(values.quantity, 1);
    setErrors({
      quantity: quantity === null ? t("fields.quantityError") : undefined,
      location: values.newLocation === null ? undefined : t("fields.pendingLocation"),
    });
    if (quantity === null || values.newLocation !== null) return;

    setError(undefined);
    const result = await run(() =>
      addItem({ cardId: printing.cardId, quantity, ...toItemAttributes(values) }),
    );
    if (!result) return;
    if (!result.ok) return setError(errorText(result.code));
    router.refresh();
    onSaved(result.data.quantity);
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-6 sm:grid-cols-[14rem_1fr]">
      <div className="mx-auto w-40 space-y-2 sm:w-full">
        <CardImage sources={[printing.imageUrl]} alt={name}>
          <span className="font-medium">{name}</span>
        </CardImage>
        <p className={mutedClass}>
          {printing.setName}{" "}
          {t("printing", {
            set: printing.setCode.toUpperCase(),
            number: printing.collectorNumber,
          })}
        </p>
        {onOtherPrinting && (
          <button
            type="button"
            onClick={onOtherPrinting}
            disabled={pending}
            className="min-h-11 underline"
          >
            {t("addCard.otherPrinting")}
          </button>
        )}
      </div>
      <div className="space-y-4">
        <ItemFields
          values={values}
          onChange={onChange}
          printing={printing}
          locations={locations}
          onLocationCreated={onLocationCreated}
          errors={errors}
        />
        <Message role="alert">{error}</Message>
        <RequiresConnection>
          <button type="submit" disabled={pending} className={`${primaryClass} w-full`}>
            {pending ? t("addCard.saving") : t("addCard.submit")}
          </button>
        </RequiresConnection>
      </div>
    </form>
  );
}
