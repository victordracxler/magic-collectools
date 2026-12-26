import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { DELETE, PATCH } from "@/app/api/colecao/itens/[id]/route";
import { GET as getCollection } from "@/app/api/colecao/route";
import { POST } from "@/app/api/colecao/itens/route";
import { addItem, listItems, removeItem, updateItem } from "@/server/collection/items";
import { createLocation } from "@/server/collection/locations";
import { getDb } from "@/server/db";

import { clearCards, newCard, newDeck, newUser } from "../support/collection";
import { newSession } from "../support/session";

let userId: string;

beforeEach(async () => {
  await clearCards();
  userId = await newUser();
});
afterAll(clearCards);

describe("tabelas da coleção", () => {
  const attributes = { finish: "nonfoil", condition: "NM", language: "pt", quantity: 1 };

  it("recusam dois itens iguais, mesmo sem local de guarda", async () => {
    const { id: cardId } = await newCard();
    const item = { ...attributes, userId, cardId };
    await getDb().collectionItem.create({ data: item });

    await expect(getDb().collectionItem.create({ data: item })).rejects.toThrow(/Unique/);
    await getDb().collectionItem.create({ data: { ...item, condition: "SP" } });
  });

  it("recusam quantidade zero ou negativa, no item e na alocação", async () => {
    const { id: cardId } = await newCard();
    const item = { ...attributes, userId, cardId };

    for (const quantity of [0, -1]) {
      await expect(getDb().collectionItem.create({ data: { ...item, quantity } })).rejects.toThrow(
        /quantity/,
      );
    }
    const { id } = await getDb().collectionItem.create({ data: item });
    await expect(newDeck(userId, "Deck", { [id]: 0 })).rejects.toThrow(/quantity/);
  });

  it("recusam dois decks de mesmo nome na conta, mas não em contas diferentes", async () => {
    await newDeck(userId, "Dragões", {});

    await expect(newDeck(userId, "dragoes", {})).rejects.toThrow(/Unique/);
    await newDeck(await newUser(), "Dragões", {});
  });

  it("recusam parte desconhecida do deck e comandante no sideboard", async () => {
    const { id: cardId } = await newCard();
    const { id: itemId } = await getDb().collectionItem.create({
      data: { ...attributes, userId, cardId },
    });
    const { id: deckId } = await newDeck(userId, "Deck", {});
    const allocate = (data: { board: string; commander?: boolean }) =>
      getDb().allocation.create({ data: { deckId, itemId, quantity: 1, ...data } });

    await expect(allocate({ board: "maybe" })).rejects.toThrow(/board/);
    await expect(allocate({ board: "side", commander: true })).rejects.toThrow(/commander/);
    await allocate({ board: "main", commander: true });
    await allocate({ board: "side" });
    await expect(allocate({ board: "side" })).rejects.toThrow(/Unique/);
  });

  it("apagam a alocação junto com o item ou o deck, e tudo junto com a conta", async () => {
    const { id: cardId } = await newCard();
    const location = await getDb().location.create({
      data: { userId, name: "Pasta", nameKey: "pasta" },
    });
    const create = (condition: string) =>
      getDb().collectionItem.create({
        data: { ...attributes, condition, userId, cardId, locationId: location.id },
      });
    const [first, second] = [await create("NM"), await create("SP")];
    const deck = await newDeck(userId, "Deck", { [first.id]: 1, [second.id]: 1 });

    await getDb().collectionItem.delete({ where: { id: first.id } });
    expect(await getDb().allocation.count({ where: { deckId: deck.id } })).toBe(1);
    await getDb().deck.delete({ where: { id: deck.id } });
    expect(await getDb().allocation.count({ where: { itemId: second.id } })).toBe(0);
    expect(await getDb().collectionItem.count({ where: { userId } })).toBe(1);

    await getDb().user.delete({ where: { id: userId } });
    expect(await getDb().collectionItem.count({ where: { userId } })).toBe(0);
    expect(await getDb().location.count({ where: { userId } })).toBe(0);
  });

  it("não têm nenhuma coluna de preço (CA-COL-03)", async () => {
    const columns = await getDb().$queryRaw<{ column_name: string }[]>`
      SELECT column_name FROM information_schema.columns
      WHERE table_name IN ('collection_item', 'allocation', 'deck', 'location')`;

    expect(columns.length).toBeGreaterThan(10);
    for (const { column_name } of columns) {
      expect(column_name).not.toMatch(/price|cost|paid|value|preco|valor/i);
    }
  });
});

const itemsOf = (owner: string) =>
  getDb().collectionItem.findMany({ where: { userId: owner }, orderBy: { createdAt: "asc" } });
const nobody = randomUUID();

describe("adicionar itens", () => {
  let cardId: string;
  const input = () => ({ cardId, quantity: 1, finish: "nonfoil" as const, language: "en" });

  beforeEach(async () => {
    cardId = (await newCard()).id;
  });

  it("guarda todos os atributos, com Near Mint quando a condição não é informada", async () => {
    const location = await createLocation(userId, "Pasta azul");
    const { id, quantity } = await addItem(userId, {
      ...input(),
      quantity: 3,
      finish: "foil",
      language: "pt",
      locationId: location.id,
    });

    expect(quantity).toBe(3);
    expect(await itemsOf(userId)).toMatchObject([
      {
        id,
        cardId,
        quantity: 3,
        finish: "foil",
        condition: "NM",
        language: "pt",
        locationId: location.id,
      },
    ]);
  });

  it("soma ao item idêntico e separa o que difere em qualquer atributo", async () => {
    const { id: locationId } = await createLocation(userId, "Caixa");
    const first = await addItem(userId, { ...input(), quantity: 2 });

    expect(await addItem(userId, input())).toEqual({ id: first.id, quantity: 3 });
    await addItem(userId, { ...input(), finish: "foil" });
    await addItem(userId, { ...input(), condition: "SP" });
    await addItem(userId, { ...input(), language: "pt" });
    await addItem(userId, { ...input(), locationId });

    expect((await itemsOf(userId)).map(({ quantity }) => quantity)).toEqual([3, 1, 1, 1, 1]);
  });

  it("soma dez adições simultâneas em um só item", async () => {
    await Promise.all(Array.from({ length: 10 }, () => addItem(userId, input())));

    expect(await itemsOf(userId)).toMatchObject([{ quantity: 10 }]);
  });

  it("não mistura itens de contas diferentes", async () => {
    const other = await newUser();
    await addItem(userId, input());
    await addItem(other, input());

    expect(await itemsOf(userId)).toMatchObject([{ quantity: 1 }]);
    expect(await itemsOf(other)).toMatchObject([{ quantity: 1 }]);
  });

  it("usa a impressão em inglês como base, seja qual for a carta informada", async () => {
    const portuguese = await newCard({ lang: "pt", printedName: "Raio" });
    await addItem(userId, { ...input(), cardId: portuguese.id, language: "pt" });
    await addItem(userId, { ...input(), language: "pt" });

    expect(await itemsOf(userId)).toMatchObject([{ cardId, quantity: 2 }]);
  });

  it("recusa acabamento que a impressão não tem", async () => {
    await expect(addItem(userId, { ...input(), finish: "etched" })).rejects.toMatchObject({
      code: "FINISH_UNAVAILABLE",
      status: 400,
    });
  });

  it("aceita um idioma raro só na impressão que existe nele", async () => {
    const phyrexian = await newCard({ lang: "ph", collectorNumber: "500" });
    await addItem(userId, { ...input(), cardId: phyrexian.id, language: "ph" });

    expect(await itemsOf(userId)).toMatchObject([{ cardId: phyrexian.id, language: "ph" }]);
    await expect(addItem(userId, { ...input(), language: "ph" })).rejects.toMatchObject({
      code: "LANGUAGE_UNAVAILABLE",
      status: 400,
    });
  });

  it("recusa carta que não existe e local inexistente ou de outra conta", async () => {
    await expect(addItem(userId, { ...input(), cardId: nobody })).rejects.toMatchObject({
      code: "CARD_NOT_FOUND",
      status: 404,
    });
    const theirs = await createLocation(await newUser(), "Pasta");
    for (const locationId of [nobody, theirs.id]) {
      await expect(addItem(userId, { ...input(), locationId })).rejects.toMatchObject({
        code: "LOCATION_NOT_FOUND",
        status: 404,
      });
    }
    expect(await itemsOf(userId)).toEqual([]);
  });
});

describe("editar itens", () => {
  let cardId: string;
  const add = (changes: object = {}) =>
    addItem(userId, { cardId, quantity: 1, finish: "nonfoil", language: "en", ...changes });

  beforeEach(async () => {
    cardId = (await newCard()).id;
  });

  it("CA-COL-01: reduzir abaixo do alocado salva e devolve os decks afetados", async () => {
    const { id } = await add({ quantity: 3 });
    await newDeck(userId, "World Shaper", { [id]: 2 });

    expect(await updateItem(userId, id, { quantity: 2 })).toMatchObject({ overAllocated: [] });
    expect(await updateItem(userId, id, { quantity: 1 })).toEqual({
      id,
      merged: false,
      overAllocated: [{ deck: "World Shaper", quantity: 2 }],
    });
    expect(await itemsOf(userId)).toMatchObject([{ quantity: 1 }]);
  });

  it("soma as alocações de vários decks para avisar", async () => {
    const { id } = await add({ quantity: 3 });
    await newDeck(userId, "Zumbis", { [id]: 1 });
    await newDeck(userId, "Elfos", { [id]: 2 });

    expect((await updateItem(userId, id, { quantity: 2 })).overAllocated).toEqual([
      { deck: "Elfos", quantity: 2 },
      { deck: "Zumbis", quantity: 1 },
    ]);
  });

  it("cita uma vez o deck que tem a carta nas principais e no sideboard", async () => {
    const { id } = await add({ quantity: 3 });
    await newDeck(userId, "Elfos", { [id]: 2 }, { side: { [id]: 1 } });

    expect((await updateItem(userId, id, { quantity: 3 })).overAllocated).toEqual([]);
    expect((await updateItem(userId, id, { quantity: 2 })).overAllocated).toEqual([
      { deck: "Elfos", quantity: 3 },
    ]);
  });

  it("muda só o que foi enviado, e tira do local com null", async () => {
    const { id: locationId } = await createLocation(userId, "Caixa");
    const { id } = await add({ condition: "HP", quantity: 2, locationId });

    await updateItem(userId, id, { language: "pt" });
    expect(await itemsOf(userId)).toMatchObject([
      { id, condition: "HP", quantity: 2, language: "pt", locationId },
    ]);
    await updateItem(userId, id, { locationId: null });
    expect(await itemsOf(userId)).toMatchObject([{ id, locationId: null }]);
  });

  it("muda a edição, conferindo o acabamento e a impressão de base", async () => {
    const { id } = await add({ finish: "foil" });
    const english = await newCard({ setCode: "clu", finishes: ["nonfoil"] });
    const portuguese = await newCard({ setCode: "clu", lang: "pt", finishes: ["nonfoil"] });

    await expect(updateItem(userId, id, { cardId: portuguese.id })).rejects.toMatchObject({
      code: "FINISH_UNAVAILABLE",
    });
    await updateItem(userId, id, { cardId: portuguese.id, finish: "nonfoil" });
    expect(await itemsOf(userId)).toMatchObject([{ id, cardId: english.id, finish: "nonfoil" }]);
  });

  it("junta com o item que ficou idêntico, somando quantidades e alocações", async () => {
    const kept = await add({ quantity: 2 });
    const edited = await add({ quantity: 1, condition: "SP" });
    const shared = await newDeck(userId, "Os dois", { [kept.id]: 1, [edited.id]: 1 });
    const single = await newDeck(userId, "Só o editado", { [edited.id]: 1 });

    expect(await updateItem(userId, edited.id, { condition: "NM" })).toEqual({
      id: kept.id,
      merged: true,
      overAllocated: [],
    });

    expect(await itemsOf(userId)).toMatchObject([{ id: kept.id, quantity: 3 }]);
    const allocations = await getDb().allocation.findMany({ where: { itemId: kept.id } });
    expect(new Map(allocations.map((one) => [one.deckId, one.quantity]))).toEqual(
      new Map([
        [shared.id, 2],
        [single.id, 1],
      ]),
    );
  });

  it("ao juntar, soma cada parte do deck em separado e mantém o comandante", async () => {
    const kept = await add();
    const edited = await add({ condition: "SP" });
    const { id: deckId } = await newDeck(
      userId,
      "Deck",
      { [kept.id]: 1, [edited.id]: 2 },
      { side: { [kept.id]: 3, [edited.id]: 4 }, commanders: [edited.id] },
    );

    await updateItem(userId, edited.id, { condition: "NM" });

    const allocations = await getDb().allocation.findMany({
      where: { deckId },
      orderBy: { board: "asc" },
    });
    expect(allocations).toEqual([
      { deckId, itemId: kept.id, board: "main", quantity: 3, commander: true },
      { deckId, itemId: kept.id, board: "side", quantity: 7, commander: false },
    ]);
  });

  it("ao juntar, não toca em itens iguais de outra conta nem de outro idioma", async () => {
    const other = await newUser();
    const theirs = await addItem(other, {
      cardId,
      quantity: 7,
      finish: "nonfoil",
      language: "en",
    });
    const portuguese = await add({ quantity: 5, language: "pt" });
    const { id } = await add({ condition: "SP" });

    expect(await updateItem(userId, id, { condition: "NM" })).toMatchObject({ id, merged: false });
    expect(await itemsOf(other)).toMatchObject([{ id: theirs.id, quantity: 7 }]);
    expect(await itemsOf(userId)).toMatchObject([
      { id: portuguese.id, quantity: 5 },
      { id, quantity: 1 },
    ]);
  });

  it("muda o idioma mesmo que a impressão tenha perdido o acabamento do item", async () => {
    const { id } = await add({ finish: "foil" });
    await getDb().card.update({ where: { id: cardId }, data: { finishes: ["nonfoil"] } });

    await updateItem(userId, id, { cardId, language: "pt" });

    expect(await itemsOf(userId)).toMatchObject([{ finish: "foil", language: "pt" }]);
  });

  it("aguenta edições simultâneas que igualam os mesmos itens", async () => {
    const [first, second, third] = [
      await add(),
      await add({ condition: "SP" }),
      await add({ condition: "MP" }),
    ];

    const results = await Promise.allSettled([
      updateItem(userId, first.id, { condition: "D" }),
      updateItem(userId, second.id, { condition: "D" }),
      updateItem(userId, third.id, { condition: "D" }),
      add({ condition: "D" }),
    ]);

    expect(results.map(({ status }) => status)).toEqual(Array(4).fill("fulfilled"));
    expect(await itemsOf(userId)).toMatchObject([{ condition: "D", quantity: 4 }]);
  });

  it("não alcança o item nem o local de outra conta", async () => {
    const { id } = await add();
    const other = await newUser();
    const theirs = await createLocation(other, "Pasta");

    await expect(updateItem(other, id, { quantity: 9 })).rejects.toMatchObject({
      code: "ITEM_NOT_FOUND",
      status: 404,
    });
    await expect(updateItem(userId, id, { locationId: theirs.id })).rejects.toMatchObject({
      code: "LOCATION_NOT_FOUND",
    });
    expect(await itemsOf(userId)).toMatchObject([{ quantity: 1, locationId: null }]);
  });
});

describe("quando a impressão de base muda no Scryfall", () => {
  const add = (cardId: string, changes: object = {}) =>
    addItem(userId, { cardId, quantity: 1, finish: "nonfoil", language: "en", ...changes });
  const replace = async (id: string) => {
    await getDb().card.update({ where: { id }, data: { replaced: true } });
    return newCard();
  };

  it("adicionar soma às cópias que já existiam, sem perder nenhuma", async () => {
    const first = await newCard();
    await add(first.id, { quantity: 2 });
    const foil = await add(first.id, { finish: "foil" });
    const second = await replace(first.id);
    // Item gravado antes de a base mudar de novo: dois registros antigos para a mesma impressão.
    await getDb().collectionItem.create({
      data: {
        userId,
        cardId: second.id,
        quantity: 3,
        finish: "nonfoil",
        condition: "NM",
        language: "en",
      },
    });
    const third = await replace(second.id);

    await add(third.id, { quantity: 4 });

    const items = await itemsOf(userId);
    expect(items.map((item) => [item.cardId, item.finish, item.quantity]).sort()).toEqual([
      [third.id, "foil", 1],
      [third.id, "nonfoil", 9],
    ]);
    expect(items.map(({ id }) => id)).toContain(foil.id);
  });

  it("editar junta as cópias que ficaram idênticas", async () => {
    const first = await newCard();
    const old = await add(first.id);
    const second = await replace(first.id);
    const recent = await getDb().collectionItem.create({
      data: {
        userId,
        cardId: second.id,
        quantity: 2,
        finish: "nonfoil",
        condition: "SP",
        language: "en",
      },
    });

    expect(await updateItem(userId, old.id, { condition: "SP" })).toMatchObject({
      id: recent.id,
      merged: true,
    });
    expect(await itemsOf(userId)).toMatchObject([{ id: recent.id, quantity: 3 }]);
  });

  it("passa a usar a carta em inglês quando ela surge depois", async () => {
    const japanese = await newCard({ lang: "ja" });
    await add(japanese.id, { language: "ja" });
    const english = await newCard();

    await add(japanese.id, { language: "ja" });

    expect(await itemsOf(userId)).toMatchObject([{ cardId: english.id, quantity: 2 }]);
  });
});

describe("remover itens", () => {
  let id: string;

  beforeEach(async () => {
    const { id: cardId } = await newCard();
    ({ id } = await addItem(userId, { cardId, quantity: 2, finish: "foil", language: "en" }));
  });

  it("sem alocação, remove direto", async () => {
    expect(await removeItem(userId, id, { confirmed: false })).toEqual({ removed: true });
    expect(await itemsOf(userId)).toEqual([]);
  });

  it("com alocação, só remove depois de confirmar, e os decks continuam", async () => {
    await newDeck(userId, "Zumbis", { [id]: 1 });
    await newDeck(userId, "Elfos", { [id]: 1 });

    expect(await removeItem(userId, id, { confirmed: false })).toEqual({
      removed: false,
      decks: ["Elfos", "Zumbis"],
    });
    expect(await itemsOf(userId)).toHaveLength(1);

    expect(await removeItem(userId, id, { confirmed: true })).toEqual({ removed: true });
    expect(await itemsOf(userId)).toEqual([]);
    expect(await getDb().allocation.count({ where: { itemId: id } })).toBe(0);
    // A carta continua nos dois decks, como de fora da coleção (REQ-COL-05).
    expect(await getDb().outsideCard.findMany({ where: { deck: { userId } } })).toMatchObject([
      { quantity: 1 },
      { quantity: 1 },
    ]);
  });

  it("cita uma vez o deck que tem a carta nas duas partes", async () => {
    await newDeck(userId, "Elfos", { [id]: 1 }, { side: { [id]: 1 } });

    expect(await removeItem(userId, id, { confirmed: false })).toMatchObject({ decks: ["Elfos"] });
  });

  it("não alcança o item de outra conta", async () => {
    await expect(removeItem(await newUser(), id, { confirmed: true })).rejects.toMatchObject({
      code: "ITEM_NOT_FOUND",
    });
    expect(await itemsOf(userId)).toHaveLength(1);
  });
});

describe("rotas de itens", () => {
  let session: Awaited<ReturnType<typeof newSession>>;
  let cardId: string;

  beforeAll(async () => {
    session = await newSession();
  });
  beforeEach(async () => {
    cardId = (await newCard()).id;
  });

  const request = (method: string, path: string, body?: unknown, cookie = session.cookie) =>
    new Request(new URL(`/api/colecao/itens${path}`, process.env.BETTER_AUTH_URL), {
      method,
      headers: { cookie, "content-type": "application/json" },
      body: typeof body === "string" ? body : JSON.stringify(body),
    });
  const answer = async (response: Response) => [response.status, await response.json()];
  const context = (id: string) => ({ params: Promise.resolve({ id }) });
  const post = async (body: unknown) => answer(await POST(request("POST", "", body)));
  const patch = async (id: string, body: unknown) =>
    answer(await PATCH(request("PATCH", `/${id}`, body), context(id)));
  const remove = async (id: string, query = "") =>
    answer(await DELETE(request("DELETE", `/${id}${query}`), context(id)));
  const item = () => ({ cardId, quantity: 2, finish: "nonfoil", language: "en" });

  it("adicionam, editam e removem", async () => {
    const [status, { id }] = await post(item());
    expect(status).toBe(201);

    expect(await patch(id, { quantity: 5 })).toEqual([
      200,
      { id, merged: false, overAllocated: [] },
    ]);
    expect(await itemsOf(session.userId)).toMatchObject([{ quantity: 5, condition: "NM" }]);

    await newDeck(session.userId, "Elfos", { [id]: 1 });
    expect(await remove(id)).toEqual([409, { code: "HAS_ALLOCATIONS", decks: ["Elfos"] }]);
    expect(await remove(id, "?confirmado=1")).toEqual([200, { removed: true }]);
    expect(await remove(id, "?confirmado=1")).toEqual([404, { code: "ITEM_NOT_FOUND" }]);
  });

  it("recusam dados inválidos sem mudar nada", async () => {
    const invalid = [
      { quantity: 0 },
      { quantity: -1 },
      { quantity: 1.5 },
      { quantity: 10_000 },
      { quantity: "2" },
      { finish: "brilhante" },
      { condition: "nova" },
      { language: "" },
      { cardId: "x" },
      { locationId: "x" },
    ];
    for (const changes of invalid) {
      expect(await post({ ...item(), ...changes })).toEqual([400, { code: "INVALID_INPUT" }]);
    }
    expect(await post("{")).toEqual([400, { code: "INVALID_INPUT" }]);
    expect(await itemsOf(session.userId)).toEqual([]);

    const [, { id }] = await post({ ...item(), condition: "HP" });
    for (const changes of invalid) {
      expect(await patch(id, changes)).toEqual([400, { code: "INVALID_INPUT" }]);
    }
    expect(await patch(id, {})).toMatchObject([200, { id }]);
    expect(await itemsOf(session.userId)).toMatchObject([{ quantity: 2, condition: "HP" }]);
    expect(await patch("x", { quantity: 1 })).toEqual([404, { code: "ITEM_NOT_FOUND" }]);
  });

  it("não aceitam um dono enviado pelo cliente", async () => {
    await post({ ...item(), userId });

    expect(await itemsOf(userId)).toEqual([]);
    expect(await itemsOf(session.userId)).toHaveLength(1);
  });

  it("exigem sessão", async () => {
    const id = nobody;
    const responses = [
      await POST(request("POST", "", item(), "")),
      await PATCH(request("PATCH", `/${id}`, {}, ""), context(id)),
      await DELETE(request("DELETE", `/${id}`, undefined, ""), context(id)),
    ];

    expect(responses.map(({ status }) => status)).toEqual([401, 401, 401]);
  });
});

describe("coleção completa", () => {
  const url = (name: string) => `https://cards.scryfall.io/normal/front/${name}.jpg`;
  const add = (cardId: string, changes: object = {}) =>
    addItem(userId, { cardId, quantity: 1, finish: "nonfoil", language: "pt", ...changes });

  it("traz os dados do idioma da cópia e, sem imagem nele, a imagem em inglês", async () => {
    const english = await newCard({
      imageUrl: url("en"),
      typeLine: "Instant",
      colors: ["R"],
      manaValue: 1,
      legalities: {},
      colorIdentity: ["R"],
    });
    const portuguese = await newCard({ lang: "pt", printedName: "Raio" });
    const location = await createLocation(userId, "Pasta azul");
    const { id } = await add(english.id, { quantity: 4, locationId: location.id });
    await newDeck(userId, "Zumbis", { [id]: 1 });
    await newDeck(userId, "Elfos", { [id]: 2 }, { side: { [id]: 1 } });

    expect(await listItems(userId)).toEqual([
      {
        id,
        scryfallId: portuguese.id,
        oracleId: english.oracleId,
        name: "Lightning Bolt",
        printedName: "Raio",
        setCode: "2x2",
        setName: "Double Masters 2022",
        collectorNumber: "117",
        quantity: 4,
        finish: "nonfoil",
        condition: "NM",
        language: "pt",
        location: { id: location.id, name: "Pasta azul" },
        decks: [
          { name: "Elfos", quantity: 3 },
          { name: "Zumbis", quantity: 1 },
        ],
        imageUrl: url("en"),
        imageBackUrl: null,
        englishText: [],
        typeLine: "Instant",
        colors: ["R"],
        colorIdentity: ["R"],
        manaValue: 1,
        rarity: "uncommon",
        addedAt: expect.stringMatching(/^\d{4}-\d\d-\d\dT/),
      },
    ]);
  });

  it("diz que faltam os dados dos filtros enquanto a base não os tem (REQ-BUS-02)", async () => {
    await add((await newCard()).id);

    expect(await listItems(userId)).toMatchObject([
      { colors: null, colorIdentity: null, manaValue: null },
    ]);
  });

  it("usa a impressão de base se o idioma não existe no Scryfall, sem usar registro substituído", async () => {
    const base = await newCard();
    await newCard({ lang: "pt", printedName: "Antigo", imageUrl: url("antigo"), replaced: true });
    await newCard({ lang: "pt", printedName: "Outro número", collectorNumber: "118" });
    await add(base.id);

    expect(await listItems(userId)).toMatchObject([
      { scryfallId: base.id, printedName: null, language: "pt", imageUrl: null, location: null },
    ]);
  });

  it("traz o texto em inglês de cada face, seja qual for o idioma da cópia", async () => {
    const front = { name: "Delver of Secrets", text: "Look at the top card." };
    const back = { name: "Insectile Aberration", text: "Flying" };
    const { id } = await newCard({ faces: [{ ...front, manaCost: "{U}" }, back] });
    await newCard({ lang: "pt", printedName: "Raio", faces: [{ name: "Raio", text: "Voar" }] });
    await add(id);

    expect(await listItems(userId)).toMatchObject([
      { printedName: "Raio", englishText: [front, back] },
    ]);
  });

  it("sem a impressão em inglês, usa o texto da edição em inglês mais nova", async () => {
    const face = (text: string) => [{ name: "Lightning Bolt", text }];
    const { id } = await newCard({ lang: "ja", collectorNumber: "1" });
    const old = { collectorNumber: "2", releasedAt: new Date("1993-08-05") };
    await newCard({ ...old, faces: face("Texto antigo.") });
    await newCard({ collectorNumber: "3", faces: face("Texto atual.") });
    await newCard({
      collectorNumber: "4",
      releasedAt: new Date("2026-01-01"),
      faces: face("Substituído."),
      replaced: true,
    });
    await newCard({ oracleId: randomUUID(), collectorNumber: "5", faces: face("Outra carta.") });
    await add(id, { language: "ja" });

    expect(await listItems(userId)).toMatchObject([{ englishText: face("Texto atual.") }]);
  });

  it("não repete faces iguais nem traz face sem texto", async () => {
    const face = { name: "Lightning Bolt", text: "Deal 3 damage." };
    const { id } = await newCard({ faces: [face, face, { name: "Sem texto" }] });
    await add(id);

    expect(await listItems(userId)).toMatchObject([{ englishText: [face] }]);
  });

  it("é entregue pela API só ao dono, sem cache e sem falar em preço (CA-COL-03)", async () => {
    const { cookie, userId: owner } = await newSession();
    const dragon = { typeLine: "Creature — Dragon" };
    const { id: cardId } = await newCard(dragon);
    await newCard({
      ...dragon,
      lang: "pt",
      printedName: "Raio",
      faces: [{ name: "Raio", typeLine: "Criatura — Dragão" }],
    });
    // Um subtipo que não está na coleção não vai junto.
    await newCard({
      lang: "pt",
      printedName: "Elfo",
      collectorNumber: "118",
      typeLine: "Creature — Elf",
      faces: [{ name: "Elfo", typeLine: "Criatura — Elfo" }],
    });
    await getDb().cardSync.deleteMany();
    await getDb().cardSync.create({ data: { loadedAt: new Date() } });
    await add(cardId);
    const mine = await addItem(owner, { cardId, quantity: 1, finish: "foil", language: "en" });

    const response = await getCollection(
      new Request(new URL("/api/colecao", process.env.BETTER_AUTH_URL), { headers: { cookie } }),
    );

    expect(response.headers.get("cache-control")).toBe("no-store");
    const snapshot = await response.json();
    expect(snapshot).toMatchObject({ version: 4, userId: owner, cards: [{ id: mine.id }] });
    expect(snapshot.subtypeNames).toEqual({ Dragon: "Dragão" });
    expect(snapshot.cards).toHaveLength(1);
    // O valor de mana é o custo na carta, e não um preço.
    const keys = Object.keys(snapshot.cards[0]).filter((key) => key !== "manaValue");
    for (const key of [...Object.keys(snapshot), ...keys]) {
      expect(key).not.toMatch(/price|cost|paid|value|preco|valor/i);
    }
  });
});
