import { describe, expect, it, test } from "vitest";

import { FILTER_CARDS, FILTER_CASES } from "../../tests/support/card-filter-cases";

import {
  collectionOptions,
  canSearchAll,
  countActive,
  filtersFromParams,
  filtersToParams,
  invertedCost,
  lacksData,
  matchesFilters,
  NO_FILTERS,
  subtypesOf,
  toggleColor,
  type CardFilters,
} from "./card-filters";

const filters = (changes: Partial<CardFilters>): CardFilters => ({ ...NO_FILTERS, ...changes });

describe("matchesFilters (REQ-BUS-02 e 04)", () => {
  test.each(FILTER_CASES)("%s", (_title, changes, names) => {
    const found = FILTER_CARDS.filter((card) => matchesFilters(card, filters(changes)));
    expect(found.map(({ name }) => name).sort()).toEqual([...names].sort());
  });

  it("sem filtro, todas passam", () => {
    expect(FILTER_CARDS.every((card) => matchesFilters(card, NO_FILTERS))).toBe(true);
  });
});

describe("filtros no endereço", () => {
  const full: CardFilters = {
    set: "2x2",
    type: "creature",
    subtype: "Time Lord",
    colorMode: "identity",
    colors: ["R", "G"],
    minCost: 0,
    maxCost: 7,
    rarities: ["rare", "mythic"],
  };

  it("ir e voltar dá os mesmos filtros", () => {
    const back = (one: CardFilters) =>
      filtersFromParams(new URLSearchParams(filtersToParams(one).toString()));
    expect(back(full)).toEqual(full);
    expect(back(NO_FILTERS)).toEqual(NO_FILTERS);
    expect(back(filters({ colors: ["C"] }))).toEqual(filters({ colors: ["C"] }));
    expect(filtersToParams(NO_FILTERS).toString()).toBe("");
  });

  it("um valor inválido é ignorado, e os outros continuam", () => {
    const read = (query: string) => filtersFromParams(new URLSearchParams(query));
    expect(read("tipo=qualquer&edicao=2x2")).toEqual(filters({ set: "2x2" }));
    expect(read("cores=RXR")).toEqual(filters({ colors: ["R"] }));
    // Incolor não combina com cor.
    expect(read("cores=RC")).toEqual(filters({ colors: ["R"] }));
    expect(read("cor-por=nada&raridade=rare,nada")).toEqual(filters({ rarities: ["rare"] }));
    for (const cost of ["-1", "1.5", "x", "", "99999999"]) {
      expect(read(`custo-min=${cost}&custo-max=3`)).toEqual(filters({ maxCost: 3 }));
    }
  });
});

describe("escolher os filtros", () => {
  it("incolor desmarca as cores, e uma cor desmarca o incolor", () => {
    expect(toggleColor([], "R")).toEqual(["R"]);
    expect(toggleColor(["R"], "W")).toEqual(["W", "R"]);
    expect(toggleColor(["W", "R"], "W")).toEqual(["R"]);
    expect(toggleColor(["W", "R"], "C")).toEqual(["C"]);
    expect(toggleColor(["C"], "G")).toEqual(["G"]);
    expect(toggleColor(["C"], "C")).toEqual([]);
  });

  it("conta os ativos: a faixa de custo é um só, e o modo da cor sozinho não é nenhum", () => {
    expect(countActive(NO_FILTERS)).toBe(0);
    expect(countActive(filters({ colorMode: "identity" }))).toBe(0);
    expect(countActive(filters({ minCost: 0, maxCost: 3, rarities: ["rare", "mythic"] }))).toBe(2);
    expect(
      countActive(filters({ set: "2x2", type: "land", subtype: "Forest", colors: ["G"] })),
    ).toBe(4);
  });

  it("aponta o mínimo maior que o máximo", () => {
    expect(invertedCost(filters({ minCost: 3, maxCost: 2 }))).toBe(true);
    expect(invertedCost(filters({ minCost: 2, maxCost: 2 }))).toBe(false);
    expect(invertedCost(filters({ minCost: 3 }))).toBe(false);
  });

  it("só cor da carta e custo dependem dos dados novos da base", () => {
    const old = { colors: null };
    const current = { colors: [] };
    expect(lacksData([old, current], filters({ minCost: 1 }))).toBe(true);
    expect(lacksData([old], filters({ colors: ["R"] }))).toBe(true);
    expect(lacksData([old], filters({ colors: ["R"], colorMode: "identity" }))).toBe(false);
    expect(lacksData([old], filters({ type: "land", rarities: ["rare"] }))).toBe(false);
    expect(lacksData([current], filters({ minCost: 1 }))).toBe(false);
  });
});

describe("edições e subtipos", () => {
  it("lê os subtipos de cada face, com os de duas palavras inteiros", () => {
    expect(subtypesOf("Legendary Creature — Time Lord Doctor")).toEqual(["Time Lord", "Doctor"]);
    expect(subtypesOf("Creature — Human Wizard // Creature — Human Insect")).toEqual([
      "Human",
      "Wizard",
      "Insect",
    ]);
    expect(subtypesOf("Instant")).toEqual([]);
    expect(subtypesOf(null)).toEqual([]);
  });

  it("os da coleção saem das cartas dela, sem repetir, com o nome em português se houver", () => {
    const card = (setCode: string, setName: string, typeLine: string) => ({
      setCode,
      setName,
      typeLine,
    });
    expect(
      collectionOptions(
        [
          card("neo", "Kamigawa", "Creature — Dragon"),
          card("2x2", "Double Masters", "Creature — Elf Dragon"),
          card("neo", "Kamigawa", "Land"),
        ],
        { Dragon: "Dragão", Goblin: "Goblin" },
      ),
    ).toEqual({
      sets: [
        { code: "2x2", name: "Double Masters" },
        { code: "neo", name: "Kamigawa" },
      ],
      subtypes: [
        { name: "Dragon", translation: "Dragão" },
        { name: "Elf", translation: null },
      ],
    });
  });
});

describe("canSearchAll", () => {
  it("pede 3 letras do nome, com ou sem filtro; sem nome, basta um filtro", () => {
    const land = filters({ type: "land" });
    for (const name of ["r", "ra", " ra ", "龍王"]) {
      expect(canSearchAll(name, NO_FILTERS)).toBe(false);
      expect(canSearchAll(name, land)).toBe(false);
    }
    expect(canSearchAll("rai", NO_FILTERS)).toBe(true);
    expect(canSearchAll("rai", land)).toBe(true);
    for (const name of ["", "  "]) {
      expect(canSearchAll(name, NO_FILTERS)).toBe(false);
      expect(canSearchAll(name, land)).toBe(true);
    }
  });
});
