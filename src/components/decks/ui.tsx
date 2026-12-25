"use client";

import { useTranslations } from "next-intl";

import { optionClass } from "@/components/ui/button";
import { deckSize } from "@/lib/deck-rules";
import { BOARDS, isListed, type Board } from "@/lib/decks";

/** Nome do formato na tela; o escrito em "Outro" aparece como a pessoa o escreveu. */
export function useFormatName() {
  const t = useTranslations("Decks.formats");
  return (format: string) => (isListed(format) ? t(format) : format);
}

/**
 * Quantas cartas principais o deck tem. Enquanto há um total a alcançar, mostra os dois números; o
 * leitor de tela ouve a frase.
 */
export function DeckSize({ format, count }: { format: string; count: number }) {
  const t = useTranslations("Decks");
  const size = deckSize(format);
  if (!size || (!size.exact && count >= size.min)) {
    return <span className="tabular-nums">{t("size", { count })}</span>;
  }
  return (
    <>
      <span aria-hidden="true" className="tabular-nums">
        {t("sizeShort", { count, total: size.min })}
      </span>
      <span className="sr-only">{t("sizeOf", { count, total: size.min })}</span>
    </>
  );
}

/** Escolhe entre as principais e o sideboard. */
export function BoardToggle({ value, onValue }: { value: Board; onValue: (board: Board) => void }) {
  const t = useTranslations("Decks.boards");
  return (
    <div
      role="group"
      aria-label={t("label")}
      className="flex rounded-control border border-muted bg-sheet"
    >
      {BOARDS.map((board) => (
        <button
          key={board}
          type="button"
          aria-pressed={board === value}
          onClick={() => onValue(board)}
          className={`${optionClass} flex-1`}
        >
          {t(board)}
        </button>
      ))}
    </div>
  );
}
