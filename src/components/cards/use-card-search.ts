import { useEffect, useState } from "react";

import { searchCards } from "@/lib/collection-client";
import type { CardMatch } from "@/server/cards/search";

const MIN_LETTERS = 3;

export type CardSearchState =
  | { kind: "idle" | "searching" }
  | { kind: "found"; matches: CardMatch[] }
  | { kind: "failed"; code: string };

/** Busca em todas as cartas enquanto a pessoa digita. `short`: faltam letras para buscar. */
export function useCardSearch(text: string): { short: boolean; state: CardSearchState } {
  const [state, setState] = useState<CardSearchState>({ kind: "idle" });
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

  return { short, state };
}
