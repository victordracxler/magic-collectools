"use client";

import { useSyncExternalStore } from "react";

/** Uma escolha de como ver as cartas, guardada neste aparelho. A primeira opção é a padrão. */
function devicePreference<Option extends string>(key: string, options: [Option, ...Option[]]) {
  const listeners = new Set<() => void>();
  // Vale enquanto a página está aberta, caso o navegador recuse o armazenamento.
  let current: Option | undefined;

  function read(): Option {
    if (current) return current;
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(key);
    } catch {
      // Sem armazenamento, fica a opção padrão.
    }
    current = options.find((option) => option === saved) ?? options[0];
    return current;
  }

  function set(option: Option) {
    current = option;
    try {
      localStorage.setItem(key, option);
    } catch {
      // A escolha só não fica guardada para a próxima visita.
    }
    listeners.forEach((notify) => notify());
  }

  function subscribe(onChange: () => void) {
    listeners.add(onChange);
    return () => void listeners.delete(onChange);
  }

  return function useDevicePreference() {
    const option = useSyncExternalStore<Option>(subscribe, read, () => options[0]);
    return [option, set] as const;
  };
}

export const useViewMode = devicePreference("colecao-visao", ["grid", "list"]);
/** Cada item em separado ou as edições da mesma carta juntas. */
export const useGrouping = devicePreference("colecao-agrupar", ["item", "card"]);
/** Em separado da coleção: quem a vê em grade pode querer os decks em lista (REQ-DEC-12). */
export const useDeckViewMode = devicePreference("deck-visao", ["list", "grid"]);
