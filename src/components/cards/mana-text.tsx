"use client";

import { useFormatter, useTranslations } from "next-intl";

import { splitMana, symbolParts } from "@/lib/mana";

/** Texto de uma carta, com os símbolos de mana desenhados por nós. */
export function ManaText({ text }: { text: string }) {
  return splitMana(text).map((part, index) =>
    typeof part === "string" ? part : <ManaSymbol key={index} symbol={part.symbol} />,
  );
}

/** Variável de cor de cada mana; o resto usa a do mana genérico. */
const COLORS: Record<string, string> = {
  W: "var(--mana-white)",
  U: "var(--mana-blue)",
  B: "var(--mana-black)",
  R: "var(--mana-red)",
  G: "var(--mana-green)",
};

export function ManaSymbol({ symbol }: { symbol: string }) {
  const t = useTranslations("Mana");
  const format = useFormatter();
  const parts = symbolParts(symbol);
  // Números e letras, como 2 e X, se leem como estão.
  const names = parts.map((part) => (t.has(part as "W") ? t(part as "W") : part));
  // O mana phyrexiano muda como se paga, não a cor.
  const colors = parts.filter((part) => part !== "P").map((part) => COLORS[part]);
  const [first = "var(--mana-generic)", second = first] = colors.map(
    (color) => color ?? "var(--mana-generic)",
  );

  return (
    <span
      role="img"
      aria-label={format.list(names, { type: "disjunction" })}
      style={{ background: `linear-gradient(135deg, ${first} 50%, ${second} 50%)` }}
      className="mx-[0.05em] inline-flex h-[1.25em] min-w-[1.25em] items-center justify-center rounded-full border border-muted/60 px-[0.2em] leading-none font-bold text-on-mana"
    >
      <span aria-hidden="true" className="text-[0.8em]">
        {parts.join("/")}
      </span>
    </span>
  );
}
