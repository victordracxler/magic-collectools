import { expect, test } from "vitest";

import { FORMATS, isCommander, toFormat } from "./decks";

test.each(["commander", "COMMANDER", " Commander ", "EDH", "edh"])(
  '"%s" é o formato Commander, escrito à mão ou não',
  (text) => {
    expect(toFormat(text)).toBe("commander");
    expect(isCommander(toFormat(text))).toBe(true);
  },
);

test("todo formato da lista é reconhecido pelo nome, sem ligar para acentos", () => {
  for (const format of FORMATS) expect(toFormat(format.toUpperCase())).toBe(format);
  expect(toFormat("Módern")).toBe("modern");
});

test("um formato fora da lista fica como foi escrito", () => {
  expect(toFormat("Premodern")).toBe("Premodern");
  expect(toFormat("Pauper Commander")).toBe("Pauper Commander");
  expect(isCommander("Pauper Commander")).toBe(false);
});
