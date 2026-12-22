"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import { CONDITIONS, FINISHES } from "@/lib/cards";
import type { StorageLocation } from "@/lib/collection-client";
import { DEFAULT_VIEW, NO_LOCATION, SORTS, type CollectionView } from "@/lib/collection-view";
import type { OfflineCard } from "@/lib/offline/snapshot";

import { buttonClass, SelectField, TextField, useCardLabels, type Option } from "./ui";

/** Um valor de cada, em ordem alfabética. */
function distinct(options: Option[]) {
  const byValue = new Map(options.map((option) => [option.value, option]));
  return [...byValue.values()].sort((a, b) => a.label.localeCompare(b.label, "pt-BR"));
}

/** Oferece só o que existe na coleção, mais o que já veio escolhido no endereço. */
export function CollectionFilters({
  cards,
  locations,
  view,
  onChange,
}: {
  cards: OfflineCard[];
  locations: StorageLocation[];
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
    locationId: (id: string) =>
      locations.find((location) => location.id === id)?.name ?? t("errors.LOCATION_NOT_FOUND"),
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
    locationId: [
      ...distinct(
        cards.flatMap(({ location }) =>
          location ? [{ value: location.id, label: location.name }] : [],
        ),
      ),
      { value: NO_LOCATION, label: t("noLocation") },
    ],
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
    <div className="space-y-4">
      <TextField
        type="search"
        label={t("filters.name")}
        value={view.name}
        onChange={(event) => onChange({ ...view, name: event.target.value })}
      />
      <button
        type="button"
        aria-expanded={open}
        aria-controls="filtros-da-colecao"
        onClick={() => setOpen(!open)}
        className={`${buttonClass} w-full md:hidden`}
      >
        {t("filters.toggle")}
      </button>
      <div
        id="filtros-da-colecao"
        className={`grid-cols-2 gap-4 md:grid md:grid-cols-4 ${open ? "grid" : "hidden"}`}
      >
        {select("set", t("filters.set"))}
        {select("finish", t("filters.finish"))}
        {select("condition", t("filters.condition"))}
        {select("language", t("filters.language"))}
        {select("locationId", t("filters.location"))}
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
          <button
            type="button"
            onClick={() => onChange(DEFAULT_VIEW)}
            className={`${buttonClass} self-end`}
          >
            {t("filters.clear")}
          </button>
        )}
      </div>
    </div>
  );
}
