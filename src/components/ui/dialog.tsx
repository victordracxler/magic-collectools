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

const widths = {
  medium: "w-[min(36rem,calc(100vw-2rem))]",
  wide: "w-[min(44rem,calc(100vw-2rem))]",
};

/** Janela sobre a página, aberta enquanto estiver na tela. O navegador devolve o foco ao fechar. */
export function Dialog({
  label,
  closeLabel,
  width = "wide",
  busy = false,
  onClose,
  children,
}: {
  label: string;
  closeLabel: string;
  width?: keyof typeof widths;
  /** Há uma gravação em curso, e a janela espera por ela. */
  busy?: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-label={label}
      onCancel={(event) => {
        if (busy) event.preventDefault();
      }}
      onClose={onClose}
      className={`m-auto rounded-sheet bg-sheet p-4 text-ink shadow-sheet backdrop:bg-black/60 sm:p-6 ${widths[width]}`}
    >
      <CloseButton label={closeLabel} onClick={() => dialog.current?.close()} disabled={busy} />
      {children}
    </dialog>
  );
}
