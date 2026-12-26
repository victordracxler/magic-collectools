"use client";

import { useRouter } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import { useMemo } from "react";

import { SearchStatus } from "@/components/cards/search-results";
import { CardWindows, PageNotices, useOpenCard } from "@/components/collection/collection-binder";
import { pocketGridClass } from "@/components/collection/collection-grid";
import { useCardLabels } from "@/components/collection/ui";
import { Button } from "@/components/ui/button";
import { CardPocket } from "@/components/ui/card-pocket";
import { Sheet } from "@/components/ui/sheet";
import { invertedCost, type CardFilters } from "@/lib/card-filters";
import { FINISHES } from "@/lib/cards";
import type { StorageLocation } from "@/lib/collection-client";
import {
  DEFAULT_VIEW,
  displayName,
  groupCards,
  itemIds,
  searchCollection,
  viewToParams,
  type CardGroup,
} from "@/lib/collection-view";
import type { OfflineCard } from "@/lib/offline/snapshot";

import { ResultPhoto } from "./result-photo";

/** Resultados de "Minha coleção": só cartas que a pessoa tem, com os dados das cópias (REQ-BUS-04). */
export function CollectionResults({
  cards,
  locations,
  name,
  filters,
  onSearchAll,
}: {
  cards: OfflineCard[];
  locations: StorageLocation[];
  name: string;
  filters: CardFilters;
  onSearchAll: () => void;
}) {
  const t = useTranslations("Search");
  const tCollection = useTranslations("Collection");
  const router = useRouter();
  const card = useOpenCard(cards, locations, { windows: true });
  const groups = useMemo(() => {
    const found = searchCollection(cards, { name }, filters);
    return found && groupCards(found, DEFAULT_VIEW);
  }, [cards, name, filters]);

  const windows = (
    <>
      <PageNotices card={card} />
      <CardWindows
        card={card}
        backLabel={t("back")}
        onLocation={(locationId) =>
          card.leave(() => router.push(`/colecao?${viewToParams({ ...DEFAULT_VIEW, locationId })}`))
        }
      />
    </>
  );
  if (cards.length === 0) {
    return (
      <>
        {windows}
        <Sheet className="max-w-[672px] space-y-4 sm:p-6">
          <p className="font-semibold">{tCollection("empty")}</p>
          <p className="text-muted">{t("emptyHint")}</p>
          <Button variant="primary" onClick={onSearchAll}>
            {t("searchAll")}
          </Button>
        </Sheet>
      </>
    );
  }
  return (
    <>
      {windows}
      <SearchStatus>
        {invertedCost(filters)
          ? t("fixCost")
          : groups
            ? t("totalOwned", {
                cards: groups.length,
                copies: groups.reduce((sum, { copies }) => sum + copies, 0),
              })
            : tCollection("errors.FILTERS_NOT_READY")}
      </SearchStatus>
      <div className={groups?.length ? "@container" : "hidden"}>
        <Sheet id={card.sheetId} tabIndex={-1} className="outline-none">
          <ul data-results aria-label={t("results")} className={pocketGridClass}>
            {groups?.map((group) => (
              <li
                key={group.items[0].oracleId}
                className="[contain-intrinsic-size:auto_20rem] [content-visibility:auto]"
              >
                <button
                  type="button"
                  data-items={itemIds(group)}
                  onClick={() => card.open(group)}
                  // `content-visibility` corta o que passa do item: o foco fica por dentro.
                  className="block h-full w-full rounded-pocket text-left focus-visible:-outline-offset-3"
                >
                  <OwnedCard group={group} />
                </button>
              </li>
            ))}
          </ul>
        </Sheet>
      </div>
    </>
  );
}

function OwnedCard({ group: { items, copies } }: { group: CardGroup }) {
  const t = useTranslations("Search");
  const tCollection = useTranslations("Collection");
  const format = useFormatter();
  const labels = useCardLabels();
  const [first] = items;
  const distinct = (values: string[]) => format.list([...new Set(values)]);

  const decks = new Map<string, number>();
  for (const { name, quantity } of items.flatMap((item) => item.decks)) {
    decks.set(name, (decks.get(name) ?? 0) + quantity);
  }
  const places = items.flatMap(({ location, decks: own }) =>
    // "Sem local" só aparece quando não há nem deck nem local (CA-COL-02).
    location ? [location.name] : own.length === 0 ? [tCollection("noLocation")] : [],
  );
  return (
    <CardPocket fill>
      <ResultPhoto imageUrl={first.imageUrl} name={displayName(first)} />
      <span className="mt-1.5 block text-sm font-semibold break-words">
        {displayName(first)}
      </span>{" "}
      {first.printedName && (
        <span className="block text-sm break-words text-muted">{first.name}</span>
      )}{" "}
      <span className="mt-1 block border-t border-line pt-1 text-sm break-words">
        <span className="block">
          {t("copies", {
            copies,
            finishes: format.list(
              FINISHES.filter((code) => items.some(({ finish }) => finish === code)).map(
                labels.finish,
              ),
            ),
          })}
        </span>{" "}
        {places.length > 0 && <span className="block text-muted">{distinct(places)}</span>}{" "}
        {decks.size > 0 && (
          <span className="block text-muted">
            {[...decks]
              .map(([deck, quantity]) => t("inDeck", { deck, quantity }))
              .join(t("separator"))}
          </span>
        )}
      </span>
    </CardPocket>
  );
}
