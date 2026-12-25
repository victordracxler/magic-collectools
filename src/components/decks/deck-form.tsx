"use client";

import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";

import { useAction, useErrorText } from "@/components/collection/ui";
import { RequiresConnection } from "@/components/offline/connection-status";
import { Button } from "@/components/ui/button";
import { SelectField, TextField } from "@/components/ui/field";
import { Message } from "@/components/ui/message";
import { createDeck, updateDeck, type SavedDeck } from "@/lib/deck-client";
import {
  DECK_NAME_MAX,
  FORMAT_NAME_MAX,
  FORMATS,
  isCommander,
  isListed,
  toFormat,
} from "@/lib/decks";

const OTHER = "outro";

const fits = (text: string, max: number) => text.trim().length > 0 && text.trim().length <= max;

/** Nome e formato, iguais ao criar e ao editar. */
export function DeckForm({
  deck,
  submit,
  autoFocus = false,
  onSaved,
  onGone,
  onCancel,
}: {
  /** O deck em edição; sem ele, cria um. */
  deck?: SavedDeck;
  /** Texto do botão. */
  submit: string;
  /** Recebe o foco quando a janela em volta abre. */
  autoFocus?: boolean;
  /** A página que vem depois pode demorar; até lá, o formulário continua bloqueado. */
  onSaved: (deck: SavedDeck) => void;
  /** O deck em edição foi excluído em outro lugar. */
  onGone?: (message: string) => void;
  onCancel: () => void;
}) {
  const t = useTranslations("Decks");
  const errorText = useErrorText();
  const [name, setName] = useState(deck?.name ?? "");
  // Nada vem escolhido: o formato é da pessoa, não uma suposição do app (REQ-DEC-01).
  const [choice, setChoice] = useState(deck ? (isListed(deck.format) ? deck.format : OTHER) : "");
  const [custom, setCustom] = useState(deck && !isListed(deck.format) ? deck.format : "");
  const [errors, setErrors] = useState<{ name?: string; format?: string; other?: string }>({});
  const [pending, run] = useAction();
  const [saved, setSaved] = useState(false);
  const busy = pending || saved;

  const format = choice === OTHER ? toFormat(custom.trim()) : choice;
  const leaving = deck && isCommander(deck.format) && format !== "" && !isCommander(format);

  async function save(event: FormEvent) {
    event.preventDefault();
    const invalid = {
      name: fits(name, DECK_NAME_MAX) ? undefined : errorText("DECK_NAME", "SAVE_FAILED"),
      format:
        choice === ""
          ? errorText("DECK_FORMAT", "SAVE_FAILED")
          : fits(format, FORMAT_NAME_MAX)
            ? undefined
            : errorText("FORMAT_NAME", "SAVE_FAILED"),
    };
    setErrors(invalid);
    if (invalid.name || invalid.format) return;

    const input = { name, format };
    const result = await run(() => (deck ? updateDeck(deck.id, input) : createDeck(input)));
    if (!result) return;
    if (result.ok) {
      setSaved(true);
      return onSaved(result.data);
    }
    const message = errorText(result.code, "SAVE_FAILED");
    if (result.code === "DECK_NOT_FOUND" && onGone) return onGone(message);
    setErrors(result.code === "DECK_EXISTS" ? { name: message } : { other: message });
  }

  return (
    <form onSubmit={save} noValidate className="space-y-4">
      <TextField
        label={t("form.name")}
        value={name}
        error={errors.name}
        data-autofocus={autoFocus || undefined}
        autoComplete="off"
        onChange={(event) => setName(event.target.value)}
      />
      <SelectField
        label={t("form.format")}
        value={choice}
        error={choice === OTHER ? undefined : errors.format}
        options={[
          ...(choice === "" ? [{ value: "", label: t("form.choose") }] : []),
          ...FORMATS.map((one) => ({ value: one, label: t(`formats.${one}`) })),
          { value: OTHER, label: t("form.other") },
        ]}
        onValue={setChoice}
      />
      {choice === OTHER && (
        <TextField
          label={t("form.custom")}
          hint={t("form.customHint")}
          value={custom}
          error={errors.format}
          autoComplete="off"
          onChange={(event) => setCustom(event.target.value)}
        />
      )}
      <Message role="status">{leaving && t("form.leaveCommander")}</Message>
      <Message role="alert">{errors.other}</Message>
      <RequiresConnection>
        <div className="flex gap-2">
          <Button type="submit" variant="primary" disabled={busy} className="flex-1">
            {busy ? t("saving") : submit}
          </Button>
          <Button onClick={onCancel} disabled={busy} className="flex-1">
            {t("cancel")}
          </Button>
        </div>
      </RequiresConnection>
    </form>
  );
}
