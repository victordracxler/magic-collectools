import { expect, test } from "vitest";

import { AREAS, comparisonPath, isCurrentArea } from "./navigation";

test("só tem as áreas que já têm tela, na ordem da spec (REQ-IFC-01)", () => {
  expect(AREAS.map(({ href }) => href)).toEqual([
    "/colecao",
    "/decks",
    "/buscar",
    "/comparar",
    "/locais",
  ]);
});

test.each([
  ["/colecao", "/colecao", true],
  ["/colecao", "/colecao/adicionar", true],
  ["/decks", "/decks/um-id", true],
  ["/colecao", "/locais", false],
  // Um endereço que só começa igual é outra área.
  ["/colecao", "/colecao-antiga", false],
  ["/locais", "/colecao/adicionar", false],
])("em %s, com o endereço %s, a área atual é %s", (href, pathname, current) => {
  expect(isCurrentArea(href, pathname)).toBe(current);
});

test("o endereço da comparação traz as cartas na ordem das colunas (REQ-CMP-02)", () => {
  expect(comparisonPath(["b", "a"])).toBe("/comparar?cartas=b,a");
  expect(comparisonPath([])).toBe("/comparar");
});
