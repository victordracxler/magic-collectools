"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  useEffect,
  useId,
  useRef,
  useState,
  useTransition,
  type ComponentProps,
  type ReactNode,
} from "react";

export const inputClass =
  "block min-h-11 w-full rounded-md border border-zinc-400 bg-transparent px-3 text-base aria-invalid:border-red-600 disabled:opacity-60 dark:border-zinc-600 dark:aria-invalid:border-red-400";
export const buttonClass =
  "inline-flex min-h-11 items-center justify-center rounded-md border border-zinc-400 px-4 font-medium disabled:opacity-60 dark:border-zinc-600";
export const primaryClass =
  "inline-flex min-h-11 items-center justify-center rounded-md bg-zinc-900 px-4 font-medium text-white disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900";
export const mutedClass = "text-sm text-zinc-600 dark:text-zinc-400";

/**
 * Fecha uma janela. Deve ser o primeiro elemento dela: fica no canto de cima, sem ocupar espaço, e
 * acompanha a rolagem. A área de toque é maior que o círculo.
 */
export function CloseButton({ label, ...button }: { label: string } & ComponentProps<"button">) {
  return (
    <div className="sticky top-0 z-10 -mt-2 -mr-2 mb-2 flex h-0 justify-end sm:-mt-4 sm:-mr-4 sm:mb-4">
      <button
        type="button"
        aria-label={label}
        {...button}
        className="group flex size-11 shrink-0 items-center justify-center rounded-full disabled:opacity-60"
      >
        <span className="flex size-8 items-center justify-center rounded-full bg-zinc-100 text-zinc-700 shadow-sm ring-1 ring-zinc-300 group-hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-200 dark:ring-zinc-600 dark:group-hover:bg-zinc-700">
          <svg viewBox="0 0 16 16" aria-hidden="true" className="size-4">
            <path
              d="M4 4l8 8M12 4l-8 8"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
            />
          </svg>
        </span>
      </button>
    </div>
  );
}

type LabelProps = { label: string; error?: string };

export function TextField({ label, error, ...input }: LabelProps & ComponentProps<"input">) {
  const id = useId();
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium">
        {label}
      </label>
      <input
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={error && `${id}-error`}
        className={inputClass}
        {...input}
      />
      {error && (
        <p id={`${id}-error`} className="text-sm text-red-700 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}

export type Option = { value: string; label: string };

type SelectProps = Omit<ComponentProps<"select">, "onChange"> & {
  label: string;
  options: Option[];
  onValue: (value: string) => void;
};

export function SelectField({ label, options, onValue, ...select }: SelectProps) {
  const id = useId();
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium">
        {label}
      </label>
      <select
        id={id}
        onChange={(event) => onValue(event.target.value)}
        className={`${inputClass} bg-white dark:bg-zinc-950`}
        {...select}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}

/** Fica sempre na página para o leitor de tela anunciar a mudança. */
export function Message({ role, children }: { role: "status" | "alert"; children?: ReactNode }) {
  return (
    <div role={role}>
      {children && (
        <div className="rounded-md border border-zinc-300 bg-zinc-50 p-3 text-sm dark:border-zinc-700 dark:bg-zinc-900">
          {children}
        </div>
      )}
    </div>
  );
}

/**
 * Imagem oficial da carta. Tenta os endereços em ordem e, se nenhum abrir, mostra o que vier em
 * `children`.
 */
export function CardImage({
  sources,
  alt,
  children,
  ...image
}: { sources: (string | null)[]; alt: string } & ComponentProps<"img">) {
  const ref = useRef<HTMLImageElement>(null);
  // Guarda os endereços, e não quantos falharam: a mesma falha pode ser vista duas vezes.
  const [failed, setFailed] = useState<string[]>([]);
  const src = sources.find((source) => source !== null && !failed.includes(source));

  useEffect(() => {
    // A falha pode acontecer antes de o React assumir a página, e aí `onError` não dispara.
    const element = ref.current;
    if (src && element?.complete && element.naturalWidth === 0 && element.currentSrc) {
      setFailed((known) => [...known, src]);
    }
  }, [src]);

  if (!src) {
    return (
      <span className="flex aspect-[488/680] w-full flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-zinc-400 p-3 text-center dark:border-zinc-600">
        {children}
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- o otimizador do Next exige rede
    <img
      ref={ref}
      src={src}
      alt={alt}
      onError={() => setFailed((known) => [...known, src])}
      className="aspect-[488/680] w-full rounded-xl bg-zinc-200 dark:bg-zinc-800"
      {...image}
    />
  );
}

/** Nomes dos atributos na tela. Um idioma fora do catálogo aparece com o código do Scryfall. */
export function useCardLabels() {
  const t = useTranslations("Collection");
  const label = (group: "finishes" | "conditions" | "languages", code: string) => {
    const key = `${group}.${code}` as Parameters<typeof t.has>[0];
    return t.has(key) ? t(key as "finishes.foil") : code.toUpperCase();
  };
  return {
    finish: (code: string) => label("finishes", code),
    condition: (code: string) => label("conditions", code),
    language: (code: string) => label("languages", code),
  };
}

/** Texto de um código de erro da API. */
export function useErrorText() {
  const t = useTranslations("Collection.errors");
  const generic = useTranslations("Errors");
  return (code: string) =>
    t.has(code as "INVALID_INPUT") ? t(code as "INVALID_INPUT") : generic("generic");
}

/**
 * Roda uma gravação por vez. Usa uma referência, e não só o estado, porque dois toques podem vir
 * antes de a tela se atualizar; o segundo é ignorado e devolve `undefined`.
 */
export function useAction() {
  const running = useRef(false);
  const [pending, setPending] = useState(false);

  async function run<T>(action: () => Promise<T>) {
    if (running.current) return undefined;
    running.current = true;
    setPending(true);
    try {
      return await action();
    } finally {
      running.current = false;
      setPending(false);
    }
  }
  return [pending, run] as const;
}

/**
 * Gravação seguida da atualização da página. `busy` só termina quando os dados novos estão na tela,
 * para ninguém editar em cima dos antigos; o que `update` muda aparece junto com eles.
 */
export function useSave() {
  const router = useRouter();
  const [pending, run] = useAction();
  const [refreshing, startTransition] = useTransition();

  function refresh(update?: () => void) {
    startTransition(() => {
      update?.();
      router.refresh();
    });
  }
  return { busy: pending || refreshing, run, refresh };
}

/** Recebe o foco quando o passo muda, porque o botão que levou até ele saiu da tela. */
export function StepPanel({ step, ...div }: { step: string } & ComponentProps<"div">) {
  const ref = useRef<HTMLDivElement>(null);
  const previous = useRef(step);

  useEffect(() => {
    if (previous.current === step) return;
    previous.current = step;
    // Um campo com `autoFocus` dentro do passo tem preferência.
    if (!ref.current?.contains(document.activeElement)) ref.current?.focus();
  }, [step]);

  return <div ref={ref} tabIndex={-1} {...div} className={`outline-none ${div.className ?? ""}`} />;
}
