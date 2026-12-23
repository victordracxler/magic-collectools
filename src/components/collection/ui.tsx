"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, useTransition, type ComponentProps } from "react";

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

/** Texto de um código de erro da API; se ela não explicar, `failed` diz o que não deu certo. */
export function useErrorText() {
  const t = useTranslations("Collection.errors");
  return (code: string, failed: "SAVE_FAILED" | "REMOVE_FAILED" | "SEARCH_FAILED") =>
    t.has(code as "INVALID_INPUT") ? t(code as "INVALID_INPUT") : t(failed);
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
