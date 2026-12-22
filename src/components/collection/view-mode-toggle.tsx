"use client";

import { useTranslations } from "next-intl";

import { useViewMode } from "./use-view-mode";

/** Troca entre lista e grade; a escolha fica no aparelho e vale também sem internet. */
export function ViewModeToggle() {
  const t = useTranslations("Collection");
  const [mode, setMode] = useViewMode();

  return (
    <div role="group" aria-label={t("modes.label")} className="flex gap-1">
      {(["list", "grid"] as const).map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={mode === option}
          onClick={() => setMode(option)}
          className="min-h-11 rounded-md px-4 text-sm font-medium aria-pressed:bg-zinc-200 dark:aria-pressed:bg-zinc-800"
        >
          {t(`modes.${option}`)}
        </button>
      ))}
    </div>
  );
}
