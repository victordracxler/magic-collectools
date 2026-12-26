"use client";

import { useTranslations } from "next-intl";

import { ToggleGroup } from "@/components/ui/toggle-group";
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
    <ToggleGroup
      label={t("label")}
      options={BOARDS.map((board) => ({ value: board, label: t(board) }))}
      value={value}
      onValue={onValue}
    />
  );
}

/** Cadastrar a carta também na coleção, em vez de só no deck (REQ-DEC-16). */
export function AlsoCollect({
  checked,
  onChecked,
}: {
  checked: boolean;
  onChecked: (checked: boolean) => void;
}) {
  const t = useTranslations("Decks.picker");
  return (
    <label className="flex min-h-11 w-fit items-center gap-3">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChecked(event.target.checked)}
        className="size-5 accent-accent"
      />
      {t("alsoCollect")}
    </label>
  );
}
