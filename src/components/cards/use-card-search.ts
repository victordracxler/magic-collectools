import { useEffect, useRef, useState } from "react";

import { canSearchAll, invertedCost, NO_FILTERS, type CardFilters } from "@/lib/card-filters";
import { searchCards } from "@/lib/collection-client";
import type { OwnedMatch } from "@/server/cards/search";

export type CardSearchState =
  | { kind: "idle" | "searching" }
  | {
      kind: "found";
      matches: OwnedMatch[];
      /** Quantas existem, contando as que ainda não vieram. */
      total: number;
      loadingMore?: boolean;
      /** Código da falha ao pedir a página seguinte; as cartas que já vieram continuam. */
      moreFailed?: string;
    }
  | { kind: "failed"; code: string };

/**
 * Busca em todas as cartas enquanto a pessoa digita ou filtra. `short`: o nome tem menos de 3
 * letras, ou não há nome nem filtro.
 */
export function useCardSearch(
  text: string,
  filters: CardFilters = NO_FILTERS,
  { paused = false }: { paused?: boolean } = {},
) {
  const [state, setState] = useState<CardSearchState>({ kind: "idle" });
  const short = !canSearchAll(text, filters);
  const idle = short || paused || invertedCost(filters);
  // Muda a cada busca: a resposta de uma anterior não pode trocar os resultados da mais nova.
  const round = useRef(0);
  const page = useRef(1);

  useEffect(() => {
    const own = ++round.current;
    if (idle) return;
    const timer = setTimeout(async () => {
      setState({ kind: "searching" });
      const result = await searchCards({ name: text, filters });
      if (round.current !== own) return;
      page.current = 1;
      setState(
        result.ok
          ? { kind: "found", matches: result.data.cards, total: result.data.total }
          : { kind: "failed", code: result.code },
      );
    }, 300);
    return () => clearTimeout(timer);
  }, [text, filters, idle]);

  /** Acrescenta a página seguinte. */
  async function showMore() {
    if (state.kind !== "found" || state.loadingMore) return;
    const own = round.current;
    setState({ ...state, loadingMore: true, moreFailed: undefined });
    const result = await searchCards({ name: text, filters, page: page.current + 1 });
    if (round.current !== own) return;
    if (result.ok) page.current++;
    setState((current) => {
      if (current.kind !== "found") return current;
      if (!result.ok) return { ...current, loadingMore: false, moreFailed: result.code };
      // Uma recarga da base entre as duas páginas pode repetir cartas.
      const known = new Set(current.matches.map(({ oracleId }) => oracleId));
      const added = result.data.cards.filter(({ oracleId }) => !known.has(oracleId));
      const matches = [...current.matches, ...added];
      // Página vazia: não há mais nada, mesmo que a conta dissesse que sim.
      const total = result.data.cards.length > 0 ? current.total : matches.length;
      return { ...current, matches, total, loadingMore: false };
    });
  }

  /** Troca o que a pessoa tem de uma carta que já está na tela, depois de uma gravação. */
  function updateOwned(oracleId: string, owned: Pick<OwnedMatch, "owned" | "decks">) {
    setState((current) =>
      current.kind === "found"
        ? {
            ...current,
            matches: current.matches.map((match) =>
              match.oracleId === oracleId ? { ...match, ...owned } : match,
            ),
          }
        : current,
    );
  }

  return { short, state, showMore, updateOwned };
}
