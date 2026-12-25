import { readFileSync } from "node:fs";

import { describe, expect, test } from "vitest";

import { THEME_COLORS } from "./theme-colors";

const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");

/** Os tokens declarados no bloco que começa em cada seletor dado, na ordem do arquivo. */
function tokensOf(selector: string) {
  const blocks = css.split(selector).slice(1);
  return blocks.map((rest) => {
    const block = rest.slice(rest.indexOf("{") + 1, rest.indexOf("}"));
    return Object.fromEntries(
      [...block.matchAll(/--([\w-]+):\s*([^;]+);/g)].map(([, name, value]) => [name, value]),
    );
  });
}

const [light] = tokensOf(":root,");
const [byDevice] = tokensOf('html:not(:has([data-theme="collectorGallery"]))');
const [byChoice] = tokensOf('html:has([data-theme="obsidianChampagne"]),');
const appearances = { light: light!, dark: byDevice! };

test("a aparência escura é a mesma pelo dispositivo e pela escolha (REQ-IFC-05)", () => {
  expect(Object.keys(byChoice!).length).toBeGreaterThan(10);
  expect(byChoice).toEqual(byDevice);
});

/** Contraste entre duas cores, como a WCAG 2 define. */
function contrast(one: string, other: string) {
  const [lighter, darker] = [one, other]
    .map((color) => {
      const [red, green, blue] = [1, 3, 5].map((at) => {
        const channel = Number.parseInt(color.slice(at, at + 2), 16) / 255;
        return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * red! + 0.7152 * green! + 0.0722 * blue!;
    })
    .sort((a, b) => b - a);
  return (lighter! + 0.05) / (darker! + 0.05);
}

test("a conta de contraste bate com os extremos conhecidos", () => {
  expect(contrast("#000000", "#ffffff")).toBeCloseTo(21);
  expect(contrast("#777777", "#ffffff")).toBeCloseTo(4.48, 2);
});

describe.each(["light", "dark"] as const)("aparência %s (REQ-IFC-04)", (appearance) => {
  const tokens = appearances[appearance];
  const color = (name: string) => tokens[name] ?? `sem o token ${name}`;

  test.each(
    ["ink", "muted", "accent", "danger"].flatMap((text) =>
      ["background", "sheet", "pocket"].map((surface) => [text, surface] as const),
    ),
  )("%s se lê sobre %s", (text, surface) => {
    expect(contrast(color(text), color(surface))).toBeGreaterThanOrEqual(4.5);
  });

  test.each(["accent", "danger", "warning"])("o texto sobre %s se lê", (surface) => {
    expect(contrast(color(`on-${surface}`), color(surface))).toBeGreaterThanOrEqual(4.5);
  });

  test("a barra do navegador usa a cor do fundo", () => {
    expect(THEME_COLORS[appearance]).toBe(tokens.background);
  });
});

test.each(["white", "blue", "black", "red", "green", "generic"])(
  "a letra do símbolo de mana se lê sobre %s, nas duas aparências",
  (color) => {
    const { [`mana-${color}`]: seal, "on-mana": letter } = appearances.light;
    expect(contrast(letter!, seal!)).toBeGreaterThanOrEqual(4.5);
    // A aparência escura não troca os selos.
    expect(appearances.dark).not.toHaveProperty(`mana-${color}`);
  },
);
