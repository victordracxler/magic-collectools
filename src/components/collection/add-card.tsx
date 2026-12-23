"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState, type Dispatch, type FormEvent, type SetStateAction } from "react";

import { RequiresConnection } from "@/components/offline/connection-status";
import { ReadingWidth } from "@/components/page-main";
import { Button, textLinkClass } from "@/components/ui/button";
import { CardImage } from "@/components/ui/card-image";
import { CardPocket } from "@/components/ui/card-pocket";
import { TextField } from "@/components/ui/field";
import { Message } from "@/components/ui/message";
import { PageTitle } from "@/components/ui/page-title";
import { Sheet } from "@/components/ui/sheet";
import { addItem, listPrintings, searchCards, type StorageLocation } from "@/lib/collection-client";
import { smallImage } from "@/lib/card-image";
import { displayName } from "@/lib/collection-view";
import type { CardMatch, Printing } from "@/server/cards/search";

import {
  attributesFor,
  ItemFields,
  parseQuantity,
  toItemAttributes,
  type ItemErrors,
  type ItemValues,
} from "./item-fields";
import { PrintingPicker } from "./printing-picker";
import { StepPanel, useAction, useErrorText } from "./ui";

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
  // Muda a cada carta salva, para a busca recomeçar vazia e com o foco.
  const [round, setRound] = useState(0);

  async function chooseCard(match: CardMatch) {
    setDone(undefined);
    setError(undefined);
    const result = await run(() => listPrintings(match.oracleId));
    if (!result) return;
    if (!result.ok) return setError(errorText(result.code, "SEARCH_FAILED"));
    setCard(match);
    setPrinting(undefined);
    setPrintings(result.data);
    if (result.data.length === 1) choosePrinting(result.data[0]!);
  }

  function choosePrinting(chosen: Printing) {
    setPrinting(chosen);
    setValues((current) => ({
      ...current,
      ...attributesFor(chosen, current),
      quantity: "1",
    }));
  }

  return (
    <div className="space-y-6">
      <div className="-mt-2">
        <Link href="/colecao" className={textLinkClass}>
          {t("addCard.back")}
        </Link>
        <PageTitle>{t("addCard.title")}</PageTitle>
      </div>
      <Message role="status">{done}</Message>
      <Message role="alert">{error}</Message>
      <StepPanel step={`${card?.oracleId} ${printing ? "copy" : "printing"}`} className="space-y-6">
        <ReadingWidth>
          <CardSearch
            key={round}
            floating={Boolean(card)}
            disabled={pending}
            onChoose={chooseCard}
            onType={() => setDone(undefined)}
          />
        </ReadingWidth>
        {card && (
          <h2 className="mb-3 text-[1.5625rem] leading-tight font-bold">{displayName(card)}</h2>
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
            key={printing.cardId}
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
              setError(undefined);
              setCard(undefined);
              setPrinting(undefined);
              setRound((current) => current + 1);
            }}
          />
        )}
      </StepPanel>
    </div>
  );
}

type SearchState =
  | { kind: "idle" | "searching" }
  | { kind: "found"; matches: CardMatch[] }
  | { kind: "failed"; code: string };

/** Fica sempre na tela: com uma carta escolhida, serve para trocá-la por outra. */
function CardSearch({
  floating,
  disabled,
  onChoose,
  onType,
}: {
  /**
   * Com uma carta escolhida, os resultados só abrem durante o uso da busca, e por cima do formulário:
   * se o empurrassem, ele se moveria sob o clique ao fecharem.
   */
  floating: boolean;
  /** Enquanto uma carta abre, escolher outra misturaria as duas. */
  disabled: boolean;
  onChoose: (match: CardMatch) => Promise<void>;
  onType: () => void;
}) {
  const t = useTranslations("Collection");
  const errorText = useErrorText();
  const [text, setText] = useState("");
  const [state, setState] = useState<SearchState>({ kind: "idle" });
  const [using, setUsing] = useState(false);
  const open = !floating || using;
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
    <div
      // O Safari não dá foco a botões. Com isto, o foco vai para cá, e o toque em um resultado não
      // parece uma saída da busca.
      tabIndex={-1}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setUsing(false);
      }}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !floating) return;
        event.preventDefault();
        // Fecha a lista por `onBlur`; com o foco no campo, tocar nele não a abriria de novo.
        (event.target as HTMLElement).blur();
      }}
      className="relative space-y-4 outline-none"
    >
      <TextField
        type="search"
        label={t("addCard.search")}
        value={text}
        autoFocus
        autoComplete="off"
        onFocus={(event) => {
          setUsing(true);
          // Digitar já substitui o nome anterior.
          if (floating) event.currentTarget.select();
        }}
        onChange={(event) => {
          setText(event.target.value);
          setUsing(true);
          onType();
        }}
      />
      <div
        className={
          floating && open
            ? "absolute inset-x-0 top-full z-10 mt-1 max-h-[60vh] space-y-2 overflow-y-auto rounded-sheet border border-line bg-sheet p-3 shadow-sheet"
            : "space-y-4"
        }
      >
        <p role="status" className="text-sm text-muted">
          {open && short && t("addCard.hint")}
          {open && !short && state.kind === "searching" && t("addCard.searching")}
          {open && !short && state.kind === "failed" && errorText(state.code, "SEARCH_FAILED")}
          {open &&
            !short &&
            state.kind === "found" &&
            state.matches.length === 0 &&
            t("addCard.none")}
        </p>
        {open && !short && state.kind === "found" && state.matches.length > 0 && (
          <ul aria-label={t("addCard.results")} className="divide-y divide-line">
            {state.matches.map((match) => (
              <li key={match.oracleId}>
                <button
                  type="button"
                  onClick={() => void onChoose(match).then(() => setUsing(false))}
                  disabled={disabled}
                  className="flex min-h-14 w-full items-center gap-4 py-2 text-left disabled:opacity-60"
                >
                  <ResultPhoto imageUrl={match.imageUrl} />
                  <span className="min-w-0">
                    <span className="block font-semibold">{displayName(match)}</span>
                    {match.printedName && <span className="text-sm text-muted">{match.name}</span>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

const ENLARGED = { width: 320, height: 446, margin: 8 };

/** Foto de um resultado. Com o mouse sobre ela, a carta aparece ampliada depois do nome. */
function ResultPhoto({ imageUrl }: { imageUrl: string | null }) {
  const [position, setPosition] = useState<{ left: number; top: number }>();
  const small = imageUrl && smallImage(imageUrl);

  function enlarge(photo: HTMLElement) {
    const { width, height, margin } = ENLARGED;
    const { top, bottom } = photo.getBoundingClientRect();
    const { right } = (photo.nextElementSibling ?? photo).getBoundingClientRect();
    const fit = (value: number, limit: number) => Math.max(margin, Math.min(value, limit - margin));
    setPosition({
      left: fit(right + 2 * margin, window.innerWidth - width),
      top: fit((top + bottom - height) / 2, window.innerHeight - height),
    });
  }

  return (
    <span
      className="w-16 shrink-0"
      onPointerEnter={(event) => {
        // No toque, a foto faz parte do botão que escolhe a carta.
        if (event.pointerType === "mouse") enlarge(event.currentTarget);
      }}
      onPointerLeave={() => setPosition(undefined)}
    >
      <CardImage key={imageUrl} sources={[small]} alt="" loading="lazy" />
      {imageUrl && position && (
        // `fixed` para não ser cortada pela rolagem da lista.
        <span
          className="pointer-events-none fixed z-20"
          style={{ ...position, width: ENLARGED.width }}
        >
          <CardImage
            sources={[imageUrl, small]}
            alt=""
            // A foto pequena já está carregada: aparece até a grande chegar.
            style={{ backgroundImage: `url("${small}")` }}
            className="bg-cover shadow-sheet"
          />
        </span>
      )}
    </span>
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
    if (!result.ok) return setError(errorText(result.code, "SAVE_FAILED"));
    router.refresh();
    onSaved(result.data.quantity);
  }

  return (
    <ReadingWidth>
      <Sheet>
        <form onSubmit={submit} noValidate className="grid gap-6 sm:grid-cols-[14rem_1fr]">
          <div className="mx-auto w-40 space-y-2 sm:w-full">
            <CardPocket>
              <CardImage sources={[printing.imageUrl]} alt={name}>
                <span className="font-medium">{name}</span>
              </CardImage>
            </CardPocket>
            <p className="text-sm text-muted">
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
                className={textLinkClass}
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
              <Button type="submit" variant="primary" disabled={pending} className="w-full">
                {pending ? t("addCard.saving") : t("addCard.submit")}
              </Button>
            </RequiresConnection>
          </div>
        </form>
      </Sheet>
    </ReadingWidth>
  );
}
