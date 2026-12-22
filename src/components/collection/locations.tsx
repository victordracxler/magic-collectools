"use client";

import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";

import { RequiresConnection } from "@/components/offline/connection-status";
import { removeLocation, renameLocation, type StorageLocation } from "@/lib/collection-client";

import {
  buttonClass,
  Message,
  mutedClass,
  primaryClass,
  StepPanel,
  TextField,
  useErrorText,
  useSave,
} from "./ui";

type ListedLocation = StorageLocation & { itemCount: number };

export function Locations({ locations }: { locations: ListedLocation[] }) {
  const t = useTranslations("Locations");
  const errorText = useErrorText();
  const [error, setError] = useState<string>();

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-semibold tracking-tight">{t("title")}</h1>
      <Message role="alert">{error}</Message>
      {locations.length === 0 && <p>{t("empty")}</p>}
      <StepPanel step={String(locations.length)}>
        <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
          {locations.map((location) => (
            <LocationRow
              key={location.id}
              location={location}
              onStart={() => setError(undefined)}
              onFail={(code) => setError(errorText(code))}
            />
          ))}
        </ul>
      </StepPanel>
    </div>
  );
}

function LocationRow({
  location,
  onStart,
  onFail,
}: {
  location: ListedLocation;
  onStart: () => void;
  onFail: (code: string) => void;
}) {
  const t = useTranslations("Locations");
  const errorText = useErrorText();
  const { busy, run, refresh } = useSave();
  const [step, setStep] = useState<"view" | "rename" | "remove">("view");
  const [name, setName] = useState(location.name);
  const [nameError, setNameError] = useState<string>();

  function goTo(next: typeof step) {
    onStart();
    setName(location.name);
    setNameError(undefined);
    setStep(next);
  }

  async function rename(event: FormEvent) {
    event.preventDefault();
    setNameError(undefined);
    const result = await run(() => renameLocation(location.id, name));
    if (!result) return;
    if (result.ok) {
      refresh(() => setStep("view"));
    } else if (result.code === "LOCATION_NOT_FOUND") {
      refresh(() => onFail(result.code));
    } else {
      setNameError(errorText(result.code === "INVALID_INPUT" ? "LOCATION_NAME" : result.code));
    }
  }

  async function remove() {
    const result = await run(() => removeLocation(location.id));
    if (!result) return;
    if (result.ok) refresh();
    else if (result.code === "LOCATION_NOT_FOUND") refresh(() => onFail(result.code));
    else onFail(result.code);
  }

  const cancel = (
    <button type="button" onClick={() => goTo("view")} disabled={busy} className={buttonClass}>
      {t("cancel")}
    </button>
  );
  return (
    <li>
      <StepPanel step={step} className="space-y-3 py-3">
        {step === "rename" ? (
          <form onSubmit={rename} noValidate className="space-y-3">
            <TextField
              label={t("name")}
              value={name}
              error={nameError}
              autoFocus
              autoComplete="off"
              onChange={(event) => setName(event.target.value)}
            />
            <RequiresConnection>
              <div className="flex gap-2">
                <button type="submit" disabled={busy} className={primaryClass}>
                  {t("save")}
                </button>
                {cancel}
              </div>
            </RequiresConnection>
          </form>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="font-medium break-words">{location.name}</p>
              <p className={mutedClass}>{t("items", { count: location.itemCount })}</p>
            </div>
            {step === "view" && (
              <RequiresConnection>
                <div className="flex gap-2">
                  <button type="button" onClick={() => goTo("rename")} className={buttonClass}>
                    {t("rename")}
                  </button>
                  <button type="button" onClick={() => goTo("remove")} className={buttonClass}>
                    {t("remove")}
                  </button>
                </div>
              </RequiresConnection>
            )}
          </div>
        )}
        {step === "remove" && (
          <>
            <p role="alert">{t("removeText", { count: location.itemCount })}</p>
            <RequiresConnection>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={remove}
                  disabled={busy}
                  className="min-h-11 rounded-md bg-red-700 px-4 font-medium text-white disabled:opacity-60"
                >
                  {t("confirmRemove")}
                </button>
                {cancel}
              </div>
            </RequiresConnection>
          </>
        )}
      </StepPanel>
    </li>
  );
}
