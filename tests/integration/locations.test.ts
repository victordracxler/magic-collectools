import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { DELETE, PATCH } from "@/app/api/locais/[id]/route";
import { GET, POST } from "@/app/api/locais/route";
import { addItem } from "@/server/collection/items";
import {
  createLocation,
  listLocations,
  removeLocation,
  renameLocation,
} from "@/server/collection/locations";
import { getDb } from "@/server/db";

import { clearCards, newCard, newDeck, newUser } from "../support/collection";
import { newSession } from "../support/session";

let userId: string;
let cardId: string;

beforeEach(async () => {
  await clearCards();
  userId = await newUser();
  cardId = (await newCard()).id;
});
afterAll(clearCards);

const add = (changes: object = {}) =>
  addItem(userId, { cardId, quantity: 1, finish: "nonfoil", language: "en", ...changes });
const names = async (owner: string) => (await listLocations(owner)).map(({ name }) => name);

describe("locais de guarda", () => {
  it("lista em ordem alfabética, com a quantidade de itens de cada um", async () => {
    const box = await createLocation(userId, "caixa");
    await createLocation(userId, "Álbum");
    await add({ locationId: box.id });
    await add({ locationId: box.id, finish: "foil" });

    expect(await listLocations(userId)).toEqual([
      expect.objectContaining({ name: "Álbum", itemCount: 0 }),
      { id: box.id, name: "caixa", itemCount: 2 },
    ]);
  });

  it("trata como o mesmo local nomes que só diferem em acento, caixa ou espaços", async () => {
    const existing = { code: "LOCATION_EXISTS", status: 409 };
    await createLocation(userId, "  Pasta   azul ");
    expect(await names(userId)).toEqual(["Pasta azul"]);

    await expect(createLocation(userId, "pastá Azul ")).rejects.toMatchObject(existing);
    const other = await createLocation(userId, "Caixa");
    await expect(renameLocation(userId, other.id, "PASTA AZUL")).rejects.toMatchObject(existing);
    expect(await names(userId)).toEqual(["Caixa", "Pasta azul"]);
  });

  it("ignora caracteres invisíveis e distingue nomes feitos só de símbolos", async () => {
    await createLocation(userId, "Pasta");
    await expect(createLocation(userId, "Pasta\u200b")).rejects.toMatchObject({
      code: "LOCATION_EXISTS",
    });

    await createLocation(userId, "^");
    await createLocation(userId, "´");
    await createLocation(userId, "👨‍👩‍👧");
    expect(await names(userId)).toEqual(expect.arrayContaining(["Pasta", "^", "´", "👨‍👩‍👧"]));
  });

  it("duas contas podem ter locais de mesmo nome, e uma não alcança o da outra", async () => {
    const other = await newUser();
    const theirs = await createLocation(other, "Pasta");
    await createLocation(userId, "Pasta");
    const missing = { code: "LOCATION_NOT_FOUND", status: 404 };

    await expect(renameLocation(userId, theirs.id, "Minha")).rejects.toMatchObject(missing);
    await expect(removeLocation(userId, theirs.id)).rejects.toMatchObject(missing);
    expect(await names(other)).toEqual(["Pasta"]);
    expect(await names(userId)).toEqual(["Pasta"]);
  });

  it("renomear vale para todos os itens, inclusive ao mudar só a grafia", async () => {
    const { id } = await createLocation(userId, "pasta");
    await add({ locationId: id });

    await renameLocation(userId, id, "Pasta");

    const [item] = await getDb().collectionItem.findMany({
      where: { userId },
      include: { location: true },
    });
    expect(item?.location?.name).toBe("Pasta");
  });

  it("excluir mantém os itens, sem local, e junta os que ficarem iguais", async () => {
    const { id: locationId } = await createLocation(userId, "Caixa");
    const loose = await add({ quantity: 2 });
    const twin = await add({ quantity: 3, locationId });
    const alone = await add({ quantity: 1, locationId, finish: "foil" });
    // Iguais ao item do local, menos na conta ou no idioma: não podem entrar na soma.
    const other = await newUser();
    const theirs = await addItem(other, {
      cardId,
      quantity: 9,
      finish: "nonfoil",
      language: "en",
    });
    const portuguese = await add({ quantity: 8, language: "pt" });
    const deck = await newDeck(userId, "Elfos", { [loose.id]: 1, [twin.id]: 2, [alone.id]: 1 });

    await removeLocation(userId, locationId);

    expect(await names(userId)).toEqual([]);
    const items = await getDb().collectionItem.findMany({
      where: { userId },
      orderBy: { quantity: "desc" },
      include: { allocations: true },
    });
    expect(await getDb().collectionItem.findMany({ where: { userId: other } })).toMatchObject([
      { id: theirs.id, quantity: 9 },
    ]);
    expect(items).toMatchObject([
      { id: portuguese.id, quantity: 8 },
      { id: loose.id, quantity: 5, locationId: null },
      { id: alone.id, quantity: 1, locationId: null },
    ]);
    const main = { deckId: deck.id, board: "main", commander: false };
    expect(items.map(({ allocations }) => allocations)).toEqual([
      [],
      [{ ...main, itemId: loose.id, quantity: 3 }],
      [{ ...main, itemId: alone.id, quantity: 1 }],
    ]);
  });

  it("excluir enquanto uma carta entra no local não perde a carta", async () => {
    const { id: locationId } = await createLocation(userId, "Caixa");
    await add();

    const [added] = await Promise.allSettled([
      add({ locationId }),
      removeLocation(userId, locationId),
    ]);

    const total = await getDb().collectionItem.aggregate({
      where: { userId },
      _sum: { quantity: true },
    });
    expect(total._sum.quantity).toBe(added.status === "fulfilled" ? 2 : 1);
    if (added.status === "rejected") {
      expect(added.reason).toMatchObject({ code: "LOCATION_NOT_FOUND" });
    }
  });
});

describe("rotas de locais", () => {
  let cookie: string;

  beforeAll(async () => {
    ({ cookie } = await newSession());
  });

  const request = (method: string, body?: unknown, headers: Record<string, string> = { cookie }) =>
    new Request(new URL("/api/locais", process.env.BETTER_AUTH_URL), {
      method,
      headers,
      body: JSON.stringify(body),
    });
  const answer = async (response: Response) => [response.status, await response.json()];
  const context = (id: string) => ({ params: Promise.resolve({ id }) });

  it("criam, listam, renomeiam e excluem", async () => {
    const [status, { id }] = await answer(await POST(request("POST", { name: "Pasta" })));
    expect(status).toBe(201);
    expect(await answer(await POST(request("POST", { name: "PASTA" })))).toEqual([
      409,
      { code: "LOCATION_EXISTS" },
    ]);

    expect(await answer(await PATCH(request("PATCH", { name: "Caixa" }), context(id)))).toEqual([
      200,
      { id, name: "Caixa" },
    ]);
    expect(await answer(await GET(request("GET")))).toEqual([
      200,
      [{ id, name: "Caixa", itemCount: 0 }],
    ]);
    expect(await answer(await DELETE(request("DELETE"), context(id)))).toEqual([
      200,
      { removed: true },
    ]);
    expect(await answer(await DELETE(request("DELETE"), context("x")))).toEqual([
      404,
      { code: "LOCATION_NOT_FOUND" },
    ]);
  });

  it("recusam nome vazio, longo demais ou que não é texto", async () => {
    for (const name of ["", "   ", "\0", "\u200b", "a".repeat(61), 5, undefined]) {
      expect(await answer(await POST(request("POST", { name })))).toEqual([
        400,
        { code: "INVALID_INPUT" },
      ]);
    }
    const [status] = await answer(await POST(request("POST", { name: ` ${"a".repeat(60)} ` })));
    expect(status).toBe(201);
  });

  it("exigem sessão", async () => {
    const id = randomUUID();
    const responses = [
      await GET(request("GET", undefined, {})),
      await POST(request("POST", { name: "x" }, {})),
      await PATCH(request("PATCH", { name: "x" }, {}), context(id)),
      await DELETE(request("DELETE", undefined, {}), context(id)),
    ];

    expect(responses.map(({ status }) => status)).toEqual([401, 401, 401, 401]);
  });
});
