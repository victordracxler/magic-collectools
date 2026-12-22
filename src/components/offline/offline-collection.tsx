"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";

import { CardFaces, CardFacts, CardHeading, CardText } from "@/components/collection/card-info";
import { CollectionGrid } from "@/components/collection/collection-grid";
import { buttonClass, mutedClass, useCardLabels } from "@/components/collection/ui";
import { useViewMode } from "@/components/collection/use-view-mode";
import { ViewModeToggle } from "@/components/collection/view-mode-toggle";
import { applyView, DEFAULT_VIEW, displayName } from "@/lib/collection-view";
import type { OfflineCard } from "@/lib/offline/snapshot";
import { readSnapshot } from "@/lib/offline/store";

import { formatSyncedAt } from "./format";
import { useOnline } from "./use-online";

type Copy = NonNullable<Awaited<ReturnType<typeof readSnapshot>>>;

export function OfflineCollection() {
  const t = useTranslations("Offline");
  const locale = useLocale();
  const labels = useCardLabels();
  const online = useOnline();
  const [mode] = useViewMode();
  // `undefined` enquanto lê o aparelho; `null` quando não há cópia.
  const [copy, setCopy] = useState<Copy | null>();
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<OfflineCard>();

  useEffect(() => {
    readSnapshot().then(setCopy, () => setCopy(null));
  }, []);

  const cards = useMemo(
    () => applyView(copy?.cards ?? [], { ...DEFAULT_VIEW, name: query }),
    [copy, query],
  );

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-semibold tracking-tight">{t("title")}</h1>
      {online && (
        <p>
          {t("online")}{" "}
          <Link href="/colecao" className="underline underline-offset-4">
            {t("openCollection")}
          </Link>
        </p>
      )}
      {copy === null && <p>{t("noCopy")}</p>}
      {copy && (
        <>
          <p className="text-zinc-600 dark:text-zinc-400">
            {t("readOnly", { date: formatSyncedAt(copy.syncedAt, locale) })}
          </p>
          {copy.cards.length === 0 ? (
            <p>{t("empty")}</p>
          ) : (
            <>
              <label className="block space-y-1.5">
                <span className="block text-sm font-medium">{t("search")}</span>
                <input
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  className="block min-h-11 w-full rounded-md border border-zinc-400 bg-transparent px-3 text-base dark:border-zinc-600"
                />
              </label>
              <div className="flex flex-wrap items-center justify-between gap-4">
                <p role="status" className={mutedClass}>
                  {t("count", { count: cards.length })}
                </p>
                <ViewModeToggle />
              </div>
              {mode === "grid" ? (
                <CollectionGrid
                  label={t("title")}
                  cards={cards}
                  onOpen={(id) => setSelected(cards.find((card) => card.id === id))}
                />
              ) : (
                <ul
                  aria-label={t("title")}
                  className="divide-y divide-zinc-200 dark:divide-zinc-800"
                >
                  {cards.map((card) => (
                    <li key={card.id}>
                      <button
                        type="button"
                        onClick={() => setSelected(card)}
                        className="flex min-h-14 w-full items-center justify-between gap-4 py-2 text-left"
                      >
                        <span className="min-w-0">
                          <span className="block font-medium">{displayName(card)}</span>
                          {card.printedName && (
                            <span className={`block ${mutedClass}`}>{card.name}</span>
                          )}
                          <span className={`block ${mutedClass}`}>{card.setName}</span>
                          <span className={`flex flex-wrap gap-x-2 ${mutedClass}`}>
                            <span>{labels.finish(card.finish)}</span> <span>{card.condition}</span>{" "}
                            <span>{labels.language(card.language)}</span>
                          </span>
                        </span>
                        <span className="shrink-0 tabular-nums">
                          {t("quantity", { quantity: card.quantity })}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </>
      )}
      {selected && <CardDetail card={selected} onClose={() => setSelected(undefined)} />}
    </div>
  );
}

/** Os mesmos dados do detalhe da coleção, sem nenhuma ação que grave. */
function CardDetail({ card, onClose }: { card: OfflineCard; onClose: () => void }) {
  const t = useTranslations("Offline");
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-label={displayName(card)}
      onClose={onClose}
      className="m-auto w-[min(44rem,calc(100vw-2rem))] rounded-lg bg-white p-4 text-zinc-900 backdrop:bg-black/60 sm:p-6 dark:bg-zinc-900 dark:text-zinc-50"
    >
      <div className="grid gap-6 sm:grid-cols-[14rem_1fr]">
        <CardFaces card={card} missing={t("noImage")} />
        <div className="min-w-0 space-y-4">
          <CardHeading card={card} />
          <CardFacts card={card} />
          <CardText card={card} />
        </div>
      </div>
      <button
        type="button"
        onClick={() => dialog.current?.close()}
        className={`${buttonClass} mt-4 w-full`}
      >
        {t("close")}
      </button>
    </dialog>
  );
}
