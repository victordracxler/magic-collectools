"use client";

import { useEffect, useRef, type ComponentProps, type ReactNode } from "react";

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
        className="flex size-11 shrink-0 items-center justify-center rounded-full disabled:opacity-60"
      >
        <span className="flex size-8 items-center justify-center rounded-full border border-muted bg-pocket">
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

/** Volta de uma tela cheia: fica no canto de cima, por cima da arte, e acompanha a rolagem. */
function BackButton({ label, ...button }: { label: string } & ComponentProps<"button">) {
  return (
    <div className="sticky top-0 z-10 flex h-0">
      <button
        type="button"
        aria-label={label}
        {...button}
        className="mt-[max(0.75rem,env(safe-area-inset-top))] ml-3 flex size-11 shrink-0 items-center justify-center rounded-control bg-sheet shadow-sheet disabled:opacity-60"
      >
        <svg viewBox="0 0 16 16" aria-hidden="true" className="size-5">
          <path
            d="M10 3L5 8l5 5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
    </div>
  );
}

const variants = {
  /** No meio da tela, para uma pergunta. */
  center: "m-auto w-[min(28rem,calc(100vw-2rem))] rounded-sheet",
  /** Sobe do rodapé e deixa à vista o que está por trás. */
  bottom:
    "mt-auto mb-0 max-h-[85dvh] w-full max-w-none rounded-t-sheet transition-[translate] duration-150 starting:translate-y-full sm:mx-auto sm:max-w-[36rem]",
  /** Ocupa a tela do celular; em telas maiores, uma folha no meio. */
  full: "m-0 h-dvh max-h-none w-full max-w-none sm:m-auto sm:h-auto sm:max-h-[calc(100dvh-4rem)] sm:w-[36rem] sm:rounded-sheet",
};

/**
 * Janela sobre a página, aberta enquanto estiver na tela. O navegador devolve o foco ao fechar. Ao
 * abrir, o foco vai para o elemento com `data-autofocus` ou, sem ele, para o primeiro controle: o
 * `autoFocus` do React age antes de a janela abrir, e ela o desfaz.
 */
export function Dialog({
  label,
  closeLabel,
  variant,
  busy = false,
  onLeave,
  onClose,
  children,
}: {
  label: string;
  closeLabel: string;
  variant: keyof typeof variants;
  /** Há uma gravação em curso, e a janela espera por ela. */
  busy?: boolean;
  /** Recebe o pedido de fechar e decide se e quando chamar `close`. */
  onLeave?: (close: () => void) => void;
  onClose: () => void;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const close = () => dialog.current?.close();
  const leave = () => (onLeave ? onLeave(close) : close());

  useEffect(() => {
    dialog.current?.showModal();
    dialog.current?.querySelector<HTMLElement>("[data-autofocus]")?.focus();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-label={label}
      // No React, estes eventos sobem de uma janela aberta dentro desta.
      onCancel={(event) => {
        if (event.target !== event.currentTarget) return;
        if (!busy && !onLeave) return;
        event.preventDefault();
        if (!busy) leave();
      }}
      onClose={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      // O conteúdo cobre a janela inteira: um clique nela mesma veio do fundo.
      onClick={(event) => {
        if (variant === "bottom" && event.target === event.currentTarget) leave();
      }}
      className={`bg-sheet text-ink shadow-sheet backdrop:bg-black/60 ${variants[variant]}`}
    >
      {variant === "full" ? (
        <>
          <BackButton label={closeLabel} onClick={leave} disabled={busy} />
          {children}
        </>
      ) : (
        <div
          className={`p-4 sm:p-6 ${variant === "bottom" ? "pb-[calc(1.5rem+env(safe-area-inset-bottom))]" : ""}`}
        >
          <CloseButton label={closeLabel} onClick={leave} disabled={busy} />
          {children}
        </div>
      )}
    </dialog>
  );
}
