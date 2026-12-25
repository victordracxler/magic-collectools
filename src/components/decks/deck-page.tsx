"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

import { useAction, useErrorText, useSave } from "@/components/collection/ui";
import { useDeckViewMode } from "@/components/collection/use-view-mode";
import { ListGridToggle } from "@/components/collection/view-mode-toggle";
import { RequiresConnection } from "@/components/offline/connection-status";
import { Button, textLinkClass } from "@/components/ui/button";
import { CardImage } from "@/components/ui/card-image";
import { CardPocket } from "@/components/ui/card-pocket";
import { Dialog } from "@/components/ui/dialog";
import { Message } from "@/components/ui/message";
import { PageTitle } from "@/components/ui/page-title";
import { Sheet } from "@/components/ui/sheet";
import { displayName } from "@/lib/collection-view";
import type { StorageLocation } from "@/lib/collection-client";
import { removeDeck } from "@/lib/deck-client";
import { deckSize, usesSideboard } from "@/lib/deck-rules";
import { countCopies, isMissing, sectionsOf, type DeckCard } from "@/lib/deck-view";
import type { Board } from "@/lib/decks";
import type { Deck } from "@/server/decks/decks";

import { DeckCardDetail } from "./deck-card-detail";
import { DeckCardPicker } from "./deck-card-picker";
import { CardGroup, CardList, TypeGroups } from "./deck-cards";
import { DeckEdge } from "./deck-edge";
import { DeckForm } from "./deck-form";
import { CardMark, DeckReport, DeckTag, OutsideIcon, OutsideMark } from "./deck-status";
import { DeckSize, useFormatName } from "./ui";

/** A janela aberta sobre o deck. */
type Opened = { kind: "add" | "edit" | "remove" } | { kind: "card"; itemId: string; board: Board };

export function DeckPage({ deck, locations }: { deck: Deck; locations: StorageLocation[] }) {
  const t = useTranslations("Decks");
  const save = useSave();
  const formatName = useFormatName();
  const [mode, setMode] = useDeckViewMode();
  const [opened, setOpened] = useState<Opened>();
  /** Avisos da última gravação: na carta aberta ou, sem ela, no alto da página. */
  const [notices, setNotices] = useState<string[]>([]);
  const content = useRef<HTMLDivElement>(null);

  const { commanders, groups, side } = sectionsOf(deck.cards);
  const commanderCopies = countCopies(commanders);
  const main = commanderCopies + groups.reduce((sum, { copies }) => sum + copies, 0);
  const missing = countCopies(deck.cards.filter(isMissing));
  const card =
    opened?.kind === "card"
      ? deck.cards.find((one) => one.card.id === opened.itemId && one.board === opened.board)
      : undefined;

  function open(next: Opened) {
    setNotices([]);
    setOpened(next);
  }
  const openCard = (one: DeckCard) => open({ kind: "card", itemId: one.card.id, board: one.board });
  function close() {
    setNotices([]);
    setOpened(undefined);
  }
  /** Fecha a janela com um aviso, junto com os dados novos. */
  const finish = (lines: string[]) =>
    save.refresh(() => {
      setOpened(undefined);
      setNotices(lines);
    });

  // Ao fechar, o navegador devolve o foco a quem abriu a janela. Se a carta saiu do deck, não há a
  // quem devolver, e ele fica no começo das cartas.
  const wasOpen = useRef(false);
  useEffect(() => {
    if (wasOpen.current && !opened && document.activeElement === document.body) {
      content.current?.focus({ preventScroll: true });
    }
    wasOpen.current = opened !== undefined;
  }, [opened]);

  const size = deckSize(deck.format);
  return (
    <div className="space-y-6">
      <div>
        <Link href="/decks" className={textLinkClass}>
          {t("page.back")}
        </Link>
        <div className="flex flex-col justify-between gap-x-6 gap-y-3 sm:flex-row sm:flex-wrap sm:items-center">
          <div className="min-w-0 break-words">
            <PageTitle>{deck.name}</PageTitle>
          </div>
          <RequiresConnection>
            <div className="grid grid-cols-2 gap-2 sm:flex">
              <Button
                variant="primary"
                onClick={() => open({ kind: "add" })}
                className="col-span-2"
              >
                {t("page.add")}
              </Button>
              <Button onClick={() => open({ kind: "edit" })}>{t("page.edit")}</Button>
              <Button onClick={() => open({ kind: "remove" })}>{t("page.remove")}</Button>
            </div>
          </RequiresConnection>
        </div>
      </div>
      <Message role="status">
        {!opened && notices.length > 0 && notices.map((notice) => <p key={notice}>{notice}</p>)}
      </Message>

      <Sheet className="flex flex-col gap-5 sm:flex-row sm:p-6">
        {commanders.length > 0 && <Commanders cards={commanders} onOpen={openCard} />}
        <div className="min-w-0 flex-1 space-y-4">
          <div className="space-y-2">
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="min-w-0 break-words text-muted">{formatName(deck.format)}</span>
              <DeckTag status={deck.check.status} />
            </p>
            <p className="flex flex-wrap items-baseline gap-x-4">
              <span className="text-[1.75rem] leading-none font-bold">
                <DeckSize format={deck.format} count={main} />
              </span>
              {side.length > 0 && (
                <span className="text-muted">{t("sideSize", { count: countCopies(side) })}</span>
              )}
            </p>
            <DeckEdge
              format={deck.format}
              commanders={commanderCopies}
              types={groups}
              className="h-9"
            />
          </div>
          {missing > 0 && (
            <p className="flex items-start gap-1.5">
              <span className="flex h-6 items-center text-muted">
                <OutsideIcon />
              </span>
              {t("outside.count", { count: missing })}
            </p>
          )}
          <DeckReport {...deck} />
        </div>
      </Sheet>

      {deck.cards.length === 0 ? (
        <Sheet className="space-y-4 sm:p-6">
          <p>{t("page.noCards")}</p>
        </Sheet>
      ) : (
        <div className="space-y-4">
          <div className="flex justify-end">
            <ListGridToggle mode={mode} onMode={setMode} />
          </div>
          <div ref={content} tabIndex={-1} className="space-y-6 outline-none">
            {groups.length > 0 && (
              <Sheet className="@container sm:p-6">
                <TypeGroups groups={groups} mode={mode} onOpen={openCard} />
              </Sheet>
            )}
            {side.length > 0 && (
              <Sheet className="@container sm:p-6">
                <CardGroup title={t("boards.side")} copies={countCopies(side)}>
                  {size && !usesSideboard(deck.format) && (
                    <p className="pt-2 text-sm text-muted">
                      {t("sideUnused", { total: size.min })}
                    </p>
                  )}
                  <CardList cards={side} mode={mode} columns onOpen={openCard} />
                </CardGroup>
              </Sheet>
            )}
          </div>
        </div>
      )}

      {opened?.kind === "add" && (
        <DeckCardPicker
          deckId={deck.id}
          locations={locations}
          save={save}
          onGone={(message) => finish([message])}
          onClose={close}
        />
      )}
      {card && opened?.kind === "card" && (
        <Dialog
          variant="full"
          label={displayName(card.card)}
          closeLabel={t("card.close")}
          busy={save.busy}
          onClose={close}
        >
          <DeckCardDetail
            deck={deck}
            card={card}
            save={save}
            notices={notices}
            onChanged={(board, lines) =>
              save.refresh(() => {
                setOpened({ ...opened, board });
                setNotices(lines);
              })
            }
            onGone={finish}
          />
        </Dialog>
      )}
      {opened?.kind === "edit" && (
        <Dialog variant="center" label={t("page.edit")} closeLabel={t("close")} onClose={close}>
          <h2 className="mb-4 pr-10 text-xl leading-tight font-bold">{t("page.edit")}</h2>
          <DeckForm
            deck={deck}
            submit={t("form.save")}
            onSaved={() => finish([])}
            onGone={(message) => finish([message])}
            onCancel={close}
          />
        </Dialog>
      )}
      {opened?.kind === "remove" && <RemoveDeck deck={deck} onClose={close} />}
    </div>
  );
}

/** Os comandantes à vista nas duas formas de ver o deck (REQ-DEC-02). */
function Commanders({ cards, onOpen }: { cards: DeckCard[]; onOpen: (card: DeckCard) => void }) {
  const t = useTranslations("Decks");
  return (
    <ul aria-label={t("commanders", { count: cards.length })} className="flex shrink-0 gap-3">
      {cards.map((one) => (
        <li key={one.card.id} className="w-32 sm:w-40">
          <button
            type="button"
            onClick={() => onOpen(one)}
            className="block w-full rounded-pocket text-left"
          >
            <CardPocket flagged={one.problems.length > 0} vacant={isMissing(one)}>
              <CardImage
                key={one.card.imageUrl}
                sources={[one.card.imageUrl]}
                alt={displayName(one.card)}
              >
                <span className="font-medium break-words">{displayName(one.card)}</span>
              </CardImage>
              {(one.problems.length > 0 || isMissing(one)) && (
                <span className="mt-1.5 block">
                  <CardMark problems={one.problems} /> {isMissing(one) && <OutsideMark />}
                </span>
              )}
            </CardPocket>
          </button>
        </li>
      ))}
    </ul>
  );
}

function RemoveDeck({ deck, onClose }: { deck: Deck; onClose: () => void }) {
  const t = useTranslations("Decks");
  const router = useRouter();
  const errorText = useErrorText();
  const [pending, run] = useAction();
  const [removed, setRemoved] = useState(false);
  const [error, setError] = useState<string>();
  const busy = pending || removed;

  async function remove() {
    setError(undefined);
    const result = await run(() => removeDeck(deck.id));
    if (!result) return;
    // Excluído em outra aba dá no mesmo.
    if (!result.ok && result.code !== "DECK_NOT_FOUND") {
      return setError(errorText(result.code, "REMOVE_FAILED"));
    }
    setRemoved(true);
    router.replace("/decks");
  }

  return (
    <Dialog
      variant="center"
      label={t("page.removeTitle")}
      closeLabel={t("close")}
      busy={busy}
      onClose={onClose}
    >
      <div className="space-y-4">
        <h2 className="pr-10 text-xl leading-tight font-bold">{t("page.removeTitle")}</h2>
        <p className="break-words">{t("page.removeText", { name: deck.name })}</p>
        <Message role="alert">{error}</Message>
        <RequiresConnection>
          <Button variant="danger" onClick={remove} disabled={busy} className="w-full">
            {busy ? t("page.removing") : t("page.remove")}
          </Button>
        </RequiresConnection>
        <Button onClick={onClose} disabled={busy} className="w-full">
          {t("cancel")}
        </Button>
      </div>
    </Dialog>
  );
}
