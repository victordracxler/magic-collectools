"use client";

import { useSyncExternalStore } from "react";

export type ViewMode = "list" | "grid";

const KEY = "colecao-visao";
const listeners = new Set<() => void>();
// Vale enquanto a página está aberta, caso o navegador recuse o armazenamento.
let current: ViewMode | undefined;

function read(): ViewMode {
  if (current) return current;
  try {
    current = localStorage.getItem(KEY) === "grid" ? "grid" : "list";
  } catch {
    current = "list";
  }
  return current;
}

function setMode(mode: ViewMode) {
  current = mode;
  try {
    localStorage.setItem(KEY, mode);
  } catch {
    // A escolha só não fica guardada para a próxima visita.
  }
  listeners.forEach((notify) => notify());
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  return () => void listeners.delete(onChange);
}

/** Lista ou grade, como a pessoa deixou neste aparelho. */
export function useViewMode() {
  const mode = useSyncExternalStore<ViewMode>(subscribe, read, () => "list");
  return [mode, setMode] as const;
}
