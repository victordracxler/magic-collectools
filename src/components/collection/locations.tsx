"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";

import { RequiresConnection } from "@/components/offline/connection-status";
import { ReadingWidth } from "@/components/page-main";
import { Button, buttonClass } from "@/components/ui/button";
import { TextField } from "@/components/ui/field";
import { Message } from "@/components/ui/message";
import { PageTitle } from "@/components/ui/page-title";
import { Sheet } from "@/components/ui/sheet";
import { removeLocation, renameLocation, type StorageLocation } from "@/lib/collection-client";

import { StepPanel, useErrorText, useSave } from "./ui";

type ListedLocation = StorageLocation & { itemCount: number };

export function Locations({ locations }: { locations: ListedLocation[] }) {
  const t = useTranslations("Locations");
  const tCollection = useTranslations("Collection");
  const errorText = useErrorText();
  const [error, setError] = useState<string>();

  return (
    <ReadingWidth>
      <PageTitle>{t("title")}</PageTitle>
      <Message role="alert">{error}</Message>
      <StepPanel step={String(locations.length)}>
        <Sheet className="py-2">
          {locations.length === 0 && (
            <div className="space-y-4 py-2">
              <p>{t("empty")}</p>
              <Link href="/colecao/adicionar" className={buttonClass("primary")}>
                {tCollection("add")}
              </Link>
            </div>
          )}
          <ul className="divide-y divide-line">
            {locations.map((location) => (
              <LocationRow
                key={location.id}
                location={location}
                onStart={() => setError(undefined)}
                onFail={(code) => setError(errorText(code, "REMOVE_FAILED"))}
              />
            ))}
          </ul>
        </Sheet>
      </StepPanel>
    </ReadingWidth>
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
      setNameError(
        errorText(result.code === "INVALID_INPUT" ? "LOCATION_NAME" : result.code, "SAVE_FAILED"),
      );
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
    <Button onClick={() => goTo("view")} disabled={busy}>
      {t("cancel")}
    </Button>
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
                <Button type="submit" variant="primary" disabled={busy}>
                  {busy ? t("saving") : t("save")}
                </Button>
                {cancel}
              </div>
            </RequiresConnection>
          </form>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="font-semibold break-words">{location.name}</p>
              <p className="text-sm text-muted">{t("items", { count: location.itemCount })}</p>
            </div>
            {step === "view" && (
              <RequiresConnection>
                <div className="flex gap-2">
                  <Button onClick={() => goTo("rename")}>{t("rename")}</Button>
                  <Button onClick={() => goTo("remove")}>{t("remove")}</Button>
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
                <Button variant="danger" onClick={remove} disabled={busy}>
                  {busy ? t("removing") : t("confirmRemove")}
                </Button>
                {cancel}
              </div>
            </RequiresConnection>
          </>
        )}
      </StepPanel>
    </li>
  );
}
