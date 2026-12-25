"use client";

import { useEffect, useLayoutEffect, useSyncExternalStore, type ReactNode } from "react";

import {
  adoptTheme,
  hasPendingTheme,
  subscribeTheme,
  syncTheme,
  themeInUse,
} from "@/lib/offline/theme-choice";
import { DEVICE_BAR_ATTRIBUTE } from "@/lib/offline/theme-script";
import { barColors, themeMark, type Theme } from "@/lib/theme";

type Account = { id: string; theme: Theme | null };

/**
 * Marca a área do app com o tema em uso, que `globals.css` leva à página inteira, e mantém o
 * aparelho e a conta de acordo. `account` traz o tema que veio do servidor; sem ela, em `/offline`,
 * vale o que está guardado no aparelho.
 */
export function ThemeSync({ account, children }: { account?: Account; children: ReactNode }) {
  const userId = account?.id;
  const fromServer = account?.theme ?? null;
  const theme = useSyncExternalStore(
    subscribeTheme,
    () => currentTheme(userId, fromServer),
    () => fromServer,
  );

  // Antes de a tela aparecer, para um registro antigo do aparelho não piscar por cima do atual.
  useLayoutEffect(() => {
    if (userId !== undefined) adoptTheme(userId, fromServer);
  }, [userId, fromServer]);

  useLayoutEffect(() => {
    // Lê de novo: ao abrir `/offline`, `theme` ainda é o da página estática, igual para todos.
    showBarColors(currentTheme(userId, fromServer));
    return () => removeBarColors();
  }, [theme, userId, fromServer]);

  useEffect(() => {
    // Com conta, a página acabou de trazer o tema dela; só falta mandar o que ficou pendente.
    if (userId === undefined || hasPendingTheme()) void syncTheme();
    const reconnect = () => void syncTheme();
    window.addEventListener("online", reconnect);
    return () => window.removeEventListener("online", reconnect);
  }, [userId]);

  return (
    // `/offline` põe a marca antes de o React assumir a página, que por isso já difere do HTML.
    <div data-theme={themeMark(theme)} className="contents" suppressHydrationWarning>
      {children}
    </div>
  );
}

function currentTheme(userId: string | undefined, fromServer: Theme | null) {
  const inUse = themeInUse(userId);
  return inUse === undefined ? fromServer : inUse;
}

/** O navegador usa a primeira marca que vale, então as nossas vão antes das que vieram na página. */
function showBarColors(theme: Theme | null) {
  removeBarColors();
  const marks = barColors(theme).map(({ media, color }) => {
    const mark = document.createElement("meta");
    mark.name = "theme-color";
    if (media) mark.media = media;
    mark.content = color;
    mark.setAttribute(DEVICE_BAR_ATTRIBUTE, "");
    return mark;
  });
  document.head.prepend(...marks);
}

const removeBarColors = () =>
  document.head.querySelectorAll(`meta[${DEVICE_BAR_ATTRIBUTE}]`).forEach((mark) => mark.remove());
