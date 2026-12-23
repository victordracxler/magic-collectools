"use client";

import { useTranslations } from "next-intl";
import { useState, type Dispatch, type SetStateAction } from "react";

import { RequiresConnection } from "@/components/offline/connection-status";
import { Button, textLinkClass } from "@/components/ui/button";
import { SelectField, TextField } from "@/components/ui/field";
import { CONDITIONS, FINISHES, LANGUAGES, type Condition, type Finish } from "@/lib/cards";
import { createLocation, type StorageLocation } from "@/lib/collection-client";

import { useAction, useCardLabels, useErrorText } from "./ui";

export type ItemValues = {
  /** Texto do campo, que pode estar vazio enquanto a pessoa digita. */
  quantity: string;
  finish: string;
  condition: string;
  language: string;
  locationId: string | null;
  /** Nome digitado de um local ainda não criado; `null` quando não há um em criação. */
  newLocation: string | null;
};

/** O número digitado ou `null`, se não for inteiro ou passar do que a API aceita. */
export function parseQuantity(text: string, min: number) {
  const quantity = /^\d{1,4}$/.test(text.trim()) ? Number(text) : -1;
  return quantity >= min ? quantity : null;
}

type PrintingOptions = { finishes: string[]; languages: string[] };

/** Mantém o acabamento e o idioma, a não ser que a edição escolhida não os tenha. */
export const attributesFor = (
  printing: PrintingOptions,
  current: Pick<ItemValues, "finish" | "language">,
) => ({
  finish: printing.finishes.includes(current.finish) ? current.finish : printing.finishes[0]!,
  language: startingLanguage(printing, current.language),
});

/** Os idiomas da lista valem em qualquer edição; os raros, só nas que existem neles. */
function startingLanguage({ languages }: PrintingOptions, previous: string) {
  const known: readonly string[] = LANGUAGES;
  if (languages.includes(previous)) return previous;
  if (!languages.some((language) => known.includes(language))) return languages[0]!;
  return known.includes(previous) ? previous : "pt";
}

export type ItemErrors = { quantity?: string; location?: string };

/** Os valores vêm de listas com estes mesmos códigos. */
export const toItemAttributes = ({ finish, condition, language, locationId }: ItemValues) => ({
  finish: finish as Finish,
  condition: condition as Condition,
  language,
  locationId,
});

/** Atributos da cópia, iguais ao adicionar e ao editar. */
export function ItemFields({
  values,
  onChange,
  printing,
  locations,
  onLocationCreated,
  errors,
}: {
  values: ItemValues;
  /** Muda sempre a partir do valor atual: criar um local demora, e o resto pode mudar enquanto isso. */
  onChange: Dispatch<SetStateAction<ItemValues>>;
  /** Só aparecem os acabamentos da impressão, e os idiomas raros em que ela existe. */
  printing: PrintingOptions;
  locations: StorageLocation[];
  onLocationCreated: (location: StorageLocation) => void;
  errors: ItemErrors;
}) {
  const t = useTranslations("Collection");
  const labels = useCardLabels();
  const finishes = FINISHES.filter((code) => printing.finishes.includes(code));
  const known: readonly string[] = LANGUAGES;
  const languages = [...known, ...printing.languages.filter((code) => !known.includes(code))];
  const set = (changes: Partial<ItemValues>) => onChange((current) => ({ ...current, ...changes }));
  const step = (change: number) =>
    onChange((current) => {
      // Um item que já passa de 9999, pela soma de dois, não pode cair para zero aqui.
      const quantity = Number.parseInt(current.quantity, 10) || 0;
      return { ...current, quantity: String(Math.max(0, quantity + change)) };
    });

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-2">
        <div className="flex-1">
          <TextField
            label={t("fields.quantity")}
            inputMode="numeric"
            autoComplete="off"
            value={values.quantity}
            error={errors.quantity}
            onChange={(event) => set({ quantity: event.target.value })}
          />
        </div>
        {([-1, 1] as const).map((change) => (
          <Button
            key={change}
            aria-label={t(change < 0 ? "fields.less" : "fields.more")}
            onClick={() => step(change)}
            className="mt-[1.625rem] text-lg"
          >
            {change < 0 ? "−" : "+"}
          </Button>
        ))}
      </div>
      <SelectField
        label={t("fields.finish")}
        value={values.finish}
        options={finishes.map((code) => ({ value: code, label: labels.finish(code) }))}
        onValue={(finish) => set({ finish })}
      />
      <SelectField
        label={t("fields.condition")}
        value={values.condition}
        options={CONDITIONS.map((code) => ({ value: code, label: labels.condition(code) }))}
        onValue={(condition) => set({ condition })}
      />
      <SelectField
        label={t("fields.language")}
        value={values.language}
        options={languages.map((code) => ({ value: code, label: labels.language(code) }))}
        onValue={(language) => set({ language })}
      />
      <LocationField
        value={values.locationId}
        locations={locations}
        onValue={(locationId) => set({ locationId, newLocation: null })}
        name={values.newLocation}
        onName={(newLocation) => set({ newLocation })}
        pendingError={errors.location}
        onCreated={onLocationCreated}
      />
    </div>
  );
}

const NEW = "novo";

function LocationField({
  value,
  name,
  locations,
  onValue,
  onName,
  onCreated,
  pendingError,
}: {
  value: string | null;
  locations: StorageLocation[];
  /** Escolhe um local e encerra a criação de outro. */
  onValue: (id: string | null) => void;
  name: string | null;
  onName: (name: string | null) => void;
  pendingError?: string;
  onCreated: (location: StorageLocation) => void;
}) {
  const t = useTranslations("Collection");
  const errorText = useErrorText();
  const [saving, run] = useAction();
  const [error, setError] = useState<string>();

  async function create() {
    setError(undefined);
    const result = await run(() => createLocation(name ?? ""));
    if (!result) return;
    if (!result.ok) {
      setError(
        errorText(result.code === "INVALID_INPUT" ? "LOCATION_NAME" : result.code, "SAVE_FAILED"),
      );
      return;
    }
    onCreated(result.data);
    onValue(result.data.id);
  }

  return (
    <div className="space-y-3">
      <SelectField
        label={t("fields.location")}
        value={name !== null ? NEW : (value ?? "")}
        options={[
          { value: "", label: t("noLocation") },
          ...locations.map((location) => ({ value: location.id, label: location.name })),
          { value: NEW, label: t("fields.newLocation") },
        ]}
        onValue={(chosen) => {
          setError(undefined);
          if (chosen === NEW) onName("");
          else onValue(chosen || null);
        }}
      />
      {name !== null && (
        <div className="space-y-3 rounded-control border border-line p-3">
          <TextField
            label={t("fields.newLocationName")}
            value={name}
            error={error ?? pendingError}
            autoFocus
            autoComplete="off"
            onChange={(event) => onName(event.target.value)}
            onKeyDown={(event) => {
              // Enter aqui cria o local; sem isto, enviaria a carta.
              if (event.key !== "Enter") return;
              event.preventDefault();
              void create();
            }}
          />
          <div className="flex flex-wrap gap-2">
            <RequiresConnection>
              <Button onClick={create} disabled={saving}>
                {saving ? t("detail.saving") : t("fields.createLocation")}
              </Button>
            </RequiresConnection>
            <button
              type="button"
              onClick={() => {
                setError(undefined);
                onName(null);
              }}
              disabled={saving}
              className={`${textLinkClass} px-2`}
            >
              {t("fields.cancelLocation")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
