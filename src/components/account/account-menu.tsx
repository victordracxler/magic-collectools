"use client";

import { useTranslations } from "next-intl";
import { useRef, useState } from "react";

import { SignOutButton } from "./sign-out-button";

/** "Conta", no topo do PC. No celular, o mesmo conteúdo fica em "Mais". */
export function AccountMenu({ username }: { username: string }) {
  const t = useTranslations("Header");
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
      className="relative ml-auto hidden outline-none lg:block"
    >
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls="menu-da-conta"
        onClick={() => setOpen(!open)}
        className="min-h-11 rounded-control px-2 font-semibold"
      >
        {t("account")}
      </button>
      {open && (
        <div
          id="menu-da-conta"
          className="absolute top-full right-0 z-30 w-64 space-y-3 rounded-sheet border border-line bg-sheet p-4 shadow-sheet"
        >
          <p className="font-semibold break-words">{username}</p>
          <SignOutButton />
        </div>
      )}
    </div>
  );
}
