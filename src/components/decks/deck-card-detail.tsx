"use client";

import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";

import { CardFaces } from "@/components/collection/card-info";
import { parseQuantity, QuantityField } from "@/components/collection/quantity-field";
import { useCardLabels, useErrorText, type useSave } from "@/components/collection/ui";
import { RequiresConnection } from "@/components/offline/connection-status";
import { Button } from "@/components/ui/button";
import { Message } from "@/components/ui/message";
import { displayName } from "@/lib/collection-view";
import { removeCard, updateCard } from "@/lib/deck-client";
import type { DeckCard } from "@/lib/deck-view";
import { isCommander, type Board } from "@/lib/decks";
import type { DeckCardChange } from "@/server/decks/cards";
import type { Deck } from "@/server/decks/decks";

import { useShortageText } from "./shortage";

/** Uma carta do deck: a imagem, a cópia de que se trata e o que dá para mudar nela. */
export function DeckCardDetail({
  deck,
  card: { card, copy, board, quantity, commander },
  save,
  notices,
  onChanged,
  onGone,
}: {
  deck: Deck;
  card: DeckCard;
  save: ReturnType<typeof useSave>;
  /** Avisos da última gravação desta carta. */
  notices: string[];
  /** `board` é onde a carta aberta ficou. */
  onChanged: (board: Board, notices: string[]) => void;
  /** A carta não está mais aqui, e a janela se fecha. */
  onGone: (notices: string[]) => void;
}) {
  const t = useTranslations("Decks");
  const tCollection = useTranslations("Collection");
  const labels = useCardLabels();
  const errorText = useErrorText();
  const shortageText = useShortageText();
  const [back, setBack] = useState(false);
  const [typed, setTyped] = useState(String(quantity));
  const [quantityError, setQuantityError] = useState<string>();
  const [error, setError] = useState<string>();
  // Mover cópias muda a quantidade por fora do campo, que acompanha.
  const [seen, setSeen] = useState(quantity);
  if (seen !== quantity) {
    setSeen(quantity);
    setTyped(String(quantity));
  }
  const name = displayName(card);
  const other: Board = board === "main" ? "side" : "main";

  function fail(code: string, failed: "SAVE_FAILED" | "REMOVE_FAILED") {
    const message = errorText(code, failed);
    if (code === "CARD_NOT_IN_DECK" || code === "DECK_NOT_FOUND") onGone([message]);
    else setError(message);
  }

  async function change(changes: DeckCardChange, done: { board?: Board; notice?: string } = {}) {
    setError(undefined);
    setQuantityError(undefined);
    const result = await save.run(() => updateCard(deck.id, card.id, changes));
    if (!result) return;
    if (!result.ok) return fail(result.code, "SAVE_FAILED");
    const { shortage } = result.data;
    onChanged(done.board ?? board, [
      ...(done.notice ? [done.notice] : []),
      ...(shortage ? [shortageText(shortage)] : []),
    ]);
  }

  function saveQuantity(event: FormEvent) {
    event.preventDefault();
    const wanted = parseQuantity(typed, 1);
    if (wanted === null) return setQuantityError(tCollection("fields.quantityError"));
    void change(
      { board, quantity: wanted },
      { notice: t("card.saved", { name, quantity: wanted, board }) },
    );
  }

  async function remove() {
    setError(undefined);
    const result = await save.run(() => removeCard(deck.id, card.id, board));
    if (!result) return;
    if (result.ok) onGone([t(copy ? "card.removed" : "card.removedOutside", { name })]);
    else fail(result.code, "REMOVE_FAILED");
  }

  return (
    <div className="space-y-5 px-5 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[calc(2rem+env(safe-area-inset-bottom))]">
      <div className="flex min-h-11 flex-col justify-center pl-12">
        <h2 className="text-xl leading-tight font-bold break-words">{name}</h2>
        {card.printedName && <p className="text-sm text-muted">{card.name}</p>}
      </div>
      <div className="flex flex-wrap gap-x-5 gap-y-4">
        <div className="w-[min(11.5rem,55%)] shrink-0">
          <CardFaces card={card} back={back} onBack={setBack} large />
        </div>
        <dl className="min-w-24 flex-1 space-y-2">
          <Fact label={t("boards.label")}>
            {commander ? t("commanders", { count: 1 }) : t(`boards.${board}`)}
          </Fact>
          {copy ? (
            <Fact label={t("card.owned")}>
              {tCollection("copies", { quantity: copy.quantity })}
            </Fact>
          ) : (
            <Fact label={t("outside.label")}>{t("outside.mark")}</Fact>
          )}
          <Fact label={tCollection("columns.set")}>
            {tCollection("printing", {
              set: card.setCode.toUpperCase(),
              number: card.collectorNumber,
            })}
          </Fact>
          {copy && (
            <>
              <Fact label={tCollection("columns.finish")}>{labels.finish(copy.finish)}</Fact>
              <Fact label={tCollection("columns.condition")}>
                {labels.condition(copy.condition)}
              </Fact>
              <Fact label={tCollection("columns.language")}>{labels.language(copy.language)}</Fact>
            </>
          )}
        </dl>
      </div>
      <Message role="status">
        {notices.length > 0 && notices.map((notice) => <p key={notice}>{notice}</p>)}
      </Message>
      <Message role="alert">{error}</Message>
      <RequiresConnection>
        <div className="space-y-4">
          <form onSubmit={saveQuantity} noValidate className="space-y-3">
            <QuantityField
              value={typed}
              min={1}
              error={quantityError}
              onChange={(update) => setTyped(update)}
            />
            <Button type="submit" variant="primary" disabled={save.busy} className="w-full">
              {save.busy ? t("saving") : t("card.save")}
            </Button>
          </form>
          <div className="grid gap-2 border-t border-line pt-4 sm:grid-cols-2">
            {isCommander(deck.format) && board === "main" && (
              <Button
                disabled={save.busy}
                className="sm:col-span-2"
                onClick={() =>
                  change(
                    { board, commander: !commander },
                    { notice: t(commander ? "card.notCommander" : "card.isCommander", { name }) },
                  )
                }
              >
                {t(commander ? "card.dropCommander" : "card.makeCommander")}
              </Button>
            )}
            <Button
              disabled={save.busy}
              className={quantity === 1 ? "sm:col-span-2" : ""}
              // Com uma só cópia, a carta inteira muda de parte, e a janela vai junto.
              onClick={() =>
                change({ board, move: 1 }, quantity === 1 ? moved(1) : { notice: moved(1).notice })
              }
            >
              {t("card.moveOne", { board })}
            </Button>
            {quantity > 1 && (
              <Button
                disabled={save.busy}
                onClick={() => change({ board, move: quantity }, moved(quantity))}
              >
                {t("card.moveAll", { board })}
              </Button>
            )}
            <Button disabled={save.busy} onClick={remove} className="sm:col-span-2">
              {t("card.remove")}
            </Button>
          </div>
        </div>
      </RequiresConnection>
    </div>
  );

  /** O aviso diz como a outra parte ficou, já com as cópias que estavam nela. */
  function moved(copies: number) {
    const there = deck.cards.find((one) => one.card.id === card.id && one.board === other);
    const total = copies + (there?.quantity ?? 0);
    return { board: other, notice: t("card.saved", { name, quantity: total, board: other }) };
  }
}

function Fact({ label, children }: { label: string; children: string }) {
  return (
    <div>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="font-semibold break-words">{children}</dd>
    </div>
  );
}
