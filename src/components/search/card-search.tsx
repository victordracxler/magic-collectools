"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";

import { CardFilterPanel } from "@/components/cards/card-filters";
import type { ItemValues } from "@/components/collection/item-fields";
import { TextField } from "@/components/ui/field";
import { Message } from "@/components/ui/message";
import { PageTitle } from "@/components/ui/page-title";
import { ToggleGroup } from "@/components/ui/toggle-group";
import {
  collectionOptions,
  countActive,
  filtersFromParams,
  filtersToParams,
  type CardFilters,
} from "@/lib/card-filters";
import type { StorageLocation } from "@/lib/collection-client";
import type { OfflineCard } from "@/lib/offline/snapshot";
import { useAddressState } from "@/lib/use-address-state";

import { AllResults } from "./all-results";
import { CollectionResults } from "./collection-results";

type SearchState = { source: "all" | "collection"; name: string; filters: CardFilters };

const SOURCE = "origem";
const COLLECTION = "colecao";
const NAME = "nome";

const readState = (params: URLSearchParams): SearchState => ({
  source: params.get(SOURCE) === COLLECTION ? "collection" : "all",
  name: params.get(NAME) ?? "",
  filters: filtersFromParams(params),
});

const writeState = ({ source, name, filters }: SearchState) =>
  new URLSearchParams([
    ...(source === "collection" ? [[SOURCE, COLLECTION]] : []),
    ...(name ? [[NAME, name]] : []),
    ...filtersToParams(filters),
  ]);

const FIRST_COPY: ItemValues = {
  quantity: "1",
  finish: "nonfoil",
  condition: "NM",
  language: "pt",
  locationId: null,
  newLocation: null,
};

/** Busca em todas as cartas ou só nas da pessoa, com os mesmos nome e filtros (REQ-BUS-01 a 04). */
export function CardSearch({
  cards,
  subtypeNames,
  locations: savedLocations,
}: {
  cards: OfflineCard[];
  /** Nome em português dos subtipos da coleção. */
  subtypeNames: Record<string, string>;
  locations: StorageLocation[];
}) {
  const t = useTranslations("Search");
  const router = useRouter();
  const [refreshing, startRefresh] = useTransition();
  const [search, setSearch] = useAddressState(readState, writeState, { refreshing });
  const { source, name, filters } = search;
  const nameField = useRef<HTMLInputElement>(null);
  const [notices, setNotices] = useState<string[]>([]);
  // Condição, idioma e local continuam para a carta seguinte.
  const [copy, setCopy] = useState(FIRST_COPY);
  const [created, setCreated] = useState<StorageLocation[]>([]);
  /** Muda a cada carta adicionada, para o foco voltar ao nome quando a janela dela já saiu. */
  const [round, setRound] = useState(0);

  useEffect(() => {
    if (round === 0) return;
    nameField.current?.focus();
    nameField.current?.select();
  }, [round]);

  const own = useMemo(() => collectionOptions(cards, subtypeNames), [cards, subtypeNames]);

  const change = (changes: Partial<SearchState>) => {
    setNotices([]);
    setSearch((current) => ({ ...current, ...changes }));
  };

  return (
    <div className="space-y-6">
      <PageTitle>{t("title")}</PageTitle>
      <div className="grid gap-4 lg:grid-cols-[18rem_minmax(0,1fr)] lg:items-end lg:gap-x-8">
        <ToggleGroup
          label={t("source")}
          options={(["all", "collection"] as const).map((value) => ({ value, label: t(value) }))}
          value={source}
          onValue={(value) => change({ source: value })}
        />
        <TextField
          ref={nameField}
          type="search"
          label={t("name")}
          value={name}
          autoFocus={!name && countActive(filters) === 0}
          autoComplete="off"
          onChange={(event) => change({ name: event.target.value })}
        />
      </div>
      <Message role="status">
        {notices.length > 0 && notices.map((notice) => <p key={notice}>{notice}</p>)}
      </Message>
      <div className="space-y-6 lg:grid lg:grid-cols-[18rem_minmax(0,1fr)] lg:gap-x-8 lg:space-y-0">
        <section
          aria-label={t("filters")}
          // A folga em volta deixa à mostra o contorno do foco, que a rolagem cortaria.
          className="lg:sticky lg:top-0 lg:-m-2 lg:max-h-dvh lg:self-start lg:overflow-y-auto lg:p-2 lg:pb-6 lg:[scrollbar-width:thin]"
        >
          <CardFilterPanel
            filters={filters}
            onChange={(next) => change({ filters: next })}
            own={source === "collection" ? own : undefined}
            buttonClass="lg:hidden"
            openClass="lg:block"
          />
        </section>
        <div className="min-w-0 space-y-4">
          {source === "all" ? (
            <AllResults
              name={name}
              filters={filters}
              copy={{
                start: copy,
                locations: [
                  ...savedLocations,
                  ...created.filter(({ id }) => !savedLocations.some((one) => one.id === id)),
                ],
                onLocationCreated: (location) => setCreated((current) => [...current, location]),
              }}
              onOpen={() => setNotices([])}
              onAdded={(lines, values) => {
                // O acabamento é de cada carta: não faz sentido repetir o da anterior.
                if (values) setCopy({ ...values, quantity: "1", finish: "nonfoil" });
                setNotices(lines);
                setRound((current) => current + 1);
                startRefresh(() => router.refresh());
              }}
            />
          ) : (
            <CollectionResults
              cards={cards}
              locations={savedLocations}
              name={name}
              filters={filters}
              onSearchAll={() => {
                change({ source: "all" });
                nameField.current?.focus();
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
}
