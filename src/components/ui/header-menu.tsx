"use client";

import { useId, useRef, useState, type ReactNode } from "react";

/** Botão no canto do cabeçalho que abre um painel logo abaixo. Esc ou sair dele o fecha. */
export function HeaderMenu({
  label,
  className = "",
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) {
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);

  return (
    <div
      // O Safari não dá foco a botões. Com isto, o foco vem para cá, e sair daqui fecha o menu.
      tabIndex={-1}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !open) return;
        setOpen(false);
        button.current?.focus();
      }}
      className={`relative ml-auto outline-none ${className}`}
    >
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
        className="min-h-11 min-w-11 rounded-control px-2 font-semibold"
      >
        {label}
      </button>
      {open && (
        <div
          id={id}
          className="absolute top-full right-0 z-30 w-[min(22rem,calc(100vw-2rem))] space-y-4 rounded-sheet border border-line bg-sheet p-4 shadow-sheet"
        >
          {children}
        </div>
      )}
    </div>
  );
}
