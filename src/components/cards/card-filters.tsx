"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useId, useState, type ReactNode } from "react";

import { useErrorText } from "@/components/collection/ui";
import { Button, optionClass } from "@/components/ui/button";
import { SelectField, TextField } from "@/components/ui/field";
import { SuggestField } from "@/components/ui/suggest-field";
import { ToggleGroup } from "@/components/ui/toggle-group";
import {
  COLORS,
  COST_DIGITS,
  countActive,
  invertedCost,
  NO_FILTERS,
  RARITIES,
  toggleColor,
  TYPES,
  type CardFilters,
  type FilterOptions,
} from "@/lib/card-filters";
import { listFilterOptions } from "@/lib/collection-client";

import { ManaSymbol } from "./mana-text";

export type FilterProps = {
  filters: CardFilters;
  onChange: (filters: CardFilters) => void;
  /** Só o que há na coleção, quando é nela que se busca; sem isto, as opções são as de toda a base. */
  own?: FilterOptions;
};

/** As listas de toda a base chegam quando a pessoa vai a um dos campos, ou para dar nome a um código. */
function useFilterOptions({ set, subtype }: CardFilters, own?: FilterOptions) {
  const [all, setAll] = useState<FilterOptions>();
  const [failure, setFailure] = useState<string>();
  /** Muda a cada ida a um dos campos sem ter a lista: depois de uma falha, é uma nova tentativa. */
  const [asked, setAsked] = useState(0);

  const findSet = (options?: FilterOptions) => options?.sets.find(({ code }) => code === set);
  const findSubtype = (options?: FilterOptions) =>
    options?.subtypes.find(({ name }) => name === subtype);
  const chosenSet = findSet(own) ?? findSet(all);
  const chosenSubtype = findSubtype(own) ?? findSubtype(all);
  const unknown = Boolean((set && !chosenSet) || (subtype && !chosenSubtype));
  const needed = !all && (asked > 0 || unknown);
  useEffect(() => {
    if (!needed) return;
    let current = true;
    void listFilterOptions().then((result) => {
      if (!current) return;
      setFailure(result.ok ? undefined : result.code);
      if (result.ok) setAll(result.data);
    });
    return () => {
      current = false;
    };
  }, [needed, asked]);

  return {
    options: own ?? all,
    load: own || all ? undefined : () => setAsked((count) => count + 1),
    failure: own ? undefined : failure,
    setName: chosenSet?.name ?? set.toUpperCase(),
    subtypeName: chosenSubtype?.translation ?? subtype,
  };
}

/** Os filtros da busca (REQ-BUS-02). Cabem em uma coluna estreita ou na largura de uma janela. */
export function CardFilterFields({ filters, onChange, own }: FilterProps) {
  const t = useTranslations("CardFilters");
  const errorText = useErrorText();
  const { options, load, failure, setName, subtypeName } = useFilterOptions(filters, own);
  const set = (changes: Partial<CardFilters>) => onChange({ ...filters, ...changes });
  const error = failure && errorText(failure, "SEARCH_FAILED");
  const active = countActive(filters) > 0;

  const cost = (field: "minCost" | "maxCost", failed?: string) => (
    <TextField
      label={t(field)}
      inputMode="numeric"
      autoComplete="off"
      value={filters[field] ?? ""}
      error={failed}
      onChange={(event) => {
        const digits = event.target.value.replace(/\D/g, "").slice(0, COST_DIGITS);
        set({ [field]: digits ? Number(digits) : null });
      }}
    />
  );
  return (
    <div className="@container">
      <div className="grid gap-x-4 gap-y-5 @md:grid-cols-2">
        <SuggestField
          label={t("set")}
          options={options?.sets.map(({ code, name }) => ({
            value: code,
            label: name,
            hint: code.toUpperCase(),
          }))}
          valueLabel={setName}
          error={error}
          onOpen={load}
          onValue={(code) => set({ set: code })}
        />
        <SelectField
          label={t("type")}
          value={filters.type}
          options={[
            { value: "", label: t("anyType") },
            ...TYPES.map((type) => ({ value: type, label: t(`types.${type}`) })),
          ]}
          onValue={(type) => set({ type: type as CardFilters["type"] })}
        />
        <SuggestField
          label={t("subtype")}
          options={options?.subtypes.map(({ name, translation }) => ({
            value: name,
            label: translation ?? name,
            hint: translation && translation !== name ? name : undefined,
          }))}
          valueLabel={subtypeName}
          error={error}
          onOpen={load}
          onValue={(subtype) => set({ subtype })}
        />
        <div className="grid grid-cols-2 items-start gap-2">
          {cost("minCost")}
          {cost("maxCost", invertedCost(filters) ? t("costError") : undefined)}
        </div>
        <Colors filters={filters} onChange={set} />
        <Choices label={t("rarity")}>
          <div className="flex flex-wrap gap-2">
            {RARITIES.map((rarity) => {
              const chosen = filters.rarities.includes(rarity);
              return (
                <button
                  key={rarity}
                  type="button"
                  aria-pressed={chosen}
                  onClick={() =>
                    set({
                      rarities: RARITIES.filter((one) =>
                        one === rarity ? !chosen : filters.rarities.includes(one),
                      ),
                    })
                  }
                  className={`${optionClass} border border-muted bg-sheet`}
                >
                  {t(`rarities.${rarity}`)}
                </button>
              );
            })}
          </div>
        </Choices>
        {/* Fica no lugar mesmo sem uso: se sumisse ao ser tocado, levaria o foco junto. */}
        <Button
          aria-disabled={!active}
          onClick={() => active && onChange(NO_FILTERS)}
          className="@md:col-span-2 @md:justify-self-start"
        >
          {t("clear")}
        </Button>
      </div>
    </div>
  );
}

function Choices({ label, children }: { label: string; children: ReactNode }) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id} className="space-y-1.5 @md:col-span-2">
      <p id={id} className="text-sm font-medium text-muted">
        {label}
      </p>
      {children}
    </div>
  );
}

/** A frase embaixo dos símbolos diz, com o nome das cores, o que cada modo vai trazer. */
function Colors({
  filters: { colorMode, colors },
  onChange,
}: {
  filters: CardFilters;
  onChange: (changes: Partial<CardFilters>) => void;
}) {
  const t = useTranslations("CardFilters");
  const tMana = useTranslations("Mana");
  const format = useFormatter();
  const names = format.list(colors.map((color) => tMana(color)));
  const meaning =
    colors[0] === "C"
      ? t("onlyColorless")
      : colors.length > 0
        ? t(`meanings.${colorMode}`, { colors: names })
        : t(`modeHints.${colorMode}`);

  return (
    <Choices label={t("color")}>
      <ToggleGroup
        label={t("colorMode")}
        options={(["color", "identity"] as const).map((mode) => ({
          value: mode,
          label: t(`modes.${mode}`),
        }))}
        value={colorMode}
        onValue={(mode) => onChange({ colorMode: mode })}
      />
      <div className="grid grid-cols-6 gap-1 @md:max-w-80">
        {COLORS.map((color) => (
          <button
            key={color}
            type="button"
            aria-label={tMana(color)}
            title={tMana(color)}
            aria-pressed={colors.includes(color)}
            onClick={() => onChange({ colors: toggleColor(colors, color) })}
            className="flex min-h-11 items-center justify-center rounded-control border border-transparent text-xl hover:border-muted aria-pressed:bg-pocket aria-pressed:inset-ring-3 aria-pressed:inset-ring-accent"
          >
            <ManaSymbol symbol={color} />
          </button>
        ))}
      </div>
      <p className="min-h-10 text-sm @md:min-h-0 text-muted">{meaning}</p>
    </Choices>
  );
}

/** Os mesmos filtros atrás de um botão, que diz quantos estão em uso, para onde não cabem à vista. */
export function CardFilterPanel({
  openClass = "",
  buttonClass = "",
  ...fields
}: FilterProps & {
  /** Classes para deixar o painel sempre à vista em telas largas, sem o botão. */
  openClass?: string;
  buttonClass?: string;
}) {
  const t = useTranslations("CardFilters");
  const id = useId();
  const [open, setOpen] = useState(false);
  return (
    <div className="space-y-4">
      <Button
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
        className={`w-full ${buttonClass}`}
      >
        {t("toggle", { count: countActive(fields.filters) })}
      </Button>
      <div id={id} className={`${open ? "" : "hidden"} ${openClass}`}>
        <CardFilterFields {...fields} />
      </div>
    </div>
  );
}
