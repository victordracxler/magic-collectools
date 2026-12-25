import { THEME_COLORS } from "./theme-colors";

/** As opções da conta (REQ-THE-01 e 02). `system` segue o dispositivo e também é uma escolha. */
export const THEMES = ["obsidianChampagne", "collectorGallery", "system"] as const;

export type Theme = (typeof THEMES)[number];

/** A cor da barra do navegador em cada tema fixo. */
export const FIXED_THEMES = {
  obsidianChampagne: THEME_COLORS.dark,
  collectorGallery: THEME_COLORS.light,
} as const satisfies Partial<Record<Theme, string>>;

export const asTheme = (value: unknown): Theme | null =>
  THEMES.find((theme) => theme === value) ?? null;

/** O valor de `data-theme`, que `globals.css` lê. Sem ele, vale o dispositivo. */
export const themeMark = (theme: Theme | null) =>
  theme === null || theme === "system" ? undefined : theme;

/** As cores da barra do navegador, como o Next as espera em `themeColor`. */
export function barColors(theme: Theme | null): { media?: string; color: string }[] {
  const mark = themeMark(theme);
  if (mark) return [{ color: FIXED_THEMES[mark] }];
  return [
    { media: "(prefers-color-scheme: light)", color: THEME_COLORS.light },
    { media: "(prefers-color-scheme: dark)", color: THEME_COLORS.dark },
  ];
}
