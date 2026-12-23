"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";

import { Button, buttonClass } from "@/components/ui/button";
import { Message } from "@/components/ui/message";
import { PageTitle } from "@/components/ui/page-title";
import { Sheet } from "@/components/ui/sheet";
import type { StorageLocation } from "@/lib/collection-client";
import {
  applyView,
  asGroups,
  DEFAULT_VIEW,
  groupCards,
  viewFromParams,
  viewToParams,
  type CardGroup,
} from "@/lib/collection-view";
import type { OfflineCard } from "@/lib/offline/snapshot";

import { CollectionFilters } from "./collection-filters";
import { CollectionGrid } from "./collection-grid";
import { CollectionTable } from "./collection-table";
import { GroupDialog } from "./group-dialog";
import { ItemDialog } from "./item-detail";
import { useGrouping, useViewMode } from "./use-view-mode";
import { ViewModeToggle } from "./view-mode-toggle";

/** Avisos da última gravação e o item a que se referem, se ele ainda existir. */
type Notices = { itemId?: string; lines: string[] };

/** A coleção inteira vem do servidor; filtrar e ordenar acontece aqui. */
export function CollectionBrowser({
  cards,
  locations,
}: {
  cards: OfflineCard[];
  locations: StorageLocation[];
}) {
  const t = useTranslations("Collection");
  const params = useSearchParams();
  const [view, setView] = useState(() => viewFromParams(new URLSearchParams(params)));
  const [mode] = useViewMode();
  const grouped = useGrouping()[0] === "card";
  /** Carta agrupada cujos itens estão à mostra. */
  const [openCard, setOpenCard] = useState<string>();
  const [selectedId, setSelectedId] = useState<string>();
  // Vale também para a página: se a janela fechar antes da resposta, o aviso não se perde.
  const [notices, setNotices] = useState<Notices>();
  const selected = cards.find((card) => card.id === selectedId);
  const groups = useMemo(() => {
    const shown = applyView(cards, view);
    return grouped ? groupCards(shown, view) : asGroups(shown);
  }, [cards, view, grouped]);
  const openGroup = grouped && groups.find(({ items }) => items[0].oracleId === openCard);

  // O endereço também muda por fora, como no menu. As mudanças feitas aqui voltam em `params` com
  // atraso e não podem desfazer o que a pessoa digitou nesse meio-tempo.
  const written = useRef([params.toString()]);
  useEffect(() => {
    const own = written.current.lastIndexOf(params.toString());
    if (own === -1) setView(viewFromParams(new URLSearchParams(params)));
    else written.current.splice(0, own + 1);
  }, [params]);

  useEffect(() => {
    const update = () => {
      const query = viewToParams(view).toString();
      if (query === new URLSearchParams(window.location.search).toString()) return;
      written.current.push(query);
      window.history.replaceState(null, "", query ? `?${query}` : window.location.pathname);
    };
    // Espera a digitação parar: o Safari limita quantas vezes o endereço pode mudar.
    const timer = setTimeout(update, 200);
    // Um clique pode levar a outra página, e mudar o endereço depois dele cancelaria a navegação.
    document.addEventListener("click", update, { capture: true });
    return () => {
      clearTimeout(timer);
      document.removeEventListener("click", update, { capture: true });
    };
  }, [view]);

  const message = (
    <Message role="status">
      {notices && notices.lines.length > 0 && notices.lines.map((line) => <p key={line}>{line}</p>)}
    </Message>
  );
  const add = (
    <Link href="/colecao/adicionar" className={buttonClass("primary")}>
      {t("add")}
    </Link>
  );

  if (cards.length === 0) {
    return (
      <div className="space-y-6">
        <PageTitle>{t("title")}</PageTitle>
        {message}
        <Sheet className="max-w-[672px] space-y-4 sm:p-6">
          <p className="font-semibold">{t("empty")}</p>
          <p className="text-muted">{t("next")}</p>
          {add}
        </Sheet>
      </div>
    );
  }

  function open(id: string) {
    setNotices(undefined);
    setSelectedId(id);
  }

  function openGroupOrItem({ items }: CardGroup) {
    if (items.length === 1) return open(items[0].id);
    setNotices(undefined);
    setOpenCard(items[0].oracleId);
  }

  const copies = groups.reduce((sum, group) => sum + group.copies, 0);
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <PageTitle>{t("title")}</PageTitle>
        {add}
      </div>
      {message}
      <CollectionFilters cards={cards} locations={locations} view={view} onChange={setView} />
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p role="status" className="text-sm text-muted">
          {groups.length === 0 && t("filters.none")}
          {groups.length > 0 &&
            (grouped
              ? t("group.total", { cards: groups.length, copies })
              : t("summary", { items: groups.length, copies }))}
        </p>
        {groups.length === 0 && (
          // No PC, "Limpar filtros" já está à vista, junto dos filtros.
          <Button onClick={() => setView(DEFAULT_VIEW)} className="md:hidden">
            {t("filters.clear")}
          </Button>
        )}
        <ViewModeToggle />
      </div>
      {groups.length > 0 && (
        <Sheet className={mode === "grid" ? "" : "px-1 py-2 sm:px-2"}>
          {mode === "grid" ? (
            <CollectionGrid label={t("title")} groups={groups} onOpen={openGroupOrItem} />
          ) : (
            <CollectionTable label={t("title")} groups={groups} onOpen={openGroupOrItem} />
          )}
        </Sheet>
      )}
      {openGroup && (
        <GroupDialog group={openGroup} onOpen={open} onClose={() => setOpenCard(undefined)} />
      )}
      {selected && (
        <ItemDialog
          card={selected}
          locations={locations}
          notices={notices?.itemId === selected.id ? notices.lines : []}
          onClose={() => setSelectedId(undefined)}
          onStart={() => setNotices(undefined)}
          onChanged={(from, to, lines) => {
            // Outra carta pode ter sido aberta antes de a resposta chegar.
            setSelectedId((current) => (current === from ? to : current));
            setNotices({ itemId: to, lines });
          }}
        />
      )}
    </div>
  );
}
