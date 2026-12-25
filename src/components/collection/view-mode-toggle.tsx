"use client";

import { useTranslations } from "next-intl";

import { optionClass } from "@/components/ui/button";

import { useGrouping, useViewMode } from "./use-view-mode";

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
      <ListGridToggle mode={mode} onMode={setMode} />
    </div>
  );
}

export function ListGridToggle({
  mode,
  onMode,
}: {
  mode: "list" | "grid";
  onMode: (mode: "list" | "grid") => void;
}) {
  const t = useTranslations("Collection");
  return (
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
          onClick={() => onMode(option)}
          className={optionClass}
        >
          {t(`modes.${option}`)}
        </button>
      ))}
    </div>
  );
}
