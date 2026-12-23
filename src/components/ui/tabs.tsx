"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";

import type { Option } from "./field";

/** Aba presa ao alto de uma folha ou de um bolso, com a cor do que está embaixo dela. */
export const tabClass =
  "relative min-h-11 shrink-0 truncate rounded-t-control border-t-3 px-4 focus-visible:-outline-offset-3";
export const currentTabClass = "border-accent bg-sheet font-semibold text-ink";

const next: Record<string, (index: number, count: number) => number> = {
  ArrowRight: (index, count) => (index + 1) % count,
  ArrowLeft: (index, count) => (index - 1 + count) % count,
  Home: () => 0,
  End: (_index, count) => count - 1,
};

/**
 * Faixa de abas. A primeira fica parada, e as outras rolam para o lado quando não cabem. As setas
 * andam pelas abas; só Enter, espaço ou um toque escolhe, porque trocar de aba refaz a folha.
 */
export function Tabs({
  label,
  options: [first, ...others],
  value,
  panelId,
  onValue,
}: {
  label: string;
  options: [Option, ...Option[]];
  value: string;
  /** Elemento que mostra o conteúdo da aba; o `id` de cada aba parte dele. */
  panelId: string;
  onValue: (value: string) => void;
}) {
  const list = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const [hidden, setHidden] = useState({ before: false, after: false });
  const count = others.length;
  const overflowing = hidden.before || hidden.after;

  useEffect(() => {
    const element = strip.current!;
    const measure = () => {
      const left = element.scrollWidth - element.clientWidth - element.scrollLeft;
      setHidden({ before: element.scrollLeft > 1, after: left > 1 });
    };
    const resized = new ResizeObserver(measure);
    resized.observe(element);
    element.addEventListener("scroll", measure, { passive: true });
    measure();
    return () => {
      resized.disconnect();
      element.removeEventListener("scroll", measure);
    };
  }, [count]);

  // Rola só a faixa: `scrollIntoView` levaria a página junto.
  useEffect(() => {
    const element = strip.current!;
    const tab = element.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!tab) return;
    const start = tab.offsetLeft;
    const end = start + tab.offsetWidth;
    if (start < element.scrollLeft) element.scrollLeft = start;
    else if (end > element.scrollLeft + element.clientWidth) {
      element.scrollLeft = end - element.clientWidth;
    }
    // Os botões de rolar, quando aparecem, estreitam a faixa.
  }, [value, count, overflowing]);

  function move(event: KeyboardEvent) {
    const target = next[event.key];
    if (!target) return;
    event.preventDefault();
    const tabs = [...list.current!.querySelectorAll<HTMLElement>('[role="tab"]')];
    tabs[target(tabs.indexOf(document.activeElement as HTMLElement), tabs.length)]?.focus();
  }

  const tab = (option: Option) => {
    const selected = option.value === value;
    return (
      <button
        key={option.value}
        type="button"
        role="tab"
        id={tabId(panelId, option.value)}
        aria-selected={selected}
        aria-controls={panelId}
        tabIndex={selected ? 0 : -1}
        title={option.label}
        data-label={option.label}
        onClick={() => onValue(option.value)}
        // O texto em negrito, invisível, guarda a largura: escolher uma aba não empurra as outras.
        className={`${tabClass} max-w-64 after:invisible after:block after:h-0 after:overflow-hidden after:font-semibold after:content-[attr(data-label)] ${
          selected ? currentTabClass : "border-transparent bg-pocket text-muted hover:text-ink"
        }`}
      >
        {option.label}
      </button>
    );
  };
  const arrow = (side: "previous" | "next", shown: boolean) => (
    // Só para o mouse: quem usa teclado tem as setas, e no toque a faixa rola com o dedo.
    <button
      type="button"
      aria-hidden="true"
      tabIndex={-1}
      data-scroll-tabs={side}
      onClick={() => {
        const element = strip.current!;
        const distance = element.clientWidth * 0.8 * (side === "next" ? 1 : -1);
        element.scrollBy({ left: distance });
      }}
      className={`hidden size-11 shrink-0 items-center justify-center text-muted hover:text-ink ${
        overflowing ? "pointer-fine:flex" : ""
      } ${shown ? "" : "invisible"}`}
    >
      <svg viewBox="0 0 16 16" className="size-4">
        <path
          d={side === "next" ? "M6 3l5 5-5 5" : "M10 3L5 8l5 5"}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );

  return (
    <div ref={list} role="tablist" aria-label={label} onKeyDown={move} className="flex gap-1 px-4">
      {tab(first)}
      {arrow("previous", hidden.before)}
      <div
        ref={strip}
        role="presentation"
        className="relative flex min-w-0 gap-1 overflow-x-auto overscroll-x-contain [scrollbar-width:none]"
      >
        {others.map(tab)}
      </div>
      {arrow("next", hidden.after)}
    </div>
  );
}

export const tabId = (panelId: string, value: string) => `${panelId}-${value || "tudo"}`;
