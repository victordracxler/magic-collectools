"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, type ReactNode } from "react";

import { useErrorText } from "@/components/collection/ui";
import { Button } from "@/components/ui/button";
import { Message } from "@/components/ui/message";
import { countActive, invertedCost, type CardFilters } from "@/lib/card-filters";

import type { useCardSearch } from "./use-card-search";

type Search = ReturnType<typeof useCardSearch>;

/** Fica sempre na tela, para o leitor de tela anunciar a mudança. */
export function SearchStatus({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="text-sm text-muted">
      {children}
    </p>
  );
}

/** Em que pé está a busca em todas as cartas ou, quando ela termina, quantas achou. */
export function AllCardsStatus({
  search: { short, state },
  filters,
}: {
  search: Search;
  filters: CardFilters;
}) {
  const t = useTranslations("Search");
  const errorText = useErrorText();
  return (
    <SearchStatus>
      {invertedCost(filters)
        ? t("fixCost")
        : short
          ? t(countActive(filters) > 0 ? "shortName" : "hint")
          : state.kind === "searching"
            ? t("searching")
            : state.kind === "failed"
              ? errorText(state.code, "SEARCH_FAILED")
              : state.kind === "found" && t("total", { count: state.total })}
    </SearchStatus>
  );
}

/** As cartas a mostrar; nenhuma enquanto não há o que buscar. */
export const matchesOf = ({ short, state }: Search, filters: CardFilters) =>
  !short && !invertedCost(filters) && state.kind === "found" ? state.matches : [];

/**
 * "Mostrar mais", embaixo da lista. O foco continua no botão enquanto houver mais; quando ele some, vai
 * à primeira das cartas novas.
 */
export function MoreCards({ search: { state, showMore } }: { search: Search }) {
  const t = useTranslations("Search");
  const errorText = useErrorText();
  const ref = useRef<HTMLDivElement>(null);
  /** Quantas cartas havia quando a pessoa pediu mais, com o foco no botão. */
  const asked = useRef<number>(undefined);
  const shown = state.kind === "found" ? state.matches.length : 0;
  const total = state.kind === "found" ? state.total : 0;

  useEffect(() => {
    const from = asked.current;
    if (from === undefined || shown <= from) return;
    asked.current = undefined;
    if (shown < total || document.activeElement !== document.body) return;
    const list = ref.current?.parentElement?.querySelector("[data-results]");
    list?.children[from]?.querySelector<HTMLElement>("button:enabled")?.focus();
  }, [shown, total]);

  if (state.kind !== "found") return null;
  return (
    <div ref={ref} className="space-y-3 empty:hidden">
      {state.moreFailed && (
        <Message role="alert">{errorText(state.moreFailed, "SEARCH_FAILED")}</Message>
      )}
      {shown < total && (
        <div className="flex flex-col items-center gap-2">
          <p className="text-sm text-muted">{t("shown", { shown, total })}</p>
          <Button
            aria-disabled={state.loadingMore}
            onClick={() => {
              asked.current = shown;
              void showMore();
            }}
            className="w-full max-w-sm"
          >
            {t(state.loadingMore ? "loadingMore" : "more")}
          </Button>
        </div>
      )}
    </div>
  );
}
