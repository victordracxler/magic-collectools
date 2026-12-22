"use client";

import { useTranslations } from "next-intl";

import { useGrouping, useViewMode } from "./use-view-mode";

const optionClass =
  "min-h-11 rounded-md px-4 text-sm font-medium aria-pressed:bg-zinc-200 dark:aria-pressed:bg-zinc-800";

/** Agrupar edições e trocar entre lista e grade; as escolhas valem também sem internet. */
export function ViewModeToggle() {
  const t = useTranslations("Collection");
  const [mode, setMode] = useViewMode();
  const [grouping, setGrouping] = useGrouping();
  const grouped = grouping === "card";

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      <button
        type="button"
        aria-pressed={grouped}
        onClick={() => setGrouping(grouped ? "item" : "card")}
        className={`${optionClass} border border-zinc-300 dark:border-zinc-700`}
      >
        {t("modes.group")}
      </button>
      <div role="group" aria-label={t("modes.label")} className="flex gap-1">
        {(["list", "grid"] as const).map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={mode === option}
            onClick={() => setMode(option)}
            className={optionClass}
          >
            {t(`modes.${option}`)}
          </button>
        ))}
      </div>
    </div>
  );
}
