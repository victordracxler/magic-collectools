import type { ReactNode } from "react";

import { optionClass } from "./button";

/** Escolhe uma entre poucas opções, lado a lado. */
export function ToggleGroup<Value extends string>({
  label,
  options,
  value,
  onValue,
}: {
  /** Só para o leitor de tela. */
  label: string;
  options: { value: Value; label: ReactNode }[];
  value: Value;
  onValue: (value: Value) => void;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="flex rounded-control border border-muted bg-sheet"
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onValue(option.value)}
          className={`${optionClass} flex-1`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
