"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import { CopyForm, type CopyDefaults } from "@/components/collection/copy-form";
import type { ItemValues } from "@/components/collection/item-fields";
import { useErrorText, type useSave } from "@/components/collection/ui";
import { addCard } from "@/lib/deck-client";
import type { Board } from "@/lib/decks";
import type { CardMatch, Printing } from "@/server/cards/search";

import { BoardToggle } from "./ui";

/**
 * A mesma escolha do app para as cartas de fora: a mais nova com imagem, em inglês. Com uma edição no
 * filtro, só entre as dela.
 */
function suggest(printings: Printing[], set: string) {
  const inSet = printings.filter(({ setCode }) => setCode === set);
  const wanted = inSet.length > 0 ? inSet : printings;
  const english = wanted.filter(({ languages }) => languages.includes("en"));
  const options = english.length > 0 ? english : wanted;
  return options.find(({ imageUrl }) => imageUrl) ?? options[0]!;
}

/** Cadastra as cópias de uma carta e já as põe no deck, em uma só gravação (REQ-DEC-16). */
export function AddWithCopy({
  deckId,
  match,
  set = "",
  startBoard,
  save,
  onSaved,
  onGone,
  onCancel,
  ...copy
}: CopyDefaults & {
  deckId: string;
  match: CardMatch;
  /** Edição escolhida no filtro da busca. */
  set?: string;
  startBoard: Board;
  save: ReturnType<typeof useSave>;
  onSaved: (saved: { values: ItemValues; board: Board }) => void;
  /** O deck foi excluído em outro lugar. */
  onGone: (message: string) => void;
  onCancel: () => void;
}) {
  const t = useTranslations("Decks");
  const errorText = useErrorText();
  const [board, setBoard] = useState(startBoard);

  return (
    <CopyForm
      {...copy}
      match={match}
      pick={(printings) => suggest(printings, set)}
      busy={save.busy}
      submitLabel={t("both.submit")}
      savingLabel={t("saving")}
      cancelLabel={t("both.back")}
      onCancel={onCancel}
      onSubmit={async ({ quantity, ...item }, values) => {
        const result = await save.run(() => addCard(deckId, { item, quantity, board }));
        if (!result) return;
        if (result.ok) return void onSaved({ values, board });
        const message = errorText(result.code, "SAVE_FAILED");
        if (result.code !== "DECK_NOT_FOUND") return message;
        onGone(message);
      }}
    >
      <BoardToggle value={board} onValue={setBoard} />
    </CopyForm>
  );
}
