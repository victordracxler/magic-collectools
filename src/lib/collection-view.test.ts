import { describe, expect, it } from "vitest";

import {
  applyView,
  DEFAULT_VIEW,
  groupCards,
  NO_LOCATION,
  viewFromParams,
  viewToParams,
  type CollectionView,
} from "./collection-view";
import type { OfflineCard } from "./offline/snapshot";

const card = (id: string, changes: Partial<OfflineCard> = {}): OfflineCard => ({
  id,
  scryfallId: id,
  oracleId: id,
  name: `Card ${id}`,
  printedName: null,
  setCode: "2x2",
  setName: "Double Masters 2022",
  collectorNumber: "1",
  quantity: 1,
  finish: "nonfoil",
  condition: "NM",
  language: "pt",
  location: null,
  decks: [],
  imageUrl: null,
  imageBackUrl: null,
  englishText: [],
  typeLine: null,
  colors: null,
  colorIdentity: null,
  manaValue: null,
  rarity: "common",
  addedAt: "2026-12-21T12:00:00.000Z",
  ...changes,
});
const ids = (cards: OfflineCard[], view: Partial<CollectionView> = {}) =>
  applyView(cards, { ...DEFAULT_VIEW, ...view }).map(({ id }) => id);

describe("applyView: filtros", () => {
  it("procura no nome em inglês e no impresso, sem diferenciar acento e maiúscula", () => {
    const cards = [
      card("raio", { name: "Lightning Bolt", printedName: "Raio" }),
      card("relampago", { name: "Lightning Strike", printedName: "Golpe de Relâmpago" }),
      card("anel", { name: "Sol Ring", printedName: "Anel Solar" }),
    ];

    expect(ids(cards, { name: "LIGHTNING" })).toEqual(["raio", "relampago"]);
    expect(ids(cards, { name: " relamp" })).toEqual(["relampago"]);
    expect(ids(cards, { name: "xyz" })).toEqual([]);
  });

  it("mostra só o que atende a todos os filtros (REQ-COL-09)", () => {
    const box = { id: "caixa", name: "Caixa" };
    const cards = [
      card("1", { location: box }),
      card("2", { location: box, language: "en" }),
      card("3"),
      card("4", { location: box, finish: "foil" }),
      card("5", { location: box, condition: "SP" }),
      card("6", { location: box, setCode: "clu" }),
    ];

    expect(ids(cards, { locationId: "caixa", language: "pt" })).toEqual(["1", "4", "5", "6"]);
    expect(
      ids(cards, {
        locationId: "caixa",
        language: "pt",
        finish: "nonfoil",
        condition: "NM",
        set: "2x2",
      }),
    ).toEqual(["1"]);
    expect(ids(cards, { locationId: NO_LOCATION })).toEqual(["3"]);
  });
});

describe("applyView: ordem", () => {
  it("ordena pelo nome em inglês, seja qual for o impresso, com acentos no lugar certo", () => {
    const cards = [
      card("anel", { name: "Sol Ring", printedName: "Anel Solar" }),
      card("raio", { name: "Lightning Bolt", printedName: "Raio" }),
      card("floresta", { name: "Forest" }),
      card("eowyn", { name: "Éowyn, Fearless Knight", printedName: "Éowyn, Dama Destemida" }),
    ];

    expect(ids(cards)).toEqual(["eowyn", "floresta", "raio", "anel"]);
    expect(ids(cards, { direction: "desc" })).toEqual(["anel", "raio", "floresta", "eowyn"]);
    // Também no desempate: todas têm a mesma quantidade.
    expect(ids(cards, { sort: "quantidade" })).toEqual(["eowyn", "floresta", "raio", "anel"]);
  });

  it("na mesma edição, segue o número do colecionador: 2, 12, 12a, 100", () => {
    const cards = ["100", "12a", "2", "12"].map((collectorNumber) =>
      card(collectorNumber, { collectorNumber }),
    );
    const other = card("outra", { setName: "Alpha", setCode: "lea", collectorNumber: "999" });

    expect(ids([...cards, other], { sort: "edicao" })).toEqual(["outra", "2", "12", "12a", "100"]);
  });

  it("ordena por quantidade e por inclusão, com o nome no desempate", () => {
    const cards = [
      card("b", { quantity: 1, addedAt: "2026-12-03T00:00:00.000Z" }),
      card("a", { quantity: 1, addedAt: "2026-12-02T00:00:00.000Z" }),
      card("c", { quantity: 10, addedAt: "2026-12-01T00:00:00.000Z" }),
    ];

    expect(ids(cards, { sort: "quantidade", direction: "desc" })).toEqual(["c", "a", "b"]);
    expect(ids(cards, { sort: "inclusao" })).toEqual(["c", "a", "b"]);
  });

  it("não altera a lista recebida", () => {
    const cards = [card("b"), card("a")];
    applyView(cards, DEFAULT_VIEW);

    expect(cards.map(({ id }) => id)).toEqual(["b", "a"]);
  });
});

describe("groupCards", () => {
  const bolt = (id: string, changes: Partial<OfflineCard> = {}) =>
    card(id, { oracleId: "bolt", name: "Lightning Bolt", ...changes });
  const clue = { setCode: "clu", setName: "Ravnica: Clue Edition" };
  const group = (cards: OfflineCard[], view: Partial<CollectionView> = {}) => {
    const full = { ...DEFAULT_VIEW, ...view };
    return groupCards(applyView(cards, full), full).map(({ items, copies, editions }) => ({
      ids: items.map(({ id }) => id),
      copies,
      editions,
    }));
  };

  it("junta os itens da mesma carta, com o total de cópias e de edições (REQ-COL-15)", () => {
    const cards = [
      bolt("clue", { ...clue, quantity: 2 }),
      card("anel", { name: "Sol Ring" }),
      bolt("2x2", { quantity: 4 }),
      // Mesma edição, em outra condição.
      bolt("2x2-sp", { condition: "SP" }),
    ];

    expect(group(cards)).toEqual([
      { ids: ["2x2", "2x2-sp", "clue"], copies: 7, editions: 2 },
      { ids: ["anel"], copies: 1, editions: 1 },
    ]);
  });

  it("não junta cartas diferentes de mesmo nome", () => {
    const cards = [card("a", { name: "Angel" }), card("b", { name: "Angel" })];

    expect(group(cards)).toHaveLength(2);
  });

  it("conta só os itens que passaram pelos filtros", () => {
    const cards = [bolt("2x2", { quantity: 4 }), bolt("clue", { ...clue, quantity: 2 })];

    expect(group(cards, { set: "clu" })).toEqual([{ ids: ["clue"], copies: 2, editions: 1 }]);
  });

  it("na ordem por quantidade, vale o total da carta", () => {
    const cards = [
      card("anel", { name: "Sol Ring", quantity: 5 }),
      bolt("2x2", { quantity: 4 }),
      bolt("clue", { ...clue, quantity: 3 }),
      card("floresta", { name: "Forest", quantity: 5 }),
    ];
    const first = (view: Partial<CollectionView>) => group(cards, view).map(({ ids }) => ids[0]);

    expect(first({ sort: "quantidade", direction: "desc" })).toEqual(["2x2", "floresta", "anel"]);
    expect(first({ sort: "quantidade" })).toEqual(["floresta", "anel", "clue"]);
  });
});

describe("filtros no endereço", () => {
  it("guarda só o que difere do padrão e volta ao mesmo ponto", () => {
    const view: CollectionView = {
      name: "raio & trovão",
      set: "2x2",
      finish: "foil",
      condition: "SP",
      language: "pt",
      locationId: NO_LOCATION,
      sort: "quantidade",
      direction: "desc",
    };

    expect(viewToParams(DEFAULT_VIEW).toString()).toBe("");
    expect(viewFromParams(new URLSearchParams(viewToParams(view).toString()))).toEqual(view);
  });

  it("ignora parâmetros e valores desconhecidos", () => {
    const params = new URLSearchParams(
      "x=1&ordem=preco&direcao=lado&acabamento=brilhante&condicao=nova&edicao=clu",
    );

    expect(viewFromParams(params)).toEqual({ ...DEFAULT_VIEW, set: "clu" });
  });
});

it("filtra e ordena 642 itens em até 100 ms", () => {
  const cards = Array.from({ length: 642 }, (_, i) =>
    card(String(i), { printedName: `Mágica número ${(i * 7919) % 642}` }),
  );
  applyView(cards, DEFAULT_VIEW);

  const start = performance.now();
  expect(applyView(cards, { ...DEFAULT_VIEW, name: "magica" })).toHaveLength(642);
  expect(performance.now() - start).toBeLessThan(100);
});
