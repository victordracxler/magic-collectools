"use client";

import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { useOnline } from "./use-online";

export function ConnectionStatus() {
  const t = useTranslations("Offline");
  const online = useOnline();

  // Fica sempre na página para o leitor de tela anunciar a mudança.
  return (
    <div role="status">
      {!online && (
        <p className="bg-warning px-4 py-1.5 text-center text-sm font-semibold text-on-warning">
          {t("noConnection")}
        </p>
      )}
    </div>
  );
}

/** Envolve toda ação que grava dados: sem conexão, ela fica desabilitada e diz o motivo. */
export function RequiresConnection({ children }: { children: ReactNode }) {
  const t = useTranslations("Offline");
  const online = useOnline();

  return (
    <div className="flex flex-col">
      <fieldset disabled={!online} className="contents">
        {children}
      </fieldset>
      {!online && <span className="mt-1 text-sm text-muted">{t("requiresConnection")}</span>}
    </div>
  );
}
