"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState, type ReactNode } from "react";

import { useErrorText } from "@/components/collection/ui";
import { Button, buttonClass, optionClass } from "@/components/ui/button";
import { CardImage } from "@/components/ui/card-image";
import { Dialog } from "@/components/ui/dialog";
import { TextField } from "@/components/ui/field";
import { Message } from "@/components/ui/message";
import { smallImage } from "@/lib/card-image";
import { listCollection, type Result } from "@/lib/collection-client";
import { applyView, DEFAULT_VIEW, displayName, groupCards } from "@/lib/collection-view";
import type { Snapshot } from "@/lib/offline/snapshot";
import type { CardMatch } from "@/server/cards/search";

import { useCardSearch } from "./use-card-search";

/** Linhas na tela de uma vez; para achar as outras, digita-se o nome. */
const SHOWN = 50;

/** De onde vêm as cartas: só as que a pessoa tem ou qualquer uma que exista (REQ-CMP-06). */
export type CardSource = "collection" | "all";

type ResultsProps = {
  /** O nome digitado. */
  name: string;
  /** `oracleId` das cartas já escolhidas. */
  exclude: string[];
  onPick: (cardId: string) => void;
};

/** Escolhe uma carta para a comparação. */
export function CardPicker({
  sources,
  source,
  onSource,
  onClose,
  ...results
}: {
  sources: CardSource[];
  source: CardSource;
  onSource: (source: CardSource) => void;
  onClose: () => void;
} & Omit<ResultsProps, "name">) {
  const t = useTranslations("Comparison.picker");
  // Fica aqui para continuar o mesmo ao trocar de origem.
  const [name, setName] = useState("");

  return (
    <Dialog variant="full" label={t("title")} closeLabel={t("close")} onClose={onClose}>
      <div className="space-y-4 px-5 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[calc(2rem+env(safe-area-inset-bottom))] sm:min-h-[32rem]">
        {/* Ao lado do botão de voltar da janela. */}
        <h2 className="flex min-h-11 items-center pl-12 text-xl leading-tight font-bold">
          {t("title")}
        </h2>
        <div
          role="group"
          aria-label={t("source")}
          className="flex rounded-control border border-muted"
        >
          {sources.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={option === source}
              onClick={() => onSource(option)}
              className={`${optionClass} flex-1`}
            >
              {t(option)}
            </button>
          ))}
        </div>
        <TextField
          type="search"
          label={t("search")}
          value={name}
          autoFocus
          autoComplete="off"
          onChange={(event) => setName(event.target.value)}
        />
        {source === "collection" ? (
          <FromCollection name={name} {...results} />
        ) : (
          <FromAll name={name} {...results} />
        )}
      </div>
    </Dialog>
  );
}

function FromCollection({ name, exclude, onPick }: ResultsProps) {
  const t = useTranslations("Comparison.picker");
  const tCollection = useTranslations("Collection");
  const tOffline = useTranslations("Offline");
  const errorText = useErrorText();
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<Result<Snapshot>>();

  useEffect(() => {
    let current = true;
    void listCollection().then((answer) => {
      if (current) setResult(answer);
    });
    return () => {
      current = false;
    };
  }, [attempt]);

  const groups = useMemo(() => {
    const view = { ...DEFAULT_VIEW, name };
    return result?.ok ? groupCards(applyView(result.data.cards, view), view) : [];
  }, [result, name]);

  if (result && !result.ok) {
    return (
      <>
        <Message role="alert">{errorText(result.code, "SEARCH_FAILED")}</Message>
        <Button
          onClick={() => {
            setResult(undefined);
            setAttempt(attempt + 1);
          }}
        >
          {tOffline("retry")}
        </Button>
      </>
    );
  }
  if (result?.data.cards.length === 0) {
    return (
      <>
        <p className="font-semibold">{tCollection("empty")}</p>
        <p className="text-muted">{t("emptyHint")}</p>
        <Link href="/colecao/adicionar" className={buttonClass("outline")}>
          {t("register")}
        </Link>
      </>
    );
  }
  return (
    <>
      <Status>
        {!result && t("loading")}
        {result && groups.length === 0 && t("none")}
        {groups.length > SHOWN && t("first", { shown: SHOWN, total: groups.length })}
      </Status>
      <Choices
        cards={groups.slice(0, SHOWN).map(({ items: [card], copies }) => ({
          ...card,
          cardId: card.scryfallId,
          note: tCollection("copies", { quantity: copies }),
        }))}
        exclude={exclude}
        onPick={onPick}
      />
    </>
  );
}

function FromAll({ name, exclude, onPick }: ResultsProps) {
  const t = useTranslations("Collection.addCard");
  const errorText = useErrorText();
  const { short, state } = useCardSearch(name);
  const matches = !short && state.kind === "found" ? state.matches : [];

  return (
    <>
      <Status>
        {short && t("hint")}
        {!short && state.kind === "searching" && t("searching")}
        {!short && state.kind === "failed" && errorText(state.code, "SEARCH_FAILED")}
        {!short && state.kind === "found" && matches.length === 0 && t("none")}
      </Status>
      <Choices cards={matches} exclude={exclude} onPick={onPick} />
    </>
  );
}

/** Fica sempre na tela, para o leitor de tela anunciar a mudança. */
function Status({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="text-sm text-muted">
      {children}
    </p>
  );
}

type Choice = CardMatch & {
  /** O que mais se diz da carta, na ponta da linha. */
  note?: string;
};

function Choices({
  cards,
  exclude,
  onPick,
}: { cards: Choice[] } & Pick<ResultsProps, "exclude" | "onPick">) {
  const t = useTranslations("Comparison.picker");
  if (cards.length === 0) return null;
  return (
    <ul aria-label={t("results")} className="divide-y divide-line">
      {cards.map((card) => {
        // A mesma carta não entra duas vezes, nem em outra edição.
        const present = exclude.includes(card.oracleId);
        return (
          <li key={card.oracleId}>
            <button
              type="button"
              onClick={() => onPick(card.cardId)}
              disabled={present}
              className="flex min-h-14 w-full items-center gap-4 py-2 text-left disabled:opacity-60"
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
                <span className="block font-semibold break-words">{displayName(card)}</span>
                {card.printedName && <span className="block text-sm text-muted">{card.name}</span>}
              </span>
              <span className="shrink-0 text-sm text-muted">
                {present ? t("present") : card.note}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
