import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import {
  DELETE as deleteCard,
  PATCH as patchCard,
} from "@/app/api/decks/[id]/cartas/[itemId]/route";
import { POST as postCard } from "@/app/api/decks/[id]/cartas/route";
import { DELETE as deleteDeck, PATCH as patchDeck } from "@/app/api/decks/[id]/route";
import { GET as getDecks, POST as postDeck } from "@/app/api/decks/route";
import { Prisma } from "@/generated/prisma/client";
import { addItem, removeItem, updateItem } from "@/server/collection/items";
import { createLocation } from "@/server/collection/locations";
import { getDb } from "@/server/db";
import { addCard, removeCard, updateCard } from "@/server/decks/cards";
import { createDeck, getDeck, listDecks, removeDeck, updateDeck } from "@/server/decks/decks";

import { clearCards, newCard, newDeck, newUser } from "../support/collection";
import { newSession } from "../support/session";

let userId: string;
const nobody = randomUUID();

beforeEach(async () => {
  await clearCards();
  userId = await newUser();
});
afterAll(clearCards);

/** Um item com cópias de uma carta só dele, para os decks usarem. */
async function giveItem(owner: string, quantity = 1, card: Parameters<typeof newCard>[0] = {}) {
  const { id: cardId } = await newCard({
    oracleId: randomUUID(),
    collectorNumber: randomUUID().slice(0, 8),
    ...card,
  });
  const { id } = await addItem(owner, { cardId, quantity, finish: "nonfoil", language: "en" });
  return id;
}

const allocationsOf = (deckId: string) =>
  getDb().allocation.findMany({
    where: { deckId },
    select: { itemId: true, board: true, quantity: true, commander: true },
    orderBy: [{ board: "asc" }, { itemId: "asc" }],
  });
const namesOf = async (owner: string) => (await listDecks(owner)).map(({ name }) => name);

describe("criar, editar e excluir decks", () => {
  it("cria com nome e formato e lista em ordem alfabética", async () => {
    await createDeck(userId, { name: "Zumbis", format: "Premodern" });
    const { id } = await createDeck(userId, { name: "  Água   e gelo ", format: "edh" });

    const decks = await listDecks(userId);
    expect(decks).toMatchObject([
      { id, name: "Água e gelo", format: "commander", commanders: [], main: 0, side: 0 },
      { name: "Zumbis", format: "Premodern" },
    ]);
  });

  it("lista as contagens de cada parte e os comandantes", async () => {
    const [commander, card] = [
      await giveItem(userId, 1, { name: "Krenko" }),
      await giveItem(userId),
    ];
    await newDeck(
      userId,
      "Goblins",
      { [commander]: 1, [card]: 3 },
      { side: { [card]: 2 }, commanders: [commander] },
    );

    expect(await listDecks(userId)).toMatchObject([
      {
        name: "Goblins",
        main: 4,
        side: 2,
        commanders: [{ name: "Krenko" }],
        types: [{ type: "other", copies: 3 }],
      },
    ]);
  });

  it("não repete o nome na conta, mas outra conta pode usá-lo", async () => {
    await createDeck(userId, { name: "Dragões", format: "commander" });

    await expect(createDeck(userId, { name: "dragoes", format: "modern" })).rejects.toMatchObject({
      code: "DECK_EXISTS",
      status: 409,
    });
    await createDeck(await newUser(), { name: "Dragões", format: "commander" });
    expect(await namesOf(userId)).toEqual(["Dragões"]);
  });

  it("renomeia, inclusive para mudar só as maiúsculas, e recusa o nome de outro", async () => {
    const { id } = await createDeck(userId, { name: "dragões", format: "modern" });
    await createDeck(userId, { name: "Elfos", format: "modern" });

    await updateDeck(userId, id, { name: "Dragões" });
    await expect(updateDeck(userId, id, { name: "ELFOS" })).rejects.toMatchObject({
      code: "DECK_EXISTS",
    });
    expect(await listDecks(userId)).toMatchObject([
      { id, name: "Dragões", format: "modern" },
      { name: "Elfos" },
    ]);
  });

  it("dois decks criados juntos com o mesmo nome: só um fica", async () => {
    const results = await Promise.allSettled(
      [1, 2].map(() => createDeck(userId, { name: "Dragões", format: "modern" })),
    );

    expect(results.map(({ status }) => status).sort()).toEqual(["fulfilled", "rejected"]);
    expect(await namesOf(userId)).toEqual(["Dragões"]);
  });

  it("ao sair de Commander, as cartas ficam e nenhuma é mais comandante", async () => {
    const [first, second] = [await giveItem(userId), await giveItem(userId)];
    const { id } = await newDeck(
      userId,
      "Deck",
      { [first]: 1, [second]: 2 },
      { commanders: [first] },
    );

    await updateDeck(userId, id, { format: "EDH" });
    expect(await getDb().allocation.count({ where: { deckId: id, commander: true } })).toBe(1);
    await updateDeck(userId, id, { format: "legacy" });
    const allocations = await allocationsOf(id);
    expect(allocations).toHaveLength(2);
    expect(allocations.every(({ commander }) => !commander)).toBe(true);
  });

  it("excluir apaga as alocações e mantém os itens e os locais (REQ-DEC-08)", async () => {
    const item = await giveItem(userId, 4);
    const { id: locationId } = await createLocation(userId, "Caixa");
    await getDb().collectionItem.update({ where: { id: item }, data: { locationId } });
    const { id } = await newDeck(userId, "Deck", { [item]: 2 });

    await removeDeck(userId, id);

    expect(await listDecks(userId)).toEqual([]);
    expect(await allocationsOf(id)).toEqual([]);
    expect(await getDb().collectionItem.findMany({ where: { userId } })).toMatchObject([
      { id: item, quantity: 4, locationId },
    ]);
  });

  it("não alcança o deck de outra conta", async () => {
    const theirs = await createDeck(await newUser(), { name: "Alheio", format: "modern" });

    for (const attempt of [
      () => updateDeck(userId, theirs.id, { name: "Meu" }),
      () => removeDeck(userId, theirs.id),
    ]) {
      await expect(attempt()).rejects.toMatchObject({ code: "DECK_NOT_FOUND", status: 404 });
    }
    expect(await getDb().deck.findUnique({ where: { id: theirs.id } })).toMatchObject({
      name: "Alheio",
    });
    expect(await listDecks(userId)).toEqual([]);
  });
});

describe("alocar cartas", () => {
  const main = (itemId: string, quantity = 1) => ({ itemId, quantity, board: "main" as const });
  const side = (itemId: string, quantity = 1) => ({ itemId, quantity, board: "side" as const });
  const newEmptyDeck = async (name: string, format = "commander") =>
    (await createDeck(userId, { name, format })).id;

  it("CA-DEC-01: sem cópia livre, grava e avisa citando o outro deck", async () => {
    const item = await giveItem(userId, 1);
    const [first, second] = [await newEmptyDeck("World Shaper"), await newEmptyDeck("Elfos")];

    expect(await addCard(userId, first, main(item))).toEqual({ quantity: 1, shortage: null });
    expect(await addCard(userId, second, main(item))).toEqual({
      quantity: 1,
      shortage: { owned: 1, allocated: 2, otherDecks: [{ name: "World Shaper", quantity: 1 }] },
    });
    expect(await allocationsOf(second)).toMatchObject([{ itemId: item, quantity: 1 }]);
  });

  it("a cópia no sideboard de outro deck também está ocupada (REQ-DEC-10)", async () => {
    const item = await giveItem(userId, 1);
    const [first, second] = [await newEmptyDeck("World Shaper"), await newEmptyDeck("Elfos")];
    await addCard(userId, first, side(item));

    expect((await addCard(userId, second, main(item))).shortage).toMatchObject({
      otherDecks: [{ name: "World Shaper", quantity: 1 }],
    });
  });

  it("passar do possuído em um só deck avisa sem citar outros", async () => {
    const item = await giveItem(userId, 2);
    const deck = await newEmptyDeck("Elfos");
    await addCard(userId, deck, main(item, 2));

    expect((await addCard(userId, deck, side(item))).shortage).toEqual({
      owned: 2,
      allocated: 3,
      otherDecks: [],
    });
  });

  it("adicionar de novo soma na mesma parte e separa a outra", async () => {
    const item = await giveItem(userId, 9);
    const deck = await newEmptyDeck("Elfos");
    await addCard(userId, deck, main(item, 2));

    expect(await addCard(userId, deck, main(item, 3))).toEqual({ quantity: 5, shortage: null });
    expect(await addCard(userId, deck, side(item))).toEqual({ quantity: 1, shortage: null });
    expect(await allocationsOf(deck)).toMatchObject([
      { board: "main", quantity: 5 },
      { board: "side", quantity: 1 },
    ]);
  });

  it("dez adições simultâneas não perdem nenhuma", async () => {
    const item = await giveItem(userId, 1);
    const deck = await newEmptyDeck("Elfos");
    await Promise.all(Array.from({ length: 10 }, () => addCard(userId, deck, main(item))));

    expect(await allocationsOf(deck)).toMatchObject([{ quantity: 10 }]);
  });

  it("aumentar avisa, diminuir não, e nenhum dos dois muda a coleção", async () => {
    const item = await giveItem(userId, 2);
    const deck = await newEmptyDeck("Elfos");
    await addCard(userId, deck, main(item));
    const set = (quantity: number) => updateCard(userId, deck, item, { board: "main", quantity });

    expect(await set(2)).toEqual({ shortage: null });
    expect(await set(5)).toEqual({ shortage: { owned: 2, allocated: 5, otherDecks: [] } });
    expect(await set(4)).toEqual({ shortage: null });
    expect(await allocationsOf(deck)).toMatchObject([{ quantity: 4 }]);
    expect(await getDb().collectionItem.findUnique({ where: { id: item } })).toMatchObject({
      quantity: 2,
    });
  });

  it("move 1 de 4 e deixa 3 e 1; mover o resto junta tudo na outra parte", async () => {
    const item = await giveItem(userId, 4);
    const deck = await newEmptyDeck("Elfos");
    await addCard(userId, deck, main(item, 4));

    await updateCard(userId, deck, item, { board: "main", move: 1 });
    expect(await allocationsOf(deck)).toMatchObject([
      { board: "main", quantity: 3 },
      { board: "side", quantity: 1 },
    ]);
    // Outra aba pode ter tirado cópias: move as que houver.
    await updateCard(userId, deck, item, { board: "main", move: 4 });
    expect(await allocationsOf(deck)).toMatchObject([{ board: "side", quantity: 4 }]);
    await updateCard(userId, deck, item, { board: "side", move: 4 });
    expect(await allocationsOf(deck)).toMatchObject([{ board: "main", quantity: 4 }]);
  });

  it("aceita dois comandantes e recusa o terceiro sem mudar os atuais (REQ-DEC-02)", async () => {
    const items = [await giveItem(userId), await giveItem(userId), await giveItem(userId)];
    const deck = await newEmptyDeck("Elfos");
    for (const item of items) await addCard(userId, deck, main(item));
    const name = (item: string, commander = true) =>
      updateCard(userId, deck, item, { board: "main", commander });

    await name(items[0]!);
    await name(items[1]!);
    // Repetir a designação de quem já é não conta como um terceiro.
    await name(items[1]!);
    await expect(name(items[2]!)).rejects.toMatchObject({ code: "COMMANDER_LIMIT", status: 409 });
    const commanders = async () =>
      (await allocationsOf(deck)).flatMap((one) => (one.commander ? one.itemId : [])).sort();
    expect(await commanders()).toEqual([items[0]!, items[1]!].sort());

    await name(items[0]!, false);
    await name(items[2]!);
    expect(await commanders()).toEqual([items[1]!, items[2]!].sort());
  });

  it("dois comandantes designados ao mesmo tempo não passam do limite", async () => {
    const items = await Promise.all([1, 2, 3, 4].map(() => giveItem(userId)));
    const deck = await newEmptyDeck("Elfos");
    for (const item of items) await addCard(userId, deck, main(item));

    await Promise.allSettled(
      items.map((item) => updateCard(userId, deck, item, { board: "main", commander: true })),
    );
    expect(await getDb().allocation.count({ where: { deckId: deck, commander: true } })).toBe(2);
  });

  it("não há comandante em outro formato nem no sideboard", async () => {
    const item = await giveItem(userId, 2);
    const modern = await newEmptyDeck("Burn", "modern");
    const commander = await newEmptyDeck("Elfos");
    await addCard(userId, modern, main(item));
    await addCard(userId, commander, side(item));
    const unavailable = { code: "COMMANDER_UNAVAILABLE", status: 409 };

    await expect(
      updateCard(userId, modern, item, { board: "main", commander: true }),
    ).rejects.toMatchObject(unavailable);
    await expect(
      updateCard(userId, commander, item, { board: "side", commander: true }),
    ).rejects.toMatchObject(unavailable);
  });

  it("o comandante que vai para o sideboard deixa de ser comandante (REQ-DEC-10)", async () => {
    const item = await giveItem(userId);
    const deck = await newEmptyDeck("Elfos");
    await addCard(userId, deck, main(item));
    await updateCard(userId, deck, item, { board: "main", commander: true });

    await updateCard(userId, deck, item, { board: "main", move: 1 });
    expect(await allocationsOf(deck)).toMatchObject([{ board: "side", commander: false }]);
    await updateCard(userId, deck, item, { board: "side", move: 1 });
    expect(await allocationsOf(deck)).toMatchObject([{ board: "main", commander: false }]);
  });

  it("retirar tira só daquela parte, e a coleção não muda (REQ-DEC-11)", async () => {
    const item = await giveItem(userId, 2);
    const deck = await newEmptyDeck("Elfos");
    await addCard(userId, deck, main(item));
    await addCard(userId, deck, side(item));

    await removeCard(userId, deck, item, "main");
    expect(await allocationsOf(deck)).toMatchObject([{ board: "side", quantity: 1 }]);
    expect(await getDb().collectionItem.findUnique({ where: { id: item } })).toMatchObject({
      quantity: 2,
    });
    const gone = { code: "CARD_NOT_IN_DECK", status: 404 };
    await expect(removeCard(userId, deck, item, "main")).rejects.toMatchObject(gone);
    await expect(
      updateCard(userId, deck, item, { board: "main", quantity: 1 }),
    ).rejects.toMatchObject(gone);
  });

  it("não alcança deck nem item de outra conta", async () => {
    const other = await newUser();
    const [mine, theirs] = [await giveItem(userId), await giveItem(other)];
    const deck = await newEmptyDeck("Meu");
    const { id: foreign } = await newDeck(other, "Alheio", { [theirs]: 1 });
    const noDeck = { code: "DECK_NOT_FOUND", status: 404 };

    await expect(addCard(userId, foreign, main(mine))).rejects.toMatchObject(noDeck);
    await expect(
      updateCard(userId, foreign, theirs, { board: "main", quantity: 9 }),
    ).rejects.toMatchObject(noDeck);
    await expect(removeCard(userId, foreign, theirs, "main")).rejects.toMatchObject(noDeck);
    await expect(addCard(userId, deck, main(theirs))).rejects.toMatchObject({
      code: "ITEM_NOT_FOUND",
      status: 404,
    });
    expect(await allocationsOf(deck)).toEqual([]);
    expect(await allocationsOf(foreign)).toMatchObject([{ itemId: theirs, quantity: 1 }]);
  });
});

describe("página do deck", () => {
  it("traz cada carta no idioma da cópia, com a quantidade do deck e a possuída", async () => {
    const oracleId = randomUUID();
    const english = await newCard({ oracleId, typeLine: "Instant" });
    await newCard({ oracleId, lang: "pt", printedName: "Raio", typeLine: "Instant" });
    const { id: item } = await addItem(userId, {
      cardId: english.id,
      quantity: 4,
      finish: "nonfoil",
      language: "pt",
    });
    await giveItem(userId, 9);
    const { id } = await newDeck(
      userId,
      "Burn",
      { [item]: 2 },
      { side: { [item]: 1 }, commanders: [item] },
    );

    const deck = (await getDeck(userId, id))!;
    expect(deck).toMatchObject({ id, name: "Burn", format: "commander" });
    expect(deck.cards.toSorted((a, b) => a.board.localeCompare(b.board))).toMatchObject([
      {
        card: { id: item, name: "Lightning Bolt", printedName: "Raio", quantity: 4 },
        typeLine: "Instant",
        board: "main",
        quantity: 2,
        commander: true,
      },
      { card: { id: item }, board: "side", quantity: 1, commander: false },
    ]);
  });

  it("banir uma carta muda a situação do deck sem gravar nada nele (REQ-DEC-14)", async () => {
    const legal = { typeLine: "Basic Land — Forest", legalities: { modern: "legal" } };
    const item = await giveItem(userId, 60, { ...legal, colorIdentity: ["G"] });
    const { id } = await createDeck(userId, { name: "Verde", format: "modern" });
    await addCard(userId, id, { itemId: item, quantity: 60, board: "main" });
    const stored = () => getDb().deck.findUnique({ where: { id }, include: { allocations: true } });
    const before = await stored();
    expect((await getDeck(userId, id))!.check).toEqual({
      status: "ok",
      problems: [],
      missingData: false,
    });

    await getDb().card.updateMany({ data: { legalities: { modern: "banned" } } });

    expect((await getDeck(userId, id))!.check).toMatchObject({
      status: "illegal",
      problems: [{ code: "banned", cards: ["Lightning Bolt"] }],
    });
    expect(await listDecks(userId)).toMatchObject([{ status: "illegal" }]);
    expect(await stored()).toEqual(before);
  });

  it("marca a carta com problema nas duas partes, mas não no sideboard de Commander", async () => {
    const legalities = { modern: "banned", commander: "banned" };
    const item = await giveItem(userId, 2, { name: "Banida", legalities });
    const other = await giveItem(userId, 1, {
      legalities: { modern: "legal", commander: "legal" },
    });
    const { id } = await createDeck(userId, { name: "Misto", format: "modern" });
    await addCard(userId, id, { itemId: item, quantity: 1, board: "main" });
    await addCard(userId, id, { itemId: item, quantity: 1, board: "side" });
    await addCard(userId, id, { itemId: other, quantity: 1, board: "main" });
    const marks = async () =>
      (await getDeck(userId, id))!.cards
        .map(({ card, board, problems }) => [
          card.id === item ? "banida" : "outra",
          board,
          problems,
        ])
        .sort();

    expect(await marks()).toEqual([
      ["banida", "main", ["banned"]],
      ["banida", "side", ["banned"]],
      ["outra", "main", []],
    ]);
    await updateDeck(userId, id, { format: "commander" });
    expect(await marks()).toEqual([
      ["banida", "main", ["banned"]],
      ["banida", "side", []],
      ["outra", "main", []],
    ]);
  });

  it("cita a carta pelo nome da tela e lê o limite próprio do texto em inglês", async () => {
    const text = "A deck can have up to nine cards named Nazgûl.";
    const nazgul = { oracleId: randomUUID(), name: "Nazgûl", legalities: { modern: "legal" } };
    const english = await newCard({ ...nazgul, faces: [{ name: "Nazgûl", text }] });
    await newCard({
      ...nazgul,
      lang: "pt",
      printedName: "Espectro",
      faces: [{ name: "Espectro", text: "Até nove." }],
    });
    const { id: item } = await addItem(userId, {
      cardId: english.id,
      quantity: 10,
      finish: "nonfoil",
      language: "pt",
    });
    const { id } = await createDeck(userId, { name: "Preto", format: "modern" });
    await addCard(userId, id, { itemId: item, quantity: 10, board: "main" });

    expect((await getDeck(userId, id))!.check.problems[0]).toEqual({
      code: "copies",
      cards: [{ name: "Espectro", count: 10, limit: 9 }],
    });
  });

  it("diz a data dos dados e se a base ainda não os tem (REQ-DEC-15)", async () => {
    const fileUpdatedAt = new Date("2026-12-21T10:00:00.000Z");
    const item = await giveItem(userId);
    const { id } = await createDeck(userId, { name: "Deck", format: "modern" });
    await addCard(userId, id, { itemId: item, quantity: 1, board: "main" });
    await getDb().cardSync.deleteMany();
    expect(await getDeck(userId, id)).toMatchObject({
      check: { status: "incomplete", missingData: true },
      cardsUpdatedAt: null,
    });

    await getDb().cardSync.create({ data: { fileUpdatedAt } });
    expect(await getDeck(userId, id)).toMatchObject({
      cardsUpdatedAt: fileUpdatedAt.toISOString(),
    });
    await getDb().cardSync.deleteMany();
  });

  it("confere pela outra edição a carta cujo registro saiu da base (REQ-DEC-15)", async () => {
    const oracleId = randomUUID();
    const item = await giveItem(userId, 1, { oracleId, name: "Lightning Bolt" });
    const { id } = await createDeck(userId, { name: "Vermelho", format: "commander" });
    await addCard(userId, id, { itemId: item, quantity: 1, board: "main" });
    await getDb().card.updateMany({ where: { oracleId }, data: { replaced: true } });
    await newCard({
      oracleId,
      name: "Lightning Bolt",
      collectorNumber: "901",
      legalities: { commander: "banned" },
      colorIdentity: ["R"],
    });

    // Sem o dado, e com o que valia antes do banimento.
    for (const legalities of [Prisma.DbNull, { commander: "legal" }]) {
      await getDb().card.updateMany({ where: { oracleId, replaced: true }, data: { legalities } });
      const { check } = (await getDeck(userId, id))!;
      expect(check.missingData).toBe(false);
      expect(check.problems[0]).toEqual({ code: "banned", cards: ["Lightning Bolt"] });
    }
  });

  it("deck de outra conta não é encontrado, como um que não existe (REQ-DEC-12)", async () => {
    const { id } = await createDeck(await newUser(), { name: "Alheio", format: "modern" });

    expect(await getDeck(userId, id)).toBeNull();
    expect(await getDeck(userId, nobody)).toBeNull();
    expect(await getDeck(userId, "x")).toBeNull();
  });
});

describe("cartas fora da coleção (REQ-DEC-16)", () => {
  const oracleId = "00000000-0000-4000-9000-0000000000aa";
  let deckId: string;
  let newest: string;
  let old: string;

  beforeEach(async () => {
    const bolt = { oracleId, name: "Lightning Bolt", typeLine: "Instant" };
    const imageUrl = "https://imagens.example.com/normal/raio.jpg";
    ({ id: old } = await newCard({ ...bolt, collectorNumber: "1", imageUrl }));
    ({ id: newest } = await newCard({
      ...bolt,
      collectorNumber: "2",
      imageUrl,
      releasedAt: new Date("2024-01-01"),
    }));
    // Mais novas, mas sem imagem ou em português.
    const releasedAt = new Date("2025-01-01");
    await newCard({ ...bolt, collectorNumber: "3", releasedAt });
    await newCard({
      ...bolt,
      collectorNumber: "4",
      releasedAt,
      lang: "pt",
      printedName: "Raio",
      imageUrl,
    });
    ({ id: deckId } = await createDeck(userId, { name: "Vermelho", format: "commander" }));
  });

  const outsideOf = (id = deckId) =>
    getDb().outsideCard.findMany({
      where: { deckId: id },
      select: { cardId: true, board: true, quantity: true, commander: true },
      orderBy: [{ board: "asc" }, { cardId: "asc" }],
    });
  const add = (quantity = 1, board: "main" | "side" = "main", id = deckId) =>
    addCard(userId, id, { oracleId, quantity, board });
  const copy = (quantity: number, cardId = old) =>
    addItem(userId, { cardId, quantity, finish: "nonfoil", language: "en" });
  const itemCount = () => getDb().collectionItem.count({ where: { userId } });

  it("entra a edição mais nova com imagem, em inglês, e a coleção não muda", async () => {
    expect(await add(2)).toEqual({ quantity: 2, shortage: null });
    expect(await add(1)).toEqual({ quantity: 3, shortage: null });

    expect(await outsideOf()).toEqual([
      { cardId: newest, board: "main", quantity: 3, commander: false },
    ]);
    expect(await itemCount()).toBe(0);
    expect((await getDeck(userId, deckId))!.cards).toMatchObject([
      { copy: null, quantity: 3, card: { id: newest, name: "Lightning Bolt", printedName: null } },
    ]);
  });

  it("carta que só existe em outro idioma entra nele; a que não existe é recusada", async () => {
    const only = randomUUID();
    const { id } = await newCard({ oracleId: only, collectorNumber: "9", lang: "ja" });
    await addCard(userId, deckId, { oracleId: only, quantity: 1, board: "main" });
    expect(await outsideOf()).toMatchObject([{ cardId: id }]);

    await expect(
      addCard(userId, deckId, { oracleId: nobody, quantity: 1, board: "main" }),
    ).rejects.toMatchObject({ code: "CARD_NOT_FOUND" });
  });

  it("ajusta, move, retira e conta no limite de comandantes, como as outras", async () => {
    await add(3);
    expect(await updateCard(userId, deckId, newest, { board: "main", quantity: 4 })).toEqual({
      shortage: null,
    });
    await updateCard(userId, deckId, newest, { board: "main", commander: true });
    for (const last of [false, true]) {
      const itemId = await giveItem(userId);
      await addCard(userId, deckId, { itemId, quantity: 1, board: "main" });
      const designate = updateCard(userId, deckId, itemId, { board: "main", commander: true });
      if (last) await expect(designate).rejects.toMatchObject({ code: "COMMANDER_LIMIT" });
      else await designate;
    }
    await updateCard(userId, deckId, newest, { board: "main", move: 1 });
    expect(await outsideOf()).toEqual([
      { cardId: newest, board: "main", quantity: 3, commander: true },
      { cardId: newest, board: "side", quantity: 1, commander: false },
    ]);

    await updateDeck(userId, deckId, { format: "legacy" });
    await removeCard(userId, deckId, newest, "side");
    expect(await outsideOf()).toMatchObject([{ board: "main", commander: false }]);
    await expect(removeCard(userId, deckId, newest, "side")).rejects.toMatchObject({
      code: "CARD_NOT_IN_DECK",
    });
  });

  it("conta nas regras do formato junto com as cópias da coleção", async () => {
    await updateDeck(userId, deckId, { format: "modern" });
    const { id: itemId } = await copy(3);
    await addCard(userId, deckId, { itemId, quantity: 3, board: "main" });
    await add(2);

    const { cards, check } = (await getDeck(userId, deckId))!;
    expect(
      cards.map(({ copy, quantity, problems }) => [copy !== null, quantity, problems]),
    ).toEqual(
      expect.arrayContaining([
        [true, 3, ["copies"]],
        [false, 2, ["copies"]],
      ]),
    );
    expect(check.problems[0]).toMatchObject({ code: "copies", cards: [{ count: 5, limit: 4 }] });
    expect(await listDecks(userId)).toMatchObject([{ main: 5 }]);
  });

  it("cadastrar cópias, de qualquer edição, tira as de fora até onde der", async () => {
    await add(4);
    const { id } = await copy(3);
    expect(await allocationsOf(deckId)).toMatchObject([{ itemId: id, quantity: 3 }]);
    expect(await outsideOf()).toMatchObject([{ quantity: 1 }]);

    await updateItem(userId, id, { quantity: 6 });
    expect(await allocationsOf(deckId)).toMatchObject([{ itemId: id, quantity: 4 }]);
    expect(await outsideOf()).toEqual([]);
  });

  it("sem cópias para todos, vai o deck mais antigo e, nele, o comandante, que continua um só", async () => {
    const { id: other } = await createDeck(userId, { name: "Antes no alfabeto", format: "modern" });
    await add(1, "main", other);
    await add(2);
    await add(1, "side");
    await updateCard(userId, deckId, newest, { board: "main", commander: true });

    const { id } = await copy(1);
    expect(await allocationsOf(deckId)).toEqual([
      { itemId: id, board: "main", quantity: 1, commander: true },
    ]);
    expect(await outsideOf()).toEqual([
      { cardId: newest, board: "main", quantity: 1, commander: false },
      { cardId: newest, board: "side", quantity: 1, commander: false },
    ]);
    expect(await outsideOf(other)).toHaveLength(1);
  });

  it("ao adicionar, usa as cópias livres antes e nunca as de outro deck", async () => {
    const { id: itemId } = await copy(3);
    const { id: other } = await createDeck(userId, { name: "Elfos", format: "modern" });
    await addCard(userId, other, { itemId, quantity: 1, board: "main" });

    expect(await add(3)).toEqual({ quantity: 3, shortage: null });
    expect(await allocationsOf(deckId)).toMatchObject([{ itemId, quantity: 2 }]);
    expect(await outsideOf()).toMatchObject([{ quantity: 1 }]);
    expect(await allocationsOf(other)).toMatchObject([{ quantity: 1 }]);
  });

  it("remover da coleção deixa a carta no deck, e cadastrá-la de novo a traz de volta", async () => {
    const { id: itemId } = await copy(2);
    await addCard(userId, deckId, { itemId, quantity: 2, board: "main" });
    await updateCard(userId, deckId, itemId, { board: "main", commander: true });

    await removeItem(userId, itemId, { confirmed: true });
    expect(await outsideOf()).toEqual([
      { cardId: old, board: "main", quantity: 2, commander: true },
    ]);
    const { id } = await copy(2, newest);
    expect(await allocationsOf(deckId)).toEqual([
      { itemId: id, board: "main", quantity: 2, commander: true },
    ]);
    expect(await outsideOf()).toEqual([]);
  });

  it("não mexe no deck de outra conta", async () => {
    await add(1);
    const other = await newUser();
    await addItem(other, { cardId: newest, quantity: 4, finish: "nonfoil", language: "en" });
    expect(await outsideOf()).toHaveLength(1);
    await expect(
      addCard(other, deckId, { oracleId, quantity: 1, board: "main" }),
    ).rejects.toMatchObject({ code: "DECK_NOT_FOUND" });
  });

  it("adicionar também à coleção grava o item e a alocação juntos, ou nenhum dos dois", async () => {
    const item = { cardId: newest, finish: "foil", language: "en" } as const;
    const both = (id: string, changes = {}) =>
      addCard(userId, id, { item: { ...item, ...changes }, quantity: 2, board: "side" });

    await expect(both(nobody)).rejects.toMatchObject({ code: "DECK_NOT_FOUND" });
    await expect(both(deckId, { finish: "etched" })).rejects.toMatchObject({
      code: "FINISH_UNAVAILABLE",
    });
    expect(await itemCount()).toBe(0);

    expect(await both(deckId)).toEqual({ quantity: 2, shortage: null });
    await both(deckId);
    expect(await itemCount()).toBe(1);
    expect(await getDb().collectionItem.findFirst({ where: { userId } })).toMatchObject({
      quantity: 4,
      finish: "foil",
    });
    expect(await allocationsOf(deckId)).toMatchObject([{ board: "side", quantity: 4 }]);
    expect(await outsideOf()).toEqual([]);
  });
});

describe("rotas de decks", () => {
  let session: Awaited<ReturnType<typeof newSession>>;
  beforeAll(async () => {
    session = await newSession();
  });
  beforeEach(() => getDb().deck.deleteMany({ where: { userId: session.userId } }));

  const request = (method: string, body?: unknown, cookie = session.cookie) =>
    new Request(new URL("/api/decks", process.env.BETTER_AUTH_URL), {
      method,
      headers: { cookie, "content-type": "application/json" },
      body: JSON.stringify(body),
    });
  const answer = async (response: Response) => [response.status, await response.json()];
  const context = (id: string) => ({ params: Promise.resolve({ id }) });

  it("criam, listam, editam e excluem", async () => {
    const [status, deck] = await answer(
      await postDeck(request("POST", { name: "Dragões", format: "EDH" })),
    );
    expect([status, deck]).toEqual([
      201,
      { id: expect.any(String), name: "Dragões", format: "commander" },
    ]);
    expect(await answer(await getDecks(request("GET")))).toMatchObject([200, [{ id: deck.id }]]);

    const patch = async (body: unknown, id = deck.id) =>
      answer(await patchDeck(request("PATCH", body), context(id)));
    expect(await patch({ format: "modern" })).toEqual([200, { ...deck, format: "modern" }]);
    expect(await patch({ name: "" })).toEqual([400, { code: "INVALID_INPUT" }]);
    expect(await patch({ name: "x" }, "x")).toEqual([404, { code: "DECK_NOT_FOUND" }]);

    const remove = async () => answer(await deleteDeck(request("DELETE"), context(deck.id)));
    expect(await remove()).toEqual([200, { removed: true }]);
    expect(await remove()).toEqual([404, { code: "DECK_NOT_FOUND" }]);
  });

  it("recusam nome ou formato vazio, longo ou ausente", async () => {
    const valid = { name: "Deck", format: "modern" };
    for (const changes of [
      { name: " " },
      { name: "a".repeat(61) },
      { name: undefined },
      { format: " \u200b " },
      { format: "a".repeat(41) },
      { format: undefined },
    ]) {
      const response = await postDeck(request("POST", { ...valid, ...changes }));
      expect(await answer(response)).toEqual([400, { code: "INVALID_INPUT" }]);
    }
    expect(await listDecks(session.userId)).toEqual([]);
  });

  it("adicionam, ajustam e retiram cartas", async () => {
    const item = await giveItem(session.userId, 1);
    const { id } = await createDeck(session.userId, { name: "Deck", format: "commander" });
    const place = (itemId = item) => ({ params: Promise.resolve({ id, itemId }) });
    const post = async (body: unknown) =>
      answer(await postCard(request("POST", body), context(id)));
    const patch = async (body: unknown, itemId = item) =>
      answer(await patchCard(request("PATCH", body), place(itemId)));
    const remove = async (query: string, itemId = item) => {
      const url = new URL(`/api/decks/x/cartas/y${query}`, process.env.BETTER_AUTH_URL);
      const { cookie } = session;
      return answer(
        await deleteCard(
          new Request(url, { method: "DELETE", headers: { cookie } }),
          place(itemId),
        ),
      );
    };
    const invalid = [400, { code: "INVALID_INPUT" }];

    expect(await post({ itemId: item, quantity: 1, board: "main" })).toEqual([
      201,
      { quantity: 1, shortage: null },
    ]);
    for (const changes of [
      { quantity: 0 },
      { quantity: 1.5 },
      { quantity: 10_000 },
      { board: "x" },
    ]) {
      expect(await post({ itemId: item, quantity: 1, board: "main", ...changes })).toEqual(invalid);
    }
    expect(await patch({ board: "main", quantity: 2 })).toMatchObject([
      200,
      { shortage: { owned: 1, allocated: 2 } },
    ]);
    for (const body of [
      { board: "main", quantity: 0 },
      { board: "main", move: 0 },
      { board: "main" },
      { quantity: 1 },
      // Cada pedido muda uma coisa só.
      { board: "main", quantity: 1, commander: true },
    ]) {
      expect(await patch(body)).toEqual(invalid);
    }
    expect(await patch({ board: "main", quantity: 1 }, "x")).toEqual([
      404,
      { code: "CARD_NOT_IN_DECK" },
    ]);
    expect(await allocationsOf(id)).toMatchObject([{ quantity: 2, commander: false }]);

    expect(await remove("")).toEqual(invalid);
    expect(await remove("?parte=main")).toEqual([200, { removed: true }]);
    expect(await remove("?parte=main")).toEqual([404, { code: "CARD_NOT_IN_DECK" }]);
  });

  it("exigem sessão", async () => {
    const place = { params: Promise.resolve({ id: nobody, itemId: nobody }) };
    const responses = [
      await postCard(request("POST", {}, ""), context(nobody)),
      await patchCard(request("PATCH", {}, ""), place),
      await deleteCard(request("DELETE", undefined, ""), place),
      await getDecks(request("GET", undefined, "")),
      await postDeck(request("POST", {}, "")),
      await patchDeck(request("PATCH", {}, ""), context(nobody)),
      await deleteDeck(request("DELETE", undefined, ""), context(nobody)),
    ];
    expect(responses.map(({ status }) => status)).toEqual(Array(7).fill(401));
  });
});
