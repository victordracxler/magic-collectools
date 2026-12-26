"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import { AllCardsStatus, matchesOf, MoreCards } from "@/components/cards/search-results";
import { useCardSearch } from "@/components/cards/use-card-search";
import { pocketGridClass } from "@/components/collection/collection-grid";
import type { CopyDefaults } from "@/components/collection/copy-form";
import type { ItemValues } from "@/components/collection/item-fields";
import { useOnline } from "@/components/offline/use-online";
import { buttonClass } from "@/components/ui/button";
import { CardPocket } from "@/components/ui/card-pocket";
import { Sheet } from "@/components/ui/sheet";
import type { CardFilters } from "@/lib/card-filters";
import { getCard } from "@/lib/collection-client";
import { displayName } from "@/lib/collection-view";
import type { OwnedMatch } from "@/server/cards/search";

import { CardWindow } from "./card-window";
import { ResultPhoto } from "./result-photo";

/** Resultados de "Todas as cartas", com o que a pessoa já tem de cada uma (REQ-BUS-06). */
export function AllResults({
  name,
  filters,
  copy,
  onOpen,
  onAdded,
}: {
  name: string;
  filters: CardFilters;
  copy: CopyDefaults;
  onOpen: () => void;
  /** `values` são os dados da cópia, se a carta foi para a coleção. */
  onAdded: (notices: string[], values?: ItemValues) => void;
}) {
  const t = useTranslations("Search");
  const online = useOnline();
  const search = useCardSearch(name, filters, { paused: !online });
  const [opened, setOpened] = useState<OwnedMatch>();
  const matches = matchesOf(search, filters);

  async function refreshOwned(match: OwnedMatch) {
    const result = await getCard(match);
    if (result.ok) search.updateOwned(match.oracleId, result.data);
  }

  return (
    <>
      {online ? (
        <>
          <AllCardsStatus search={search} filters={filters} />
          {matches.length > 0 && (
            <div className="space-y-6">
              <div className="@container">
                <Sheet>
                  <ul data-results aria-label={t("results")} className={pocketGridClass}>
                    {matches.map((match) => (
                      <li
                        key={match.oracleId}
                        className="[contain-intrinsic-size:auto_20rem] [content-visibility:auto]"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onOpen();
                            setOpened(match);
                          }}
                          // `content-visibility` corta o que passa do item: o foco fica por dentro.
                          className="block h-full w-full rounded-pocket text-left focus-visible:-outline-offset-3"
                        >
                          <Match match={match} />
                        </button>
                      </li>
                    ))}
                  </ul>
                </Sheet>
              </div>
              <MoreCards search={search} />
            </div>
          )}
        </>
      ) : (
        <Sheet className="max-w-[672px] space-y-4 sm:p-6">
          <p role="status">{t("offline")}</p>
          {/* Uma navegação inteira, que o service worker atende sem internet. */}
          <a href="/offline" className={buttonClass("outline")}>
            {t("openOffline")}
          </a>
        </Sheet>
      )}
      {opened && (
        <CardWindow
          match={opened}
          set={filters.set}
          copy={copy}
          onClose={() => setOpened(undefined)}
          onAdded={(notices, values) => {
            setOpened(undefined);
            onAdded(notices, values);
            void refreshOwned(opened);
          }}
        />
      )}
    </>
  );
}

function Match({ match }: { match: OwnedMatch }) {
  const t = useTranslations("Search");
  const { owned, decks, name, printedName, imageUrl } = match;
  const places = [
    ...(owned > 0 ? [t("owned", { owned })] : []),
    ...decks.map(({ name: deck, quantity }) => t("inDeck", { deck, quantity })),
  ];
  return (
    <CardPocket fill>
      <ResultPhoto imageUrl={imageUrl} name={displayName(match)} />
      <span className="mt-1.5 block text-sm font-semibold break-words">
        {displayName(match)}
      </span>{" "}
      {printedName && <span className="block text-sm break-words text-muted">{name}</span>}{" "}
      {places.length > 0 && (
        <span className="mt-1 block border-t border-line pt-1 text-sm break-words">
          {places.join(t("separator"))}
        </span>
      )}
    </CardPocket>
  );
}
