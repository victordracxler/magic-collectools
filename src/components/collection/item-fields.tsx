"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import { RequiresConnection } from "@/components/offline/connection-status";
import { CONDITIONS, FINISHES, LANGUAGES, type Condition, type Finish } from "@/lib/cards";
import { createLocation, type StorageLocation } from "@/lib/collection-client";

import { buttonClass, SelectField, TextField, useAction, useCardLabels, useErrorText } from "./ui";

export type ItemValues = {
  /** Texto do campo, que pode estar vazio enquanto a pessoa digita. */
  quantity: string;
  finish: string;
  condition: string;
  language: string;
  locationId: string | null;
};

/** O número digitado ou `null`, se não for inteiro ou passar do que a API aceita. */
export function parseQuantity(text: string, min: number) {
  const quantity = /^\d{1,4}$/.test(text.trim()) ? Number(text) : -1;
  return quantity >= min ? quantity : null;
}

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
  quantityError,
}: {
  values: ItemValues;
  onChange: (values: ItemValues) => void;
  /** Só aparecem os acabamentos da impressão, e os idiomas raros em que ela existe. */
  printing: { finishes: string[]; languages: string[] };
  locations: StorageLocation[];
  onLocationCreated: (location: StorageLocation) => void;
  quantityError?: string;
}) {
  const t = useTranslations("Collection");
  const labels = useCardLabels();
  const finishes = FINISHES.filter((code) => printing.finishes.includes(code));
  const known: readonly string[] = LANGUAGES;
  const languages = [...known, ...printing.languages.filter((code) => !known.includes(code))];
  const step = (change: number) => {
    // Um item que já passa de 9999, pela soma de dois, não pode cair para zero aqui.
    const quantity = Number.parseInt(values.quantity, 10) || 0;
    onChange({ ...values, quantity: String(Math.max(0, quantity + change)) });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-2">
        <div className="flex-1">
          <TextField
            label={t("fields.quantity")}
            inputMode="numeric"
            autoComplete="off"
            value={values.quantity}
            error={quantityError}
            onChange={(event) => onChange({ ...values, quantity: event.target.value })}
          />
        </div>
        {([-1, 1] as const).map((change) => (
          <button
            key={change}
            type="button"
            aria-label={t(change < 0 ? "fields.less" : "fields.more")}
            onClick={() => step(change)}
            className={`${buttonClass} mt-[1.625rem] text-lg`}
          >
            {change < 0 ? "−" : "+"}
          </button>
        ))}
      </div>
      <SelectField
        label={t("fields.finish")}
        value={values.finish}
        options={finishes.map((code) => ({ value: code, label: labels.finish(code) }))}
        onValue={(finish) => onChange({ ...values, finish })}
      />
      <SelectField
        label={t("fields.condition")}
        value={values.condition}
        options={CONDITIONS.map((code) => ({ value: code, label: labels.condition(code) }))}
        onValue={(condition) => onChange({ ...values, condition })}
      />
      <SelectField
        label={t("fields.language")}
        value={values.language}
        options={languages.map((code) => ({ value: code, label: labels.language(code) }))}
        onValue={(language) => onChange({ ...values, language })}
      />
      <LocationField
        value={values.locationId}
        locations={locations}
        onValue={(locationId) => onChange({ ...values, locationId })}
        onCreated={onLocationCreated}
      />
    </div>
  );
}

const NEW = "novo";

function LocationField({
  value,
  locations,
  onValue,
  onCreated,
}: {
  value: string | null;
  locations: StorageLocation[];
  onValue: (id: string | null) => void;
  onCreated: (location: StorageLocation) => void;
}) {
  const t = useTranslations("Collection");
  const errorText = useErrorText();
  const [creating, setCreating] = useState(false);
  const [saving, run] = useAction();
  const [name, setName] = useState("");
  const [error, setError] = useState<string>();

  async function create() {
    setError(undefined);
    const result = await run(() => createLocation(name));
    if (!result) return;
    if (!result.ok) {
      setError(errorText(result.code === "INVALID_INPUT" ? "LOCATION_NAME" : result.code));
      return;
    }
    onCreated(result.data);
    onValue(result.data.id);
    close();
  }

  function close() {
    setCreating(false);
    setName("");
    setError(undefined);
  }

  return (
    <div className="space-y-3">
      <SelectField
        label={t("fields.location")}
        value={creating ? NEW : (value ?? "")}
        options={[
          { value: "", label: t("noLocation") },
          ...locations.map((location) => ({ value: location.id, label: location.name })),
          { value: NEW, label: t("fields.newLocation") },
        ]}
        onValue={(chosen) => {
          if (chosen === NEW) return setCreating(true);
          close();
          onValue(chosen || null);
        }}
      />
      {creating && (
        <div className="space-y-3 rounded-md border border-zinc-300 p-3 dark:border-zinc-700">
          <TextField
            label={t("fields.newLocationName")}
            value={name}
            error={error}
            autoFocus
            autoComplete="off"
            onChange={(event) => setName(event.target.value)}
            onKeyDown={(event) => {
              // Enter aqui cria o local; sem isto, enviaria a carta.
              if (event.key !== "Enter") return;
              event.preventDefault();
              void create();
            }}
          />
          <div className="flex flex-wrap gap-2">
            <RequiresConnection>
              <button type="button" onClick={create} disabled={saving} className={buttonClass}>
                {t("fields.createLocation")}
              </button>
            </RequiresConnection>
            <button type="button" onClick={close} className="min-h-11 px-2 underline">
              {t("fields.cancelLocation")}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
