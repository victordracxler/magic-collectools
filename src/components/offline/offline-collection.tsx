"use client";

import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";

import { CollectionBinder, useOpenCard } from "@/components/collection/collection-binder";
import { useGrouping } from "@/components/collection/use-view-mode";
import { ViewModeToggle } from "@/components/collection/view-mode-toggle";
import { textLinkClass } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { PageTitle } from "@/components/ui/page-title";
import { applyView, asGroups, DEFAULT_VIEW, groupCards } from "@/lib/collection-view";
import { readSnapshot } from "@/lib/offline/store";

import { formatSyncedAt } from "./format";
import { useOnline } from "./use-online";

type Copy = NonNullable<Awaited<ReturnType<typeof readSnapshot>>>;
const NO_CARDS: Copy["cards"] = [];

export function OfflineCollection() {
  const t = useTranslations("Offline");
  const locale = useLocale();
  const online = useOnline();
  const grouped = useGrouping()[0] === "card";
  // `undefined` enquanto lê o aparelho; `null` quando não há cópia.
  const [copy, setCopy] = useState<Copy | null>();
  const [query, setQuery] = useState("");
  const [locationId, setLocationId] = useState("");
  const cards = copy?.cards ?? NO_CARDS;
  // Sem a lista de locais, o detalhe é só de leitura.
  const card = useOpenCard(cards);

  useEffect(() => {
    readSnapshot().then(setCopy, () => setCopy(null));
  }, []);

  const groups = useMemo(() => {
    const view = { ...DEFAULT_VIEW, name: query, locationId };
    const shown = applyView(cards, view);
    return grouped ? groupCards(shown, view) : asGroups(shown);
  }, [cards, query, locationId, grouped]);

  const heading = (
    <>
      <PageTitle>{t("title")}</PageTitle>
      {online && (
        <p className="flex flex-wrap items-center gap-x-2">
          {t("online")}{" "}
          <Link href="/colecao" className={textLinkClass}>
            {t("openCollection")}
          </Link>
        </p>
      )}
      {copy && (
        <p className="text-muted">
          {t("readOnly", { date: formatSyncedAt(copy.syncedAt, locale) })}
        </p>
      )}
    </>
  );

  if (cards.length === 0) {
    return (
      <div className="space-y-6">
        {heading}
        {copy === null && <p>{t("noCopy")}</p>}
        {copy && <p className="font-semibold">{t("empty")}</p>}
      </div>
    );
  }
  return (
    <CollectionBinder
      label={t("title")}
      cards={cards}
      groups={groups}
      card={card}
      locationId={locationId}
      onLocation={setLocationId}
    >
      {heading}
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
    </CollectionBinder>
  );
}
