"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { SelectField, TextField, type Option } from "@/components/ui/field";
import { Tabs } from "@/components/ui/tabs";
import { CONDITIONS, FINISHES } from "@/lib/cards";
import { DEFAULT_VIEW, NO_LOCATION, SORTS, type CollectionView } from "@/lib/collection-view";
import type { OfflineCard } from "@/lib/offline/snapshot";

import { useCardLabels } from "./ui";

/** Um valor de cada, em ordem alfabética. */
function distinct(options: Option[]) {
  const byValue = new Map(options.map((option) => [option.value, option]));
  return [...byValue.values()].sort((a, b) => a.label.localeCompare(b.label, "pt-BR"));
}

/**
 * Uma aba para cada local com cartas, além de "Tudo" e "Sem local". O local escolhido continua à
 * mostra depois de ficar vazio.
 */
export function LocationTabs({
  cards,
  value,
  chosenName,
  panelId,
  onValue,
}: {
  cards: OfflineCard[];
  value: string;
  /** Nome do local escolhido, para quando ele não tem mais cartas. */
  chosenName?: string;
  panelId: string;
  onValue: (locationId: string) => void;
}) {
  const t = useTranslations("Collection");
  const used = cards.flatMap(({ location }) =>
    location ? [{ value: location.id, label: location.name }] : [],
  );
  const known = ["", NO_LOCATION, ...used.map((option) => option.value)].includes(value);
  const chosen = { value, label: chosenName ?? t("errors.LOCATION_NOT_FOUND") };

  return (
    <Tabs
      label={t("tabs.label")}
      options={[
        { value: "", label: t("tabs.all") },
        ...distinct(known ? used : [...used, chosen]),
        { value: NO_LOCATION, label: t("noLocation") },
      ]}
      value={value}
      panelId={panelId}
      onValue={onValue}
    />
  );
}

/** Oferece só o que existe na coleção, mais o que já veio escolhido no endereço. */
export function CollectionFilters({
  cards,
  view,
  onChange,
}: {
  cards: OfflineCard[];
  view: CollectionView;
  onChange: (view: CollectionView) => void;
}) {
  const t = useTranslations("Collection");
  const labels = useCardLabels();
  const [open, setOpen] = useState(false);

  const present = (field: "finish" | "condition", codes: readonly string[]) =>
    codes
      .filter((code) => view[field] === code || cards.some((card) => card[field] === code))
      .map((code) => ({ value: code, label: labels[field](code) }));
  /** Nome do que está no filtro, mas não em nenhuma carta. */
  const missing = {
    set: (code: string) => code.toUpperCase(),
    finish: labels.finish,
    condition: labels.condition,
    language: labels.language,
  };
  const chosen = (field: keyof typeof missing, value: string, options: Option[]) =>
    value && !options.some((option) => option.value === value)
      ? [...options, { value, label: missing[field](value) }]
      : options;

  const options = {
    set: distinct(cards.map((card) => ({ value: card.setCode, label: card.setName }))),
    finish: present("finish", FINISHES),
    condition: present("condition", CONDITIONS),
    language: distinct(
      cards.map((card) => ({ value: card.language, label: labels.language(card.language) })),
    ),
  };
  const select = (field: keyof typeof options, label: string) => (
    <SelectField
      label={label}
      value={view[field]}
      options={[
        // Edição e condição são femininas; os outros filtros, masculinos.
        {
          value: "",
          label: t(
            field === "set" || field === "condition" ? "filters.allFeminine" : "filters.all",
          ),
        },
        ...chosen(field, view[field], options[field]),
      ]}
      onValue={(value) => onChange({ ...view, [field]: value })}
    />
  );
  const changed = (Object.keys(DEFAULT_VIEW) as (keyof CollectionView)[]).some(
    (field) => view[field] !== DEFAULT_VIEW[field],
  );

  return (
    <div className="flex flex-col gap-4">
      <TextField
        type="search"
        label={t("filters.name")}
        value={view.name}
        onChange={(event) => onChange({ ...view, name: event.target.value })}
      />
      <Button
        aria-expanded={open}
        aria-controls="filtros-da-colecao"
        onClick={() => setOpen(!open)}
        className="w-full md:hidden"
      >
        {t("filters.toggle")}
      </Button>
      <div
        id="filtros-da-colecao"
        className={`grid-cols-2 gap-4 md:grid md:grid-cols-4 ${open ? "grid" : "hidden"}`}
      >
        {select("set", t("filters.set"))}
        {select("finish", t("filters.finish"))}
        {select("condition", t("filters.condition"))}
        {select("language", t("filters.language"))}
        <SelectField
          label={t("filters.sort")}
          value={view.sort}
          options={SORTS.map((sort) => ({ value: sort, label: t(`sorts.${sort}`) }))}
          onValue={(sort) => onChange({ ...view, sort: sort as CollectionView["sort"] })}
        />
        <SelectField
          label={t("filters.direction")}
          value={view.direction}
          options={(["asc", "desc"] as const).map((value) => ({
            value,
            label: t(`filters.${value}`),
          }))}
          onValue={(value) =>
            onChange({ ...view, direction: value as CollectionView["direction"] })
          }
        />
        {changed && (
          <Button onClick={() => onChange(DEFAULT_VIEW)} className="self-end">
            {t("filters.clear")}
          </Button>
        )}
      </div>
    </div>
  );
}
