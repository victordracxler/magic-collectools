"use client";

import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { flushSync } from "react-dom";

import { Button, textLinkClass } from "@/components/ui/button";
import { CardPocket } from "@/components/ui/card-pocket";
import { Dialog } from "@/components/ui/dialog";
import { Message } from "@/components/ui/message";
import { Sheet } from "@/components/ui/sheet";
import { tabId } from "@/components/ui/tabs";
import type { StorageLocation } from "@/lib/collection-client";
import { displayName, toGroup, type CardGroup } from "@/lib/collection-view";
import type { OfflineCard } from "@/lib/offline/snapshot";

import { LocationTabs } from "./collection-filters";
import { CollectionGrid } from "./collection-grid";
import { CollectionTable } from "./collection-table";
import { GroupItems } from "./group-items";
import { ItemDetail } from "./item-detail";
import { useSave } from "./ui";
import { useViewMode } from "./use-view-mode";

/** Largura a partir da qual o detalhe cabe ao lado (REQ-COL-11); a mesma das classes `min-[1200px]`. */
const SIDE = "(min-width: 1200px)";

function subscribeToWidth(onChange: () => void) {
  const query = window.matchMedia(SIDE);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/** O que está aberto. */
type Opened = {
  /** Muda a cada escolha, para o detalhe começar do zero. */
  key: number;
  /** Itens da carta, na ordem em que apareciam: um filtro novo não os tira daqui. */
  ids: string[];
  /** Carta com vários itens: eles aparecem antes do detalhe. */
  group: boolean;
  itemId?: string;
};

/** Avisos da última gravação e o item a que se referem, se ele ainda existir. */
type Notices = { itemId?: string; lines: string[] };

/**
 * Qual carta está aberta e o que acontece ao trocar de carta, fechar ou gravar. Vale ao lado da
 * coleção e nas janelas, com e sem internet; sem `locations`, só para leitura.
 */
export function useOpenCard(
  cards: OfflineCard[],
  locations?: StorageLocation[],
  /** Nunca ao lado, para onde os filtros já ocupam a lateral. */
  { windows = false }: { windows?: boolean } = {},
) {
  const save = useSave();
  const [opened, setOpened] = useState<Opened>();
  const [notices, setNotices] = useState<Notices>();
  const [dirty, setDirty] = useState(false);
  /** O que a pessoa pediu com uma edição não salva, à espera da resposta dela. */
  const [leaving, setLeaving] = useState<() => void>();
  const sheetId = useId();
  const lastIds = useRef<string[]>([]);

  const wide =
    useSyncExternalStore(
      subscribeToWidth,
      () => window.matchMedia(SIDE).matches,
      () => false,
    ) && !windows;
  // Trocar de lugar recomeça o detalhe: com uma edição não salva, ele espera onde está.
  const [side, setSide] = useState(wide);
  if (side !== wide && !dirty) setSide(wide);

  const items = (opened?.ids ?? []).flatMap((id) => cards.find((card) => card.id === id) ?? []);
  const item = items.find(({ id }) => id === opened?.itemId);
  const [first, ...rest] = items;
  const group = opened?.group && first ? toGroup([first, ...rest]) : undefined;

  // Ao fechar, o foco volta à carta; se ela saiu da tela, fica na folha.
  useEffect(() => {
    if (opened) {
      lastIds.current = opened.ids;
      return;
    }
    const ids = lastIds.current;
    lastIds.current = [];
    if (ids.length === 0) return;
    const sheet = document.getElementById(sheetId);
    const card = sheet?.querySelector<HTMLElement>(
      ids.map((id) => `[data-items~="${id}"]`).join(","),
    );
    // Uma janela já devolveu o foco antes de avisar que fechou, e a pessoa pode tê-lo levado adiante.
    const { activeElement } = document;
    if (activeElement && ![document.body, sheet, card].includes(activeElement as HTMLElement))
      return;
    (card ?? sheet)?.focus({ preventScroll: true });
    if (card?.matches(":focus-visible")) card.scrollIntoView({ block: "nearest" });
  }, [opened, sheetId]);

  function leave(action: () => void) {
    if (save.busy) return;
    if (dirty) setLeaving(() => action);
    else action();
  }

  function show(changes: Omit<Opened, "key">) {
    setNotices(undefined);
    setOpened((current) => ({ ...changes, key: (current?.key ?? 0) + 1 }));
  }

  return {
    save,
    sheetId,
    side,
    items,
    item,
    group,
    opened,
    notices,
    leaving,
    leave,
    stay: () => setLeaving(undefined),
    discard() {
      const action = leaving;
      // A pergunta sai antes, para o foco poder ir ao que vem depois dela.
      flushSync(() => setLeaving(undefined));
      action?.();
    },
    open({ items: chosen }: CardGroup) {
      const ids = chosen.map(({ id }) => id);
      const alone = ids.length === 1;
      if (alone && opened && opened.itemId === ids[0] && !opened.group) return;
      leave(() => show({ ids, group: !alone, itemId: alone ? ids[0] : undefined }));
    },
    openItem: (itemId: string) => opened && show({ ...opened, itemId }),
    backToGroup: () => opened && show({ ...opened, itemId: undefined }),
    close: () => setOpened(undefined),
    editing: locations &&
      item && {
        locations,
        save,
        notices: notices?.itemId === item.id ? notices.lines : [],
        onStart: () => setNotices(undefined),
        onDirty: setDirty,
        onChanged(from: string, to: string | undefined, lines: string[]) {
          setOpened((current) => {
            if (!current) return current;
            const ids = current.ids.flatMap((id) => (id === from ? (to ?? []) : id));
            if (ids.length === 0) return undefined;
            // Outra carta pode ter sido aberta antes de a resposta chegar.
            const itemId = current.itemId === from ? to : current.itemId;
            return { ...current, ids: [...new Set(ids)], itemId };
          });
          setNotices({ itemId: to, lines });
        },
      },
  };
}

type OpenCard = ReturnType<typeof useOpenCard>;

/** Os avisos que não têm mais, ou ainda não têm, um detalhe em que aparecer. */
function PendingNotices({ card: { notices, item } }: { card: OpenCard }) {
  const inDetail = item !== undefined && notices?.itemId === item.id;
  const lines = notices && !inDetail ? notices.lines : [];
  return (
    <Message role="status">
      {lines.length > 0 && lines.map((line) => <p key={line}>{line}</p>)}
    </Message>
  );
}

/** Avisos para o alto da página. Ao lado da coleção há um painel, sempre à vista, para eles. */
export function PageNotices({ card }: { card: OpenCard }) {
  if (card.side) return null;
  const lines = card.notices?.lines ?? [];
  return (
    <Message role="status">
      {lines.length > 0 && lines.map((line) => <p key={line}>{line}</p>)}
    </Message>
  );
}

/** A folha com as abas e, conforme a largura, a carta escolhida ao lado ou em janelas por cima. */
export function CollectionBinder({
  label,
  cards,
  groups,
  card,
  locationId,
  locationName,
  onLocation,
  children,
}: {
  label: string;
  /** Todas as cartas, sem filtro: são elas que dizem quais abas existem. */
  cards: OfflineCard[];
  /** O que os filtros deixam à mostra. */
  groups: CardGroup[];
  card: OpenCard;
  locationId: string;
  /** Nome do local escolhido, para quando ele não tem mais cartas. */
  locationName?: string;
  onLocation: (locationId: string) => void;
  /** Título, avisos e filtros, acima da folha. */
  children: ReactNode;
}) {
  const t = useTranslations("Collection");
  const [mode] = useViewMode();
  const { sheetId } = card;
  const collection = {
    label,
    groups,
    selected: card.item ? [card.item.id] : card.items.map(({ id }) => id),
    onOpen: card.open,
  };

  /** A aba do local, no detalhe: mostra a coleção naquela aba. */
  function seeLocation(id: string) {
    const show = () => {
      flushSync(() => {
        onLocation(id);
        if (!card.side) card.close();
      });
      document.getElementById(tabId(sheetId, id))?.focus();
    };
    // Ao lado, o detalhe continua aberto, e não há o que perder.
    if (card.side) show();
    else card.leave(show);
  }

  return (
    <div className="flex flex-col gap-8 min-[1200px]:grid min-[1200px]:grid-cols-[minmax(0,1fr)_300px]">
      <div className="min-w-0 space-y-6">
        {children}
        <div className="@container">
          <LocationTabs
            cards={cards}
            value={locationId}
            chosenName={locationName}
            panelId={sheetId}
            onValue={onLocation}
          />
          <Sheet
            role="tabpanel"
            id={sheetId}
            aria-labelledby={tabId(sheetId, locationId)}
            tabIndex={-1}
            className={`outline-none ${mode === "list" && groups.length > 0 ? LIST_SHEET : ""}`}
          >
            {groups.length === 0 && <EmptyRow />}
            {groups.length > 0 &&
              (mode === "grid" ? (
                <CollectionGrid {...collection} />
              ) : (
                <CollectionTable {...collection} />
              ))}
          </Sheet>
        </div>
      </div>
      <SidePanel card={card} onLocation={seeLocation} />
      <CardWindows card={card} backLabel={t("detail.backToCollection")} onLocation={seeLocation} />
    </div>
  );
}

/** Na lista, em telas largas, as argolas prendem a folha pela margem esquerda. */
const LIST_SHEET =
  "relative px-1 py-2 @min-[43rem]:px-2 @min-[50rem]:pl-12 @min-[50rem]:before:pointer-events-none @min-[50rem]:before:absolute @min-[50rem]:before:inset-y-0 @min-[50rem]:before:-left-2 @min-[50rem]:before:w-[54px] @min-[50rem]:before:bg-(image:--ring-flat) @min-[50rem]:before:[background-repeat:no-repeat_space]";

/** Bolsos vazios, no lugar das cartas que o filtro não achou. O aviso está acima da folha. */
function EmptyRow() {
  return (
    <div aria-hidden="true" className="grid grid-cols-2 gap-3 @min-[44rem]:grid-cols-4">
      {[0, 1, 2, 3].map((index) => (
        <div key={index} className={index > 1 ? "hidden @min-[44rem]:block" : ""}>
          <EmptyPocket />
        </div>
      ))}
    </div>
  );
}

function EmptyPocket({ children }: { children?: ReactNode }) {
  return (
    <CardPocket>
      <span className="flex aspect-[488/680] items-center justify-center p-6 text-center text-balance text-muted">
        {children}
      </span>
    </CardPocket>
  );
}

type PartProps = { card: OpenCard; onLocation: (locationId: string) => void };

function SidePanel({ card, onLocation }: PartProps) {
  const t = useTranslations("Collection");
  const { side, item, group, opened } = card;
  const close = () => card.leave(card.close);
  const shown = side && opened && (item || group);
  const closeButton = (
    <button
      type="button"
      aria-label={t("detail.close")}
      onClick={close}
      disabled={card.save.busy}
      className="flex size-11 shrink-0 items-center justify-center rounded-control text-muted hover:text-ink focus-visible:-outline-offset-3 disabled:opacity-60"
    >
      <svg viewBox="0 0 16 16" aria-hidden="true" className="size-5">
        <path
          d="M4 4l8 8M12 4l-8 8"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    </button>
  );

  return (
    <aside
      aria-label={t("detail.panel")}
      // Se a tela encolher durante uma edição, o painel sobe para o alto da página.
      className={`min-w-0 min-[1200px]:sticky min-[1200px]:top-4 min-[1200px]:order-none min-[1200px]:-m-1 min-[1200px]:block min-[1200px]:max-h-[calc(100dvh-1.5rem)] min-[1200px]:self-start min-[1200px]:overflow-y-auto min-[1200px]:p-1 min-[1200px]:[scrollbar-width:thin] ${
        shown ? "order-first" : "hidden"
      }`}
    >
      {side && (
        <div className="mb-3 has-[>[role=status]:empty]:contents">
          <PendingNotices card={card} />
        </div>
      )}
      {!shown && (
        <div className="pt-11">
          <EmptyPocket>{t("detail.choose")}</EmptyPocket>
        </div>
      )}
      {shown && (
        <FocusedPanel key={opened.key}>
          {item ? (
            <>
              {opened.group && (
                <button
                  type="button"
                  onClick={() => card.leave(card.backToGroup)}
                  disabled={card.save.busy}
                  className={`${textLinkClass} focus-visible:-outline-offset-3`}
                >
                  {t("detail.backToGroup")}
                </button>
              )}
              <ItemDetail
                card={item}
                closeButton={closeButton}
                editing={card.editing}
                onLocation={onLocation}
              />
            </>
          ) : (
            group && (
              <div className="relative pt-11">
                <div className="absolute top-0 right-0">{closeButton}</div>
                <GroupItems group={group} onOpen={card.openItem} />
              </div>
            )
          )}
        </FocusedPanel>
      )}
    </aside>
  );
}

/** Leva o foco para o que acabou de abrir, como uma janela faria. */
function FocusedPanel({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => ref.current?.focus({ preventScroll: true }), []);
  return (
    <div ref={ref} tabIndex={-1} className="rounded-pocket focus-visible:-outline-offset-3">
      {children}
    </div>
  );
}

/** O detalhe por cima da página, quando ele não está ao lado, e a pergunta sobre o que não foi salvo. */
export function CardWindows(props: PartProps & { backLabel: string }) {
  return (
    <>
      {!props.card.side && <Windows {...props} />}
      {props.card.leaving && <DiscardQuestion card={props.card} />}
    </>
  );
}

/** O detalhe completo e, por baixo, as edições de uma carta agrupada. */
function Windows({ card, onLocation, backLabel }: PartProps & { backLabel: string }) {
  const t = useTranslations("Collection");
  const { item, group, opened } = card;

  return (
    <>
      {group && (
        <Dialog
          variant="bottom"
          label={t("group.title", { name: displayName(group.items[0]) })}
          closeLabel={t("detail.close")}
          onClose={card.close}
        >
          <PendingNotices card={card} />
          <GroupItems group={group} onOpen={card.openItem} />
        </Dialog>
      )}
      {item && opened && (
        <Dialog
          key={opened.key}
          variant="full"
          label={displayName(item)}
          closeLabel={opened.group ? t("detail.backToGroup") : backLabel}
          busy={card.save.busy}
          onLeave={card.leave}
          onClose={opened.group ? card.backToGroup : card.close}
        >
          <ItemDetail card={item} editing={card.editing} onLocation={onLocation} />
        </Dialog>
      )}
    </>
  );
}

function DiscardQuestion({ card }: { card: OpenCard }) {
  const t = useTranslations("Collection");
  const name = card.item ? displayName(card.item) : "";
  return (
    <Dialog
      variant="center"
      label={t("detail.discardTitle")}
      closeLabel={t("detail.close")}
      onClose={card.stay}
    >
      <div className="space-y-4">
        <h2 className="pr-10 text-xl leading-tight font-bold">{t("detail.discardTitle")}</h2>
        <p>{t("detail.discardText", { name })}</p>
        {/* O navegador fecha a janela e devolve o foco para onde ele estava. */}
        <form method="dialog" className="flex flex-col gap-2">
          <Button type="submit" variant="primary">
            {t("detail.keepEditing")}
          </Button>
          <Button onClick={card.discard}>{t("detail.discard")}</Button>
        </form>
      </div>
    </Dialog>
  );
}
