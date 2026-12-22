"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";

import type { StorageLocation } from "@/lib/collection-client";
import { applyView, viewFromParams, viewToParams } from "@/lib/collection-view";
import type { OfflineCard } from "@/lib/offline/snapshot";

import { CollectionFilters } from "./collection-filters";
import { CollectionGrid } from "./collection-grid";
import { CollectionTable } from "./collection-table";
import { ItemDialog } from "./item-detail";
import { Message, mutedClass, primaryClass } from "./ui";
import { useViewMode } from "./use-view-mode";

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
  const [mode, setMode] = useViewMode();
  const router = useRouter();
  const [selectedId, setSelectedId] = useState<string>();
  const [message, setMessage] = useState<string>();
  const selected = cards.find((card) => card.id === selectedId);
  const shown = useMemo(() => applyView(cards, view), [cards, view]);

  useEffect(() => {
    const update = () => {
      const query = viewToParams(view).toString();
      if (query === new URLSearchParams(window.location.search).toString()) return;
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
    <Link href="/colecao/adicionar" className={primaryClass}>
      {t("add")}
    </Link>
  );

  if (cards.length === 0) {
    return (
      <div className="space-y-4">
        <h1 className="text-3xl font-semibold tracking-tight">{t("title")}</h1>
        <Message role="status">{message}</Message>
        <p>{t("empty")}</p>
        <p className="text-zinc-600 dark:text-zinc-400">{t("next")}</p>
        {add}
      </div>
    );
  }

  function open(id: string) {
    setMessage(undefined);
    setSelectedId(id);
  }

  const copies = shown.reduce((sum, card) => sum + card.quantity, 0);
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-semibold tracking-tight">{t("title")}</h1>
        {add}
      </div>
      <Message role="status">{message}</Message>
      <CollectionFilters cards={cards} view={view} onChange={setView} />
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p role="status" className={mutedClass}>
          {shown.length > 0 ? t("summary", { items: shown.length, copies }) : t("filters.none")}
        </p>
        <div role="group" aria-label={t("modes.label")} className="flex gap-1">
          {(["list", "grid"] as const).map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={mode === option}
              onClick={() => setMode(option)}
              className="min-h-11 rounded-md px-4 text-sm font-medium aria-pressed:bg-zinc-200 dark:aria-pressed:bg-zinc-800"
            >
              {t(`modes.${option}`)}
            </button>
          ))}
        </div>
      </div>
      {shown.length > 0 &&
        (mode === "grid" ? (
          <CollectionGrid label={t("title")} cards={shown} onOpen={open} />
        ) : (
          <CollectionTable label={t("title")} cards={shown} onOpen={open} />
        ))}
      {selected && (
        <ItemDialog
          card={selected}
          locations={locations}
          onClose={() => setSelectedId(undefined)}
          onMerged={setSelectedId}
          onGone={(reason) => {
            setSelectedId(undefined);
            setMessage(reason);
            router.refresh();
          }}
        />
      )}
    </div>
  );
}
