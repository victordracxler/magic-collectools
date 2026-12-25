import { describe, expect, test } from "vitest";

import { checkDeck, deckSize, usesSideboard, type Problem, type RuleCard } from "./deck-rules";
import { FORMATS } from "./decks";

const everywhere = (legality: "legal" | "not_legal" | "banned" | "restricted") =>
  Object.fromEntries(FORMATS.map((format) => [format, legality]));

const card = (name: string, changes: Partial<RuleCard> = {}): RuleCard => ({
  oracleId: name,
  name,
  typeLine: "Creature — Bear",
  text: "",
  board: "main",
  quantity: 1,
  commander: false,
  legalities: everywhere("legal"),
  colorIdentity: [],
  ...changes,
});
const forest = (quantity: number) =>
  card("Forest", { typeLine: "Basic Land — Forest", quantity, colorIdentity: ["G"] });
const commander = (name = "Omnath", colorIdentity = ["G"]) =>
  card(name, { commander: true, colorIdentity });

/** Um Commander correto, com 100 cartas, contando as que forem dadas. */
const commanderDeck = (...cards: RuleCard[]) => {
  const count = cards.reduce(
    (sum, { board, quantity }) => sum + (board === "main" ? quantity : 0),
    0,
  );
  return [commander(), forest(99 - count), ...cards];
};
const modernDeck = (...cards: RuleCard[]) => [forest(60), ...cards];
const codes = (problems: Problem[]) => problems.map(({ code }) => code);

describe("quantas cartas", () => {
  test("Commander pede exatamente 100, com os comandantes", () => {
    expect(checkDeck("commander", commanderDeck())).toEqual({
      status: "ok",
      problems: [],
      missingData: false,
      flagged: new Map(),
    });
    expect(checkDeck("commander", [commander(), forest(98)])).toMatchObject({
      status: "incomplete",
      problems: [{ code: "tooFew", count: 99, limit: 100 }],
    });
    expect(checkDeck("commander", [commander(), forest(100)])).toMatchObject({
      status: "illegal",
      problems: [{ code: "tooMany", count: 101, limit: 100 }],
    });
  });

  test("com 62 cartas permitidas, faltam 38 (REQ-DEC-14)", () => {
    expect(checkDeck("commander", [commander(), forest(61)])).toMatchObject({
      status: "incomplete",
      problems: [{ code: "tooFew", count: 62, limit: 100 }],
    });
  });

  test.each([
    [59, "incomplete"],
    [60, "ok"],
    [80, "ok"],
  ])("Modern com %i principais fica %s", (count, status) => {
    expect(checkDeck("modern", [forest(count)]).status).toBe(status);
  });

  test.each([
    [15, "ok"],
    [16, "illegal"],
  ])("Modern com %i no sideboard fica %s", (count, status) => {
    expect(checkDeck("modern", modernDeck({ ...forest(count), board: "side" })).status).toBe(
      status,
    );
  });

  test("o sideboard não completa as principais", () => {
    expect(checkDeck("modern", [forest(50), { ...forest(10), board: "side" }]).status).toBe(
      "incomplete",
    );
  });

  test("um deck vazio está incompleto", () => {
    expect(checkDeck("commander", [])).toMatchObject({ status: "incomplete", missingData: false });
    expect(codes(checkDeck("commander", []).problems)).toEqual(["tooFew", "noCommander"]);
  });
});

describe("comandante", () => {
  test("sem comandante, o deck está incompleto, e as cores não são conferidas", () => {
    expect(checkDeck("commander", [forest(99), card("Raio", { colorIdentity: ["R"] })])).toEqual({
      status: "incomplete",
      problems: [{ code: "noCommander" }],
      missingData: false,
      flagged: new Map(),
    });
  });

  test("só a carta fora das cores dos dois comandantes é apontada (REQ-DEC-15)", () => {
    const { status, problems } = checkDeck("commander", [
      commander("Verde", ["G"]),
      commander("Azul", ["U"]),
      forest(96),
      card("Vermelha", { colorIdentity: ["R"] }),
      card("Verde e azul", { colorIdentity: ["G", "U"] }),
    ]);

    expect(status).toBe("illegal");
    expect(problems).toEqual([{ code: "offColor", cards: ["Vermelha"] }]);
  });

  test("cartas sem cor cabem em qualquer deck, mas não o contrário", () => {
    const colorless = [commander("Karn", []), card("Anel Solar"), forest(98)];
    expect(checkDeck("commander", colorless).problems).toEqual([
      { code: "offColor", cards: ["Forest"] },
    ]);
  });
});

describe("cópias da mesma carta", () => {
  test("terrenos básicos se repetem à vontade, inclusive os nevados e Wastes", () => {
    const snow = card("Snow-Covered Forest", {
      typeLine: "Basic Snow Land — Forest",
      quantity: 20,
    });
    const wastes = card("Wastes", { typeLine: "Basic Land", quantity: 20 });
    expect(checkDeck("commander", commanderDeck(snow, wastes)).status).toBe("ok");
  });

  test("duas edições de um terreno não básico somam (REQ-DEC-15)", () => {
    const tower = card("Command Tower", { typeLine: "Land" });
    expect(checkDeck("commander", commanderDeck(tower, tower))).toMatchObject({
      status: "illegal",
      problems: [{ code: "copies", cards: [{ name: "Command Tower", count: 2, limit: 1 }] }],
    });
  });

  test("o comandante também conta", () => {
    expect(checkDeck("commander", commanderDeck(card("Omnath"))).problems).toEqual([
      { code: "copies", cards: [{ name: "Omnath", count: 2, limit: 1 }] },
    ]);
  });

  test("em Modern, principais e sideboard somam: 3 e 2 passam das 4 (REQ-DEC-15)", () => {
    const deck = (side: number) =>
      modernDeck(card("Raio", { quantity: 3 }), card("Raio", { quantity: side, board: "side" }));
    expect(checkDeck("modern", deck(1)).status).toBe("ok");
    expect(checkDeck("modern", deck(2))).toMatchObject({
      status: "illegal",
      problems: [{ code: "copies", cards: [{ name: "Raio", count: 5, limit: 4 }] }],
    });
  });

  const rats = "A deck can have any number of cards named Relentless Rats.";
  const nazgul = "A deck can have up to nine cards named Nazgûl.";

  test("o limite escrito na carta vale no lugar do comum (REQ-DEC-15)", () => {
    const deck = commanderDeck(
      card("Relentless Rats", { quantity: 20, text: `Outro texto.\n${rats}` }),
      card("Nazgûl", { quantity: 10, text: nazgul }),
    );
    expect(checkDeck("commander", deck).problems).toEqual([
      { code: "copies", cards: [{ name: "Nazgûl", count: 10, limit: 9 }] },
    ]);
  });

  test.each([
    ["A deck can have up to seven cards named Seven Dwarves.", 7],
    [nazgul, 9],
    ["A deck can have only one card named Once More with Feeling.", 1],
  ])("%s", (text, limit) => {
    const deck = (quantity: number) => modernDeck(card("Carta", { quantity, text }));
    expect(checkDeck("modern", deck(limit)).status).toBe("ok");
    expect(checkDeck("modern", deck(limit + 1)).status).toBe("illegal");
  });
});

describe("cartas permitidas", () => {
  test("aponta a banida e a que não existe no formato", () => {
    const deck = commanderDeck(
      card("Black Lotus", { legalities: { ...everywhere("legal"), commander: "banned" } }),
      card("Coringa", { legalities: everywhere("not_legal") }),
    );
    expect(checkDeck("commander", deck)).toMatchObject({
      status: "illegal",
      problems: [
        { code: "banned", cards: ["Black Lotus"] },
        { code: "notLegal", cards: ["Coringa"] },
      ],
    });
    expect(checkDeck("vintage", [forest(60), deck[2]!]).status).toBe("ok");
  });

  test("em Vintage, a restrita aceita uma cópia só, somando o sideboard", () => {
    const lotus = card("Black Lotus", {
      legalities: { ...everywhere("legal"), vintage: "restricted" },
    });
    expect(checkDeck("vintage", modernDeck(lotus)).status).toBe("ok");
    expect(checkDeck("vintage", modernDeck(lotus, { ...lotus, board: "side" }))).toMatchObject({
      status: "illegal",
      problems: [{ code: "restricted", cards: [{ name: "Black Lotus", count: 2, limit: 1 }] }],
    });
  });

  test("o limite próprio não libera uma carta banida nem uma restrita", () => {
    const text = "A deck can have any number of cards named Carta.";
    const deck = (legality: "banned" | "restricted") =>
      modernDeck(card("Carta", { quantity: 9, text, legalities: everywhere(legality) }));
    expect(codes(checkDeck("modern", deck("banned")).problems)).toEqual(["banned"]);
    expect(codes(checkDeck("vintage", deck("restricted")).problems)).toEqual(["restricted"]);
  });

  test("a carta banida nas duas partes é citada uma vez", () => {
    const banned = card("Banida", { legalities: everywhere("banned") });
    expect(checkDeck("modern", modernDeck(banned, { ...banned, board: "side" })).problems).toEqual([
      { code: "banned", cards: ["Banida"] },
    ]);
  });
});

test("em Commander, o sideboard não conta nem é conferido", () => {
  const side = card("Banida", {
    board: "side",
    quantity: 30,
    legalities: everywhere("banned"),
    colorIdentity: ["R"],
  });
  expect(checkDeck("commander", commanderDeck(side))).toMatchObject({
    status: "ok",
    problems: [],
  });
});

test("ilegal prevalece sobre incompleto e mantém os dois motivos (REQ-DEC-14)", () => {
  const tower = card("Command Tower", { typeLine: "Land", quantity: 2 });
  const { status, problems } = checkDeck("commander", [tower]);
  expect(status).toBe("illegal");
  expect(codes(problems)).toEqual(["copies", "tooFew", "noCommander"]);
});

test("um formato escrito em “Outro” não é conferido", () => {
  expect(checkDeck("Premodern", [card("Carta", { quantity: 50 })])).toEqual({
    status: "unchecked",
    problems: [],
    missingData: false,
    flagged: new Map(),
  });
});

describe("com a base ainda sem os dados novos", () => {
  const unknown = { legalities: null, colorIdentity: [] };

  test("diz que faltam, sem apontar cartas banidas nem fora das cores", () => {
    const deck = [
      card("Omnath", { commander: true, ...unknown }),
      card("Raio", { ...unknown }),
      { ...forest(98), ...unknown },
    ];
    expect(checkDeck("commander", deck)).toEqual({
      status: "ok",
      problems: [],
      missingData: true,
      flagged: new Map(),
    });
  });

  test("contagem e cópias continuam conferidas", () => {
    const deck = [card("Raio", { quantity: 5, ...unknown }), forest(60)];
    expect(checkDeck("modern", deck)).toMatchObject({
      status: "illegal",
      problems: [{ code: "copies" }],
      missingData: true,
    });
  });

  test("sem a cor de um comandante, nenhuma carta é apontada fora das cores", () => {
    const deck = [
      commander("Verde", ["G"]),
      card("Azul", { commander: true, ...unknown }),
      forest(97),
      card("Ilha", { colorIdentity: ["U"] }),
    ];
    expect(checkDeck("commander", deck)).toMatchObject({ problems: [], missingData: true });
  });

  test("uma carta do sideboard de Commander não faz falta", () => {
    expect(
      checkDeck("commander", commanderDeck(card("Reserva", { board: "side", ...unknown })))
        .missingData,
    ).toBe(false);
  });
});

test("a tela sabe o tamanho e se há sideboard em cada formato", () => {
  expect(deckSize("commander")).toEqual({ min: 100, exact: true });
  expect(deckSize("modern")).toEqual({ min: 60, exact: false });
  expect(deckSize("Premodern")).toBeUndefined();
  expect(["commander", "modern", "Premodern"].map(usesSideboard)).toEqual([false, true, true]);
});

test("cada carta traz os próprios motivos, e as corretas, nenhum (REQ-DEC-14)", () => {
  const { flagged } = checkDeck(
    "commander",
    commanderDeck(
      card("Black Lotus", { legalities: everywhere("banned"), colorIdentity: ["U"] }),
      card("Un-carta", { legalities: everywhere("not_legal") }),
      card("Sol Ring", { quantity: 2 }),
      card("Raio", { colorIdentity: ["R"] }),
      card("Reserva", { board: "side", legalities: everywhere("banned") }),
    ),
  );
  expect(Object.fromEntries(flagged)).toEqual({
    "Black Lotus": ["banned", "offColor"],
    "Un-carta": ["notLegal"],
    "Sol Ring": ["copies"],
    Raio: ["offColor"],
  });

  const restricted = card("Ancestral", { quantity: 2, legalities: everywhere("restricted") });
  expect(checkDeck("vintage", modernDeck(restricted)).flagged).toEqual(
    new Map([["Ancestral", ["restricted"]]]),
  );
});
