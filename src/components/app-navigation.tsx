"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { AREAS, isCurrentArea } from "@/lib/navigation";

import type { AccountUser } from "./account/account-menu";
import { SignOutButton } from "./account/sign-out-button";
import { ThemePicker } from "./account/theme-picker";
import { DeckBox } from "./decks/deck-box";
import { CloseButton } from "./ui/dialog";
import { Message } from "./ui/message";

// O CSS escolhe entre o topo do PC e a barra do celular; o corte é o `lg`, de 1.024 px.

export function DesktopNavigation() {
  const t = useTranslations("Header");
  const pathname = usePathname();

  return (
    <nav aria-label={t("nav")} className="hidden h-full gap-6 lg:flex">
      {AREAS.map(({ href, label }) => {
        const current = isCurrentArea(href, pathname);
        return (
          <Link
            key={href}
            href={href}
            aria-current={current ? "page" : undefined}
            className="flex min-w-11 items-center justify-center text-muted hover:text-ink aria-[current]:font-bold aria-[current]:text-ink"
          >
            <span
              className={`flex h-11 items-center border-y-3 border-transparent ${current ? "border-b-accent" : ""}`}
            >
              {t(label)}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}

type BarHref = Extract<(typeof AREAS)[number], { mobile: "bar" }>["href"];

/** Lado em relação ao scan e ícone de cada área da barra. */
const BAR: Record<BarHref, { side: "left" | "right"; icon: ReactNode }> = {
  "/colecao": {
    side: "left",
    icon: (
      <Icon>
        <rect x="4" y="3" width="11" height="16" rx="2" />
        <path d="M18 6.5l2.5.8L17 20.5l-3-.8" />
      </Icon>
    ),
  },
  "/decks": {
    side: "left",
    icon: (
      <Icon>
        <DeckBox />
      </Icon>
    ),
  },
  "/buscar": {
    side: "right",
    icon: (
      <Icon>
        <circle cx="10.5" cy="10.5" r="6.5" />
        <path d="M15.5 15.5L20.5 20.5" />
      </Icon>
    ),
  },
};
const MORE = AREAS.filter(({ mobile }) => mobile === "more");

const itemClass = "flex h-full min-w-11 flex-1 flex-col items-center justify-center gap-1";
const itemColor = (current: boolean) => (current ? "font-bold text-accent" : "text-muted");
/** O menor texto do app; só aqui (decisão 5 do design). */
const itemLabelClass = "text-[13px] leading-4";

export function MobileNavigation({ user }: { user: AccountUser }) {
  const t = useTranslations("Header");
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  // Conta os toques, para um segundo toque recomeçar o tempo do aviso.
  const [scanTaps, setScanTaps] = useState(0);

  useEffect(() => {
    if (scanTaps === 0) return;
    const timer = setTimeout(() => setScanTaps(0), 6000);
    return () => clearTimeout(timer);
  }, [scanTaps]);

  const side = (wanted: "left" | "right") =>
    AREAS.flatMap((area) => {
      if (area.mobile !== "bar" || BAR[area.href].side !== wanted) return [];
      const current = isCurrentArea(area.href, pathname);
      return [
        <Link
          key={area.href}
          href={area.href}
          aria-current={current ? "page" : undefined}
          className={`${itemClass} ${itemColor(current)}`}
        >
          {BAR[area.href].icon}
          <span className={itemLabelClass}>{t(area.label)}</span>
        </Link>,
      ];
    });

  return (
    <>
      <div className="fixed inset-x-4 bottom-(--bar-clear) z-30 mx-auto max-w-sm rounded-control shadow-sheet lg:hidden">
        <Message role="status">{scanTaps > 0 && t("scanUnavailable")}</Message>
      </div>
      <nav
        aria-label={t("nav")}
        data-mobile-bar
        className="fixed inset-x-0 bottom-0 z-30 grid h-(--bar-space) grid-cols-[minmax(0,1fr)_5rem_minmax(0,1fr)] border-t border-line bg-sheet pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        <div className="flex">{side("left")}</div>
        <button
          type="button"
          onClick={() => setScanTaps((taps) => taps + 1)}
          className="-mt-5 flex flex-col items-center gap-1.5 self-start justify-self-center rounded-control"
        >
          <span className="flex size-15 items-center justify-center rounded-[14px] bg-accent text-on-accent ring-5 ring-sheet">
            <Icon size="size-8">
              <path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M4 12h16" />
            </Icon>
          </span>
          <span className={`${itemLabelClass} font-bold`}>{t("scan")}</span>
        </button>
        <div className="flex">
          {side("right")}
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={() => setMoreOpen(true)}
            className={`${itemClass} ${itemColor(MORE.some(({ href }) => isCurrentArea(href, pathname)))}`}
          >
            <Icon>
              <path d="M4 7h16M4 12h16M4 17h16" />
            </Icon>
            <span className={itemLabelClass}>{t("more")}</span>
          </button>
        </div>
      </nav>
      {/* Fora da barra: se a tela alargar com o painel aberto, ele continua à vista para ser fechado. */}
      {moreOpen && <MorePanel user={user} onClose={() => setMoreOpen(false)} />}
    </>
  );
}

/** Sobe do rodapé com as áreas que não estão na barra e a conta. */
function MorePanel({ user, onClose }: { user: AccountUser; onClose: () => void }) {
  const t = useTranslations("Header");
  const pathname = usePathname();
  const dialog = useRef<HTMLDialogElement>(null);
  const close = () => dialog.current?.close();

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-label={t("more")}
      onClose={onClose}
      // O conteúdo cobre a janela inteira: um clique nela mesma veio do fundo.
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
      className="mt-auto mb-0 w-full max-w-none rounded-t-sheet bg-sheet text-ink shadow-sheet transition-[translate] duration-150 backdrop:bg-black/60 starting:translate-y-full"
    >
      <div className="space-y-4 p-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:p-6">
        <CloseButton label={t("closeMore")} onClick={close} />
        <ul className="pr-12">
          {MORE.map(({ href, label }) => {
            const current = isCurrentArea(href, pathname);
            return (
              <li key={href}>
                <Link
                  href={href}
                  onClick={close}
                  aria-current={current ? "page" : undefined}
                  className={`flex min-h-12 items-center ${current ? "font-bold text-accent" : "font-semibold"}`}
                >
                  {t(label)}
                </Link>
              </li>
            );
          })}
        </ul>
        <section aria-label={t("account")} className="space-y-3 border-t border-line pt-4">
          <p className="text-muted">
            {t("account")}
            <span className="block font-semibold break-words text-ink">{user.username}</span>
          </p>
          <ThemePicker userId={user.id} />
          <SignOutButton />
        </section>
      </div>
    </dialog>
  );
}

function Icon({ size = "size-6", children }: { size?: string; children: ReactNode }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={size}
    >
      {children}
    </svg>
  );
}
