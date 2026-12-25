"use client";

import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition, type CSSProperties, type ReactNode } from "react";

import { CardFaces } from "@/components/collection/card-info";
import { StepPanel } from "@/components/collection/ui";
import { useOnline } from "@/components/offline/use-online";
import { Button, textLinkClass } from "@/components/ui/button";
import { Message } from "@/components/ui/message";
import { PageTitle } from "@/components/ui/page-title";
import { Sheet } from "@/components/ui/sheet";
import { COMPARISON_MAX, type CardFace } from "@/lib/cards";
import { comparisonPath } from "@/lib/navigation";
import type { CardSide, ComparedCard } from "@/server/cards/comparison";

import { CardPicker, type CardSource } from "./card-picker";
import { ManaText } from "./mana-text";

/** Quantas cartas cabem lado a lado no celular. */
const MOBILE_MAX = 2;

/** Uma carta com os textos já no idioma escolhido. */
type Column = { card: ComparedCard; side: CardSide; language: "pt" | "en" };

/** Cartas em colunas e informações em linhas. A partir de 1.024 px, vale a disposição do PC. */
export function ComparisonTable({ cards, ignored }: { cards: ComparedCard[]; ignored: number }) {
  const t = useTranslations("Comparison");
  const tOffline = useTranslations("Offline");
  const router = useRouter();
  const online = useOnline();
  const [pending, startTransition] = useTransition();
  const [picking, setPicking] = useState(false);
  // Fica aqui para a próxima carta vir da mesma origem.
  const [source, setSource] = useState<CardSource>("collection");
  const [english, setEnglish] = useState(false);
  const ids = cards.map(({ id }) => id);

  /** Cada troca é um endereço novo: Voltar a desfaz, e recarregar a mantém. */
  function show(next: string[]) {
    // Até a tela se atualizar, `ids` ainda é o de antes.
    if (pending) return;
    startTransition(() => router.push(comparisonPath(next), { scroll: false }));
  }

  const addButton = { disabled: !online, onClick: () => !pending && setPicking(true) };
  const columns = cards.map((card): Column => {
    const translated = english ? null : card.pt;
    return { card, side: translated ?? card.en, language: translated ? "pt" : "en" };
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <PageTitle>{t("title")}</PageTitle>
        <div className="flex items-center gap-5">
          {cards.length >= COMPARISON_MAX && (
            <p className="hidden text-muted lg:block">{t("maxDesktop")}</p>
          )}
          {cards.some(({ pt }) => pt) && (
            <Button onClick={() => setEnglish(!english)}>
              {t(english ? "seePortuguese" : "seeEnglish")}
            </Button>
          )}
        </div>
      </div>
      <Message role="status">
        {ignored > 0 && t("ignored", { count: ignored, max: COMPARISON_MAX })}
      </Message>
      {!online && <p className="text-sm text-muted">{tOffline("requiresConnection")}</p>}
      {cards.length >= MOBILE_MAX && (
        <div className="space-y-1 text-sm text-muted lg:hidden">
          {cards.length > MOBILE_MAX && <p>{t("scroll", { count: cards.length })}</p>}
          <p>{t("maxMobile")}</p>
        </div>
      )}
      <StepPanel step={ids.join()}>
        {cards.length === 0 ? (
          <Sheet className="max-w-[672px] space-y-4 sm:p-6">
            <p>{t("empty")}</p>
            <Button variant="primary" {...addButton}>
              {t("add")}
            </Button>
          </Sheet>
        ) : (
          <Table
            columns={columns}
            english={english}
            addButton={addButton}
            onRemove={online ? (id) => show(ids.filter((one) => one !== id)) : undefined}
          />
        )}
      </StepPanel>
      {picking && (
        <CardPicker
          sources={["collection", "all"]}
          source={source}
          onSource={setSource}
          exclude={cards.map(({ oracleId }) => oracleId)}
          onPick={(id) => {
            setPicking(false);
            show([...ids, id]);
          }}
          onClose={() => setPicking(false)}
        />
      )}
    </div>
  );
}

function Table({
  columns,
  english,
  addButton,
  onRemove,
}: {
  columns: Column[];
  english: boolean;
  addButton: { disabled: boolean; onClick: () => void };
  /** Ausente sem conexão, porque a tela não teria como se atualizar. */
  onRemove?: (cardId: string) => void;
}) {
  const t = useTranslations("Comparison");
  const tCollection = useTranslations("Collection");
  const facesRow = (label: string, render: (face: CardFace) => ReactNode) => (
    <InfoRow
      label={label}
      values={columns.map(({ side }) => faceValues(side.faces, render))}
      languages={columns.map(({ language }) => language)}
    />
  );

  return (
    // No celular a tabela rola para o lado até as cartas que não cabem. A folga em volta deixa à
    // mostra o contorno do foco.
    <div className="-mx-4 overflow-x-auto px-4 py-1 sm:-mx-8 sm:px-8 lg:mx-0 lg:overflow-visible lg:rounded-sheet lg:bg-sheet lg:p-6 lg:shadow-sheet">
      {/* Com `grid` nas linhas, o navegador deixa de tratar isto como tabela: os papéis vão escritos. */}
      <table
        role="table"
        aria-label={t("title")}
        style={{ "--columns": Math.max(MOBILE_MAX, columns.length) } as CSSProperties}
        className="block w-[calc(var(--columns)*(50%+0.5rem)-1rem)] text-left lg:w-full"
      >
        <thead role="rowgroup" className="block">
          <tr role="row" className={rowClass}>
            <RowTitle hidden>{t("rows.image")}</RowTitle>
            {columns.map(({ card, side }) => (
              <td key={card.id} role="cell" className="min-w-0">
                <CardPhoto side={side} onRemove={onRemove && (() => onRemove(card.id))} />
              </td>
            ))}
            {columns.length < COMPARISON_MAX && (
              <td
                role="cell"
                className={`min-w-0 lg:max-w-[16.25rem] lg:pr-12 ${
                  columns.length >= MOBILE_MAX ? "hidden lg:block" : ""
                }`}
              >
                <button
                  type="button"
                  {...addButton}
                  className="flex aspect-[212/289] w-full items-center justify-center rounded-pocket border-2 border-dashed border-muted p-2 text-center font-semibold enabled:hover:bg-pocket disabled:opacity-60"
                >
                  {t("add")}
                </button>
              </td>
            )}
          </tr>
          <tr role="row" className={`${rowClass} pt-3 pb-4`}>
            <RowTitle hidden>{t("rows.name")}</RowTitle>
            {columns.map(({ card, side, language }) => (
              <th
                key={card.id}
                role="columnheader"
                scope="col"
                className="min-w-0 text-xl leading-tight font-bold break-words lg:text-[1.375rem]"
              >
                <span lang={language}>{side.name}</span>
                {!card.pt && !english && (
                  <span className="mt-1 block text-sm font-normal text-muted">
                    {t("onlyEnglish")}
                  </span>
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody role="rowgroup" className="block">
          {facesRow(
            t("rows.cost"),
            ({ manaCost }) =>
              manaCost && (
                <span className="text-[1.2rem]">
                  <ManaText text={manaCost} />
                </span>
              ),
          )}
          {facesRow(t("rows.type"), ({ typeLine }) => typeLine && <strong>{typeLine}</strong>)}
          {facesRow(
            t("rows.text"),
            ({ text }) =>
              text && (
                <span className="whitespace-pre-line">
                  <ManaText text={text} />
                </span>
              ),
          )}
          {facesRow(t("rows.attributes"), (face) => attributes(face, t))}
          <InfoRow
            label={t("rows.owned")}
            values={columns.map(({ card }) => (
              <strong key={card.id}>{t("copies", { quantity: card.owned })}</strong>
            ))}
          />
          {columns.some(({ card }) => card.decks.length > 0) && (
            <InfoRow
              label={t("rows.decks")}
              values={columns.map(({ card: { id, decks } }) =>
                decks.length === 0 ? (
                  t("noDeck")
                ) : (
                  <ul key={id}>
                    {decks.map(({ name, quantity }, index) => (
                      <li key={index}>{tCollection("detail.inDeck", { deck: name, quantity })}</li>
                    ))}
                  </ul>
                ),
              )}
            />
          )}
        </tbody>
      </table>
    </div>
  );
}

/** As quatro colunas do PC existem sempre, para as cartas não mudarem de largura. */
const rowClass =
  "grid grid-cols-[repeat(var(--columns),minmax(0,1fr))] gap-x-4 lg:grid-cols-[7rem_repeat(4,minmax(0,1fr))] lg:gap-x-6";

/** À esquerda no PC. No celular fica acima dos valores e parado, enquanto a tabela rola. */
function RowTitle({ hidden = false, children }: { hidden?: boolean; children: ReactNode }) {
  return (
    <th
      role="rowheader"
      scope="row"
      className="sticky left-0 col-span-full w-fit self-start text-sm font-normal text-muted lg:static lg:col-span-1 lg:leading-6"
    >
      {hidden ? <span className="sr-only">{children}</span> : children}
    </th>
  );
}

/** Some quando nenhuma das cartas tem a informação. */
function InfoRow({
  label,
  values,
  languages,
}: {
  label: string;
  /** Um por carta, na ordem das colunas. */
  values: ReactNode[];
  /** Idioma de cada valor, quando ele vem da carta. */
  languages?: Column["language"][];
}) {
  const t = useTranslations("Comparison");
  if (!values.some(Boolean)) return null;
  return (
    <tr role="row" className={`${rowClass} border-t border-line pt-3 pb-4 lg:py-4`}>
      <RowTitle>{label}</RowTitle>
      {values.map((value, index) => (
        <td
          key={index}
          role="cell"
          lang={value ? languages?.[index] : undefined}
          className="min-w-0 break-words"
        >
          {value || <span className="text-muted">{t("none")}</span>}
        </td>
      ))}
    </tr>
  );
}

/** O dado de cada face que o tem; com mais de uma face, cada um leva o nome da sua. */
function faceValues(faces: CardFace[], render: (face: CardFace) => ReactNode) {
  const values = faces.flatMap((face) => {
    const value = render(face);
    return value ? [{ name: face.name, value }] : [];
  });
  if (values.length === 0) return null;
  if (faces.length === 1) return values[0]!.value;
  return (
    <div className="space-y-3">
      {values.map(({ name, value }, index) => (
        <div key={index}>
          <p className="text-sm text-muted">{name}</p>
          {value}
        </div>
      ))}
    </div>
  );
}

function attributes(
  { power, toughness, loyalty, defense }: CardFace,
  t: ReturnType<typeof useTranslations<"Comparison">>,
) {
  const found = [
    { label: t("power"), value: power && toughness && `${power}/${toughness}` },
    { label: t("loyalty"), value: loyalty },
    { label: t("defense"), value: defense },
  ].filter(({ value }) => value);
  if (found.length === 0) return null;
  return found.map(({ label, value }) => (
    <span key={label} lang="pt-BR" className="block">
      {label} <strong>{value}</strong>
    </span>
  ));
}

/** A imagem e, ao lado dela no PC ou embaixo no celular, o botão de retirar a carta. */
function CardPhoto({ side, onRemove }: { side: CardSide; onRemove?: () => void }) {
  const t = useTranslations("Comparison");
  const [turned, setTurned] = useState(false);
  const { name, imageUrl, imageBackUrl } = side;
  return (
    <div className="lg:flex lg:items-start lg:gap-1">
      <div className="min-w-0 lg:max-w-[13.25rem] lg:flex-1">
        <CardFaces
          key={`${imageUrl}|${imageBackUrl}`}
          card={{ name, printedName: null, imageUrl, imageBackUrl }}
          back={turned && imageBackUrl !== null}
          onBack={setTurned}
          large
        />
      </div>
      <button
        type="button"
        aria-label={t("removeCard", { name })}
        onClick={onRemove}
        disabled={!onRemove}
        className={`${textLinkClass} shrink-0 rounded-control text-muted enabled:hover:text-ink lg:justify-center`}
      >
        <span className="lg:hidden">{t("remove")}</span>
        <svg viewBox="0 0 16 16" aria-hidden="true" className="hidden size-5 lg:block">
          <path
            d="M4 4l8 8M12 4l-8 8"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      </button>
    </div>
  );
}
