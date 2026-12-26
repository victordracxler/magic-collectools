"use client";

import { useTranslations } from "next-intl";
import { useId, useMemo, useState, type KeyboardEvent } from "react";

import { normalizeText } from "@/lib/search";

import { controlClass, FieldError, Labelled } from "./field";

export type Suggestion = {
  value: string;
  label: string;
  /** Outro jeito de dizer o mesmo, que também acha a opção. */
  hint?: string;
};

/** Na lista de uma vez; digitar mais mostra as outras. */
const SHOWN = 50;

/**
 * Campo para listas longas: mostra sugestões enquanto a pessoa digita e só aceita um valor da lista.
 * Um texto que não é de nenhum volta, ao sair do campo, ao que estava escolhido.
 */
export function SuggestField({
  label,
  options,
  valueLabel,
  error,
  onOpen,
  onValue,
}: {
  label: string;
  /** Ausente enquanto a lista não chega. */
  options: Suggestion[] | undefined;
  /** O nome do valor escolhido; vazio, nenhum. */
  valueLabel: string;
  error?: string;
  /** A pessoa chegou ao campo. */
  onOpen?: () => void;
  onValue: (value: string) => void;
}) {
  const t = useTranslations("Suggestions");
  const id = useId();
  /** O que está sendo digitado; ausente, o campo mostra o valor escolhido. */
  const [text, setText] = useState<string>();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const query = normalizeText(text ?? "");
  const found = useMemo(
    () => (open ? findSuggestions(options ?? [], query) : []),
    [open, options, query],
  );
  const shown = found.slice(0, SHOWN);
  const current = shown[active];
  const optionId = (index: number) => `${id}-option-${index}`;

  function close() {
    setOpen(false);
    setText(undefined);
    setActive(0);
  }

  function choose(option: Suggestion) {
    onValue(option.value);
    close();
  }

  function move(index: number) {
    setActive(index);
    document.getElementById(optionId(index))?.scrollIntoView({ block: "nearest" });
  }

  function press(event: KeyboardEvent) {
    if (event.key === "Escape" && open) {
      // Fecha só a lista, e não a janela em que o campo está.
      event.preventDefault();
      close();
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (open && current) choose(current);
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) return setOpen(true);
      if (shown.length === 0) return;
      const step = event.key === "ArrowDown" ? 1 : -1;
      move((active + step + shown.length) % shown.length);
    }
  }

  return (
    <Labelled id={id} label={label}>
      <div className="relative">
        <input
          id={id}
          role="combobox"
          type="text"
          autoComplete="off"
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={`${id}-list`}
          aria-activedescendant={open && current ? optionId(active) : undefined}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          value={text ?? valueLabel}
          onFocus={(event) => {
            onOpen?.();
            // Digitar já substitui o que estava escolhido.
            event.currentTarget.select();
          }}
          onClick={() => setOpen(true)}
          onChange={(event) => {
            const typed = event.target.value;
            setText(typed);
            setActive(0);
            setOpen(true);
            if (typed.trim() === "") onValue("");
          }}
          onKeyDown={press}
          onBlur={() => {
            const exact = query && options?.find((option) => keysOf(option).includes(query));
            if (exact) choose(exact);
            else close();
          }}
          className={controlClass}
        />
        <ul
          id={`${id}-list`}
          role="listbox"
          aria-label={label}
          hidden={!open}
          // Sem tirar o foco do campo, que fecharia a lista antes do toque.
          onPointerDown={(event) => event.preventDefault()}
          onMouseDown={(event) => event.preventDefault()}
          className="absolute inset-x-0 top-full z-20 mt-1 max-h-60 overflow-y-auto rounded-control border border-muted bg-sheet py-1 shadow-sheet"
        >
          {shown.map((option, index) => (
            <li
              key={option.value}
              id={optionId(index)}
              role="option"
              aria-selected={index === active}
              onClick={() => choose(option)}
              className="flex min-h-11 cursor-pointer items-center justify-between gap-3 px-3 py-1.5 hover:bg-pocket aria-selected:bg-pocket aria-selected:font-semibold aria-selected:inset-ring-2 aria-selected:inset-ring-accent"
            >
              <span className="min-w-0 break-words">{option.label}</span>{" "}
              {option.hint && (
                <span className="shrink-0 text-sm font-normal text-muted">{option.hint}</span>
              )}
            </li>
          ))}
          {open && shown.length === 0 && (
            <li role="presentation" className="px-3 py-2 text-sm text-muted">
              {t(options ? "none" : "loading")}
            </li>
          )}
        </ul>
        <p role="status" className="sr-only">
          {open && options && t("count", { count: found.length })}
        </p>
      </div>
      <FieldError id={id}>{error}</FieldError>
    </Labelled>
  );
}

const keysOf = ({ label, hint }: Suggestion) => [label, hint ?? ""].map(normalizeText);

/** Primeiro as que começam pelo texto; depois, as que o têm no meio. */
function findSuggestions(options: Suggestion[], query: string) {
  if (!query) return options;
  const starting: Suggestion[] = [];
  const others: Suggestion[] = [];
  for (const option of options) {
    const keys = keysOf(option);
    if (keys.some((key) => key.startsWith(query))) starting.push(option);
    else if (keys.some((key) => key.includes(query))) others.push(option);
  }
  return [...starting, ...others];
}
