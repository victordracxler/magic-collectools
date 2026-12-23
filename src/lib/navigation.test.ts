import { expect, test } from "vitest";

import { AREAS, isCurrentArea } from "./navigation";

test("só tem as áreas que já têm tela, na ordem da spec (REQ-IFC-01)", () => {
  expect(AREAS.map(({ href }) => href)).toEqual(["/colecao", "/locais"]);
});

test.each([
  ["/colecao", "/colecao", true],
  ["/colecao", "/colecao/adicionar", true],
  ["/colecao", "/locais", false],
  // Um endereço que só começa igual é outra área.
  ["/colecao", "/colecao-antiga", false],
  ["/locais", "/colecao/adicionar", false],
])("em %s, com o endereço %s, a área atual é %s", (href, pathname, current) => {
  expect(isCurrentArea(href, pathname)).toBe(current);
});
