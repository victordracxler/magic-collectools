import { expect, test } from "vitest";

import { THEME_COLORS } from "./theme-colors";
import { barColors, themeMark, THEMES } from "./theme";

const byDevice = [
  { media: "(prefers-color-scheme: light)", color: THEME_COLORS.light },
  { media: "(prefers-color-scheme: dark)", color: THEME_COLORS.dark },
];

test("sem escolha ou seguindo o sistema, não há marca, e vale o dispositivo", () => {
  for (const theme of [null, "system"] as const) {
    expect(themeMark(theme)).toBeUndefined();
    expect(barColors(theme)).toEqual(byDevice);
  }
});

test("cada tema tem a sua marca e a sua cor de barra", () => {
  expect(themeMark("obsidianChampagne")).toBe("obsidianChampagne");
  expect(barColors("obsidianChampagne")).toEqual([{ color: THEME_COLORS.dark }]);
  expect(themeMark("collectorGallery")).toBe("collectorGallery");
  expect(barColors("collectorGallery")).toEqual([{ color: THEME_COLORS.light }]);
});

test("são dois temas e a opção de seguir o sistema", () => {
  expect(THEMES).toEqual(["obsidianChampagne", "collectorGallery", "system"]);
  expect(THEMES.filter((theme) => themeMark(theme))).toHaveLength(2);
});
