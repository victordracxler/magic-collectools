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
} from "@/lib/collection-view";
import type { OfflineCard } from "@/lib/offline/snapshot";

import { CollectionBinder, PageNotices, useOpenCard } from "./collection-binder";
import { CollectionFilters } from "./collection-filters";
import { useGrouping } from "./use-view-mode";
import { ViewModeToggle } from "./view-mode-toggle";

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
  const grouped = useGrouping()[0] === "card";
  const groups = useMemo(() => {
    const shown = applyView(cards, view);
    return grouped ? groupCards(shown, view) : asGroups(shown);
  }, [cards, view, grouped]);
  const card = useOpenCard(cards, locations);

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

  const add = (
    <Link href="/colecao/adicionar" className={buttonClass("primary")}>
      {t("add")}
    </Link>
  );

  if (cards.length === 0) {
    return (
      <div className="space-y-6">
        <PageTitle>{t("title")}</PageTitle>
        <Message role="status">
          {card.notices?.lines.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </Message>
        <Sheet className="max-w-[672px] space-y-4 sm:p-6">
          <p className="font-semibold">{t("empty")}</p>
          <p className="text-muted">{t("next")}</p>
          {add}
        </Sheet>
      </div>
    );
  }

  const copies = groups.reduce((sum, group) => sum + group.copies, 0);
  return (
    <CollectionBinder
      label={t("title")}
      cards={cards}
      groups={groups}
      card={card}
      locationId={view.locationId}
      locationName={locations.find(({ id }) => id === view.locationId)?.name}
      onLocation={(locationId) => setView((current) => ({ ...current, locationId }))}
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <PageTitle>{t("title")}</PageTitle>
        {add}
      </div>
      <PageNotices card={card} />
      <CollectionFilters cards={cards} view={view} onChange={setView} />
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
    </CollectionBinder>
  );
}
