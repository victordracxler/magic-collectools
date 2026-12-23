"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";

import { CardFaces, CardFacts, CardHeading, CardText } from "@/components/collection/card-info";
import { CollectionGrid } from "@/components/collection/collection-grid";
import { GroupDialog } from "@/components/collection/group-dialog";
import { useCardLabels } from "@/components/collection/ui";
import { useGrouping, useViewMode } from "@/components/collection/use-view-mode";
import { ViewModeToggle } from "@/components/collection/view-mode-toggle";
import { textLinkClass } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { TextField } from "@/components/ui/field";
import { PageTitle } from "@/components/ui/page-title";
import { Sheet } from "@/components/ui/sheet";
import {
  applyView,
  asGroups,
  DEFAULT_VIEW,
  displayName,
  groupCards,
  type CardGroup,
} from "@/lib/collection-view";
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
  const tCollection = useTranslations("Collection");
  const [mode] = useViewMode();
  const grouped = useGrouping()[0] === "card";
  // `undefined` enquanto lê o aparelho; `null` quando não há cópia.
  const [copy, setCopy] = useState<Copy | null>();
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<OfflineCard>();
  const [openGroup, setOpenGroup] = useState<CardGroup>();

  useEffect(() => {
    readSnapshot().then(setCopy, () => setCopy(null));
  }, []);

  const groups = useMemo(() => {
    const view = { ...DEFAULT_VIEW, name: query };
    const shown = applyView(copy?.cards ?? [], view);
    return grouped ? groupCards(shown, view) : asGroups(shown);
  }, [copy, query, grouped]);

  function open(group: CardGroup) {
    if (group.items.length === 1) setSelected(group.items[0]);
    else setOpenGroup(group);
  }

  return (
    <div className="space-y-6">
      <PageTitle>{t("title")}</PageTitle>
      {online && (
        <p className="flex flex-wrap items-center gap-x-2">
          {t("online")}{" "}
          <Link href="/colecao" className={textLinkClass}>
            {t("openCollection")}
          </Link>
        </p>
      )}
      {copy === null && <p>{t("noCopy")}</p>}
      {copy && (
        <>
          <p className="text-muted">
            {t("readOnly", { date: formatSyncedAt(copy.syncedAt, locale) })}
          </p>
          {copy.cards.length === 0 ? (
            <p className="font-semibold">{t("empty")}</p>
          ) : (
            <>
              <TextField
                type="search"
                label={t("search")}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
              <div className="flex flex-wrap items-center justify-between gap-4">
                <p role="status" className="text-sm text-muted">
                  {t("count", { count: groups.length })}
                </p>
                <ViewModeToggle />
              </div>
              {groups.length > 0 && (
                <Sheet>
                  {mode === "grid" ? (
                    <CollectionGrid label={t("title")} groups={groups} onOpen={open} />
                  ) : (
                    <ul aria-label={t("title")} className="divide-y divide-line">
                      {groups.map((group) => {
                        const {
                          items: [card],
                          copies,
                          editions,
                        } = group;
                        return (
                          <li key={card.id}>
                            <button
                              type="button"
                              onClick={() => open(group)}
                              className="flex min-h-14 w-full items-center justify-between gap-4 py-2 text-left"
                            >
                              <span className="min-w-0">
                                <span className="block font-semibold">{displayName(card)}</span>
                                {card.printedName && (
                                  <span className="block text-sm text-muted">{card.name}</span>
                                )}
                                <span className="block text-sm text-muted">
                                  {editions > 1
                                    ? tCollection("editions", { count: editions })
                                    : card.setName}
                                </span>
                                {group.items.length === 1 && (
                                  <span className="flex flex-wrap gap-x-2 text-sm text-muted">
                                    <span>{labels.finish(card.finish)}</span>{" "}
                                    <span>{card.condition}</span>{" "}
                                    <span>{labels.language(card.language)}</span>
                                  </span>
                                )}
                              </span>
                              <span className="shrink-0 tabular-nums">
                                {t("quantity", { quantity: copies })}
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </Sheet>
              )}
            </>
          )}
        </>
      )}
      {openGroup && (
        <GroupDialog
          group={openGroup}
          onOpen={(id) => setSelected(openGroup.items.find((card) => card.id === id))}
          onClose={() => setOpenGroup(undefined)}
        />
      )}
      {selected && <CardDetail card={selected} onClose={() => setSelected(undefined)} />}
    </div>
  );
}

/** Os mesmos dados do detalhe da coleção, sem nenhuma ação que grave. */
function CardDetail({ card, onClose }: { card: OfflineCard; onClose: () => void }) {
  const t = useTranslations("Offline");

  return (
    <Dialog label={displayName(card)} closeLabel={t("close")} onClose={onClose}>
      <div className="grid gap-6 sm:grid-cols-[14rem_1fr]">
        <CardFaces card={card} missing={t("noImage")} />
        <div className="min-w-0 space-y-4">
          <CardHeading card={card} />
          <CardFacts card={card} />
          <CardText card={card} />
        </div>
      </div>
    </Dialog>
  );
}
