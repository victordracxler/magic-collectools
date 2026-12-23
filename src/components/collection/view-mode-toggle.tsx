"use client";

import { useTranslations } from "next-intl";

import { useGrouping, useViewMode } from "./use-view-mode";

// O que está escolhido tem contorno e peso, além da cor.
const optionClass =
  "min-h-11 rounded-control px-4 aria-pressed:bg-pocket aria-pressed:font-semibold aria-pressed:inset-ring-3 aria-pressed:inset-ring-accent";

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
        className={`${optionClass} border border-muted bg-sheet`}
      >
        {t("modes.group")}
      </button>
      <div
        role="group"
        aria-label={t("modes.label")}
        className="flex rounded-control border border-muted bg-sheet"
      >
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
