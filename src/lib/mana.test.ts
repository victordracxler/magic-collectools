import { describe, expect, test } from "vitest";

import messages from "@/messages/pt-BR.json";

import { splitMana, symbolParts } from "./mana";

describe("separar os símbolos do texto", () => {
  test.each([
    ["{2}{G}", [{ symbol: "2" }, { symbol: "G" }]],
    ["{T}: Adicione {G}.", [{ symbol: "T" }, ": Adicione ", { symbol: "G" }, "."]],
    ["{G/U}", [{ symbol: "G/U" }]],
    ["Chave { sem par", ["Chave { sem par"]],
    ["Sobra } aqui {G}", ["Sobra } aqui ", { symbol: "G" }]],
    ["{", ["{"]],
    ["{}", ["{}"]],
    ["{ {R}", ["{ ", { symbol: "R" }]],
    ["Voar", ["Voar"]],
    ["", []],
  ])("%s", (text, parts) => {
    expect(splitMana(text)).toEqual(parts);
  });
});

describe("nome dos símbolos para leitores de tela", () => {
  // Os que aparecem na base de cartas e não se leem pelo próprio código.
  test.each([..."WUBRGCTQSEPA", "TK", "CHAOS"])("%s está no catálogo", (part) => {
    expect(messages.Mana).toHaveProperty(part);
  });

  test.each([
    ["G/U", ["G", "U"]],
    ["2/W", ["2", "W"]],
    ["G/U/P", ["G", "U", "P"]],
    ["10", ["10"]],
    ["r", ["R"]],
  ])("%s se lê por partes", (symbol, parts) => {
    expect(symbolParts(symbol)).toEqual(parts);
  });
});
