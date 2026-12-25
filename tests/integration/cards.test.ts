import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { GET as getPrintings } from "@/app/api/cartas/[oracleId]/impressoes/route";
import { GET as getCards } from "@/app/api/cartas/route";
import { listPrintings, searchCards } from "@/server/cards/search";
import { syncCards } from "@/server/cards/sync";
import { normalizeText } from "@/lib/search";
import { getDb } from "@/server/db";

import { clearCards, newDeck, newUser } from "../support/collection";
import { serveScryfall } from "../support/scryfall";
import scryfallCards from "../support/scryfall-cards.json";
import { newSession } from "../support/session";

const card = (id: string, changes: object = {}) => ({
  id: `00000000-0000-4000-8000-${id.padStart(12, "0")}`,
  oracleId: "00000000-0000-4000-9000-000000000001",
  lang: "pt",
  name: "Lightning Bolt",
  printedName: "Raio",
  setCode: "2x2",
  setName: "Double Masters 2022",
  collectorNumber: "117",
  releasedAt: new Date("2022-07-08"),
  rarity: "uncommon",
  finishes: ["nonfoil", "foil"],
  imageStatus: "highres_scan",
  search: "lightning bolt\nraio",
  ...changes,
});

beforeEach(async () => {
  await clearCards();
  await getDb().cardSync.deleteMany();
});

describe("tabela de cartas", () => {
  it("recusa duas cartas de mesma edição, número e idioma", async () => {
    await getDb().card.create({ data: card("1") });

    await expect(getDb().card.create({ data: card("2") })).rejects.toThrow(/Unique constraint/);
    await getDb().card.create({ data: card("3", { lang: "en" }) });
    expect(await getDb().card.count()).toBe(2);
  });

  it("deixa uma carta nova ocupar o lugar de uma que o Scryfall substituiu", async () => {
    await getDb().card.create({ data: card("1", { replaced: true }) });
    await getDb().card.create({ data: card("2") });

    expect(await getDb().card.count()).toBe(2);
  });
});

describe("sincronização da base de cartas", () => {
  const { comum, duasFaces, japones, digital } = scryfallCards;
  const monday = new Date("2026-12-21T12:00:00Z");
  const after = (days: number) => new Date(monday.getTime() + days * 24 * 60 * 60 * 1000);

  let scryfall: Awaited<ReturnType<typeof serveScryfall>>;
  const sync = (now = monday) => syncCards({ apiUrl: scryfall.url, now });
  const status = () => getDb().cardSync.findUniqueOrThrow({ where: { id: 1 } });

  beforeAll(async () => {
    scryfall = await serveScryfall();
  });
  afterAll(() => scryfall.close());
  beforeEach(() => {
    scryfall.state.downloads = 0;
    scryfall.state.cut = false;
    scryfall.state.beforeFile = async () => {};
    scryfall.publish([comum, duasFaces, japones, digital], "2026-12-21T10:00:00.000Z");
  });

  it("na primeira vez, grava as cartas de papel e registra a data do arquivo", async () => {
    expect(await sync()).toBe("loaded");

    expect(await getDb().card.count()).toBe(3);
    expect(await getDb().card.findUnique({ where: { id: comum.id } })).toMatchObject({
      printedName: "Aarakocra Furtivo",
      finishes: ["nonfoil", "foil"],
      releasedAt: new Date("2022-06-10"),
      faces: [expect.objectContaining({ text: comum.printed_text })],
      replaced: false,
    });
    expect(await getDb().card.findUnique({ where: { id: japones.id } })).toMatchObject({
      faces: null,
    });
    expect(await status()).toMatchObject({
      fileUpdatedAt: new Date("2026-12-21T10:00:00.000Z"),
      loadedAt: monday,
      lockedBy: null,
    });
  });

  it("não baixa de novo antes de 7 dias nem quando o arquivo é o mesmo", async () => {
    await sync();
    scryfall.publish([comum], "2026-12-22T10:00:00.000Z");
    expect(await sync(after(6))).toBe("current");

    scryfall.publish([comum], "2026-12-21T10:00:00.000Z");
    expect(await sync(after(8))).toBe("current");
    expect(scryfall.state.downloads).toBe(1);
  });

  it("depois de 7 dias, atualiza o que mudou e mantém a carta que saiu do arquivo", async () => {
    await sync();
    const changed = { ...comum, printed_text: "Texto corrigido." };
    scryfall.publish([changed, japones], "2026-12-28T10:00:00.000Z");

    expect(await sync(after(7))).toBe("loaded");

    expect(await getDb().card.count()).toBe(3);
    expect(await getDb().card.findUnique({ where: { id: comum.id } })).toMatchObject({
      faces: [expect.objectContaining({ text: "Texto corrigido." })],
    });
  });

  it("carrega de novo quando os campos guardados mudam", async () => {
    await sync();
    await getDb().cardSync.update({ where: { id: 1 }, data: { fieldsVersion: 0 } });

    expect(await sync(after(1))).toBe("loaded");
    expect(scryfall.state.downloads).toBe(2);
  });

  it("preenche a legalidade e a cor em uma base da versão anterior, sem mudar a coleção nem os decks", async () => {
    await sync();
    // Como a versão anterior do app deixou: sem os dois campos.
    await getDb().$executeRaw`UPDATE "card" SET "legalities" = NULL, "colorIdentity" = NULL`;
    await getDb().cardSync.update({ where: { id: 1 }, data: { fieldsVersion: 1 } });
    const userId = await newUser();
    const item = await getDb().collectionItem.create({
      data: {
        userId,
        cardId: comum.id,
        quantity: 2,
        finish: "foil",
        condition: "NM",
        language: "pt",
      },
    });
    const { id: deckId } = await newDeck(userId, "Deck", { [item.id]: 1 });

    expect(await sync(after(1))).toBe("loaded");

    const found = await getDb().card.findUnique({ where: { id: comum.id } });
    expect(found).toMatchObject({ colorIdentity: ["U"], legalities: { commander: "legal" } });
    expect(found!.legalities).not.toHaveProperty("brawl");
    expect(await getDb().collectionItem.findMany({ where: { userId } })).toEqual([item]);
    expect(await getDb().allocation.findMany({ where: { deckId } })).toMatchObject([
      { itemId: item.id, quantity: 1 },
    ]);
  });

  it("com o download cortado, não registra a carga, e a tentativa seguinte completa", async () => {
    scryfall.state.cut = true;
    await expect(sync()).rejects.toThrow();
    expect(await status()).toMatchObject({ loadedAt: null, lockedBy: null });

    scryfall.state.cut = false;
    expect(await sync()).toBe("loaded");
    expect(await getDb().card.count()).toBe(3);
  });

  it("grava em lotes e, se parar no meio, completa na tentativa seguinte", async () => {
    const many = Array.from({ length: 300 }, (_, i) => ({
      ...comum,
      id: randomUUID(),
      oracle_id: randomUUID(),
      collector_number: String(i),
    }));
    scryfall.publish(many, "2026-12-21T10:00:00.000Z");
    const syncInBatches = () => syncCards({ apiUrl: scryfall.url, now: monday, batchSize: 10 });

    scryfall.state.cut = true;
    await expect(syncInBatches()).rejects.toThrow();
    const saved = await getDb().card.count();
    expect(saved).toBeGreaterThan(0);
    expect(saved).toBeLessThan(300);
    expect((await status()).loadedAt).toBeNull();

    scryfall.state.cut = false;
    expect(await syncInBatches()).toBe("loaded");
    expect(await getDb().card.count()).toBe(300);
  });

  it("pula registros com defeito e registros repetidos, sem perder os outros", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const broken = { ...comum, id: randomUUID(), oracle_id: undefined };
    const incomplete = { ...comum, id: randomUUID(), set_name: undefined };
    const repeated = { ...comum, collector_number: "999" };
    scryfall.publish([broken, incomplete, comum, repeated, japones], "2026-12-21T10:00:00.000Z");

    expect(await sync()).toBe("loaded");

    expect(await getDb().card.count()).toBe(2);
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/^2 /));
    warn.mockRestore();
  });

  it("recusa um arquivo com muitos registros com defeito", async () => {
    const broken = Array.from({ length: 101 }, () => ({ id: randomUUID() }));
    scryfall.publish([comum, ...broken], "2026-12-21T10:00:00.000Z");

    await expect(sync()).rejects.toThrow(/formato/);
    expect((await status()).loadedAt).toBeNull();
  });

  it("para sem gravar se outra carga assumiu e já terminou", async () => {
    scryfall.state.beforeFile = async () => {
      const data = { lockedBy: null, lockedUntil: null, loadedAt: after(1) };
      await getDb().cardSync.update({ where: { id: 1 }, data });
    };

    await expect(sync()).rejects.toThrow(/outra carga/);
    expect(await getDb().card.count()).toBe(0);
    expect(await status()).toMatchObject({ loadedAt: after(1), fileUpdatedAt: null });
  });

  it("não desfaz a carga de uma versão mais nova do app", async () => {
    await sync();
    await getDb().cardSync.update({ where: { id: 1 }, data: { fieldsVersion: 99 } });

    expect(await sync(after(1))).toBe("current");
  });

  it("recusa um arquivo sem cartas", async () => {
    scryfall.publish([], "2026-12-21T10:00:00.000Z");

    await expect(sync()).rejects.toThrow(/sem cartas/);
    expect((await status()).loadedAt).toBeNull();
  });

  it("faz uma só carga quando duas começam juntas", async () => {
    const results = await Promise.all([sync(), sync()]);

    expect(results).toContain("loaded");
    expect(scryfall.state.downloads).toBe(1);
  });

  it("respeita a trava de outra carga e assume a que venceu", async () => {
    const lock = (seconds: number) => {
      const data = { lockedBy: "outra", lockedUntil: new Date(Date.now() + seconds * 1000) };
      return getDb().cardSync.upsert({ where: { id: 1 }, create: data, update: data });
    };
    await lock(60);
    expect(await sync()).toBe("busy");
    expect(await status()).toMatchObject({ lockedBy: "outra" });

    await lock(-1);
    expect(await sync()).toBe("loaded");
  });

  it("troca o registro de uma impressão sem parar a carga nem apagar o antigo", async () => {
    await sync();
    const id = "11111111-1111-4111-8111-111111111111";
    scryfall.publish([{ ...comum, id }, duasFaces], "2026-12-28T10:00:00.000Z");

    expect(await sync(after(7))).toBe("loaded");

    const found = await getDb().card.findMany({ where: { setCode: "clb", lang: "pt" } });
    expect(found.map((card) => [card.id, card.replaced]).sort()).toEqual([
      [id, false],
      [comum.id, true],
    ]);
  });

  it("aceita duas cartas que trocaram de número entre si", async () => {
    const other = { ...comum, id: japones.id, name: "Outra", collector_number: "55" };
    scryfall.publish([comum, other], "2026-12-21T10:00:00.000Z");
    await sync();
    scryfall.publish(
      [
        { ...comum, collector_number: "55" },
        { ...other, collector_number: "54" },
      ],
      "2026-12-28T10:00:00.000Z",
    );

    expect(await sync(after(7))).toBe("loaded");

    const found = await getDb().card.findMany({ orderBy: { collectorNumber: "asc" } });
    expect(found.map(({ name, replaced }) => [name, replaced])).toEqual([
      ["Outra", false],
      ["Aarakocra Sneak", false],
    ]);
  });
});

/** Grava uma carta só com o que a busca usa. */
let nextId = 100;
function save(name: string, printedName: string | null, changes: object = {}) {
  const id = String(nextId++);
  return getDb().card.create({
    data: card(id, {
      oracleId: `00000000-0000-4000-9000-${id.padStart(12, "0")}`,
      name,
      printedName,
      lang: printedName ? "pt" : "en",
      collectorNumber: id,
      search: [name, printedName]
        .filter(Boolean)
        .map((text) => normalizeText(text!))
        .join("\n"),
      ...changes,
    }),
  });
}

describe("busca de cartas por nome", () => {
  const found = async (text: string) => (await searchCards(text)).map(({ name }) => name);

  it("acha a mesma carta pelo nome impresso, sem acento, e pelo nome em inglês", async () => {
    const { id: cardId, oracleId } = await save("Lightning Strike", "Golpe de Relâmpago");
    await save("Lightning Strike", null, { oracleId });
    await save("Giant Growth", "Crescimento Gigante");
    const name = { name: "Lightning Strike", printedName: "Golpe de Relâmpago" };
    const expected = [{ oracleId, cardId, ...name, imageUrl: null }];

    expect(await searchCards("relamp")).toEqual(expected);
    expect(await searchCards("LIGHTNING  str")).toEqual(expected);
  });

  it("acha pelo nome em outro idioma, mas mostra a carta só em inglês (P12)", async () => {
    const { oracleId } = await save("Lightning Helix", "Hélice de Rayos", { lang: "es" });
    const portuguese = await save("Lightning Helix", "Hélice de Raios", { oracleId });
    const english = await save("Lightning Helix", null, { oracleId });
    const found = { oracleId, name: "Lightning Helix", imageUrl: null };

    expect(await searchCards("rayos")).toEqual([
      { ...found, cardId: english.id, printedName: null },
    ]);
    // Em português ou em inglês, os dois nomes aparecem.
    const both = [{ ...found, cardId: portuguese.id, printedName: "Hélice de Raios" }];
    expect(await searchCards("raios")).toEqual(both);
    expect(await searchCards("helix")).toEqual(both);
  });

  it("traz a imagem mais nova, no idioma do nome mostrado", async () => {
    const { oracleId } = await save("Lightning Helix", "Hélice de Raios", { imageUrl: "pt" });
    const newer = { oracleId, releasedAt: new Date("2030-01-01") };
    await save("Lightning Helix", null, { oracleId, imageUrl: "en" });
    await save("Lightning Helix", null, { ...newer, imageUrl: "en-nova" });
    await save("Lightning Helix", null, { ...newer, imageUrl: "trocada", replaced: true });
    await save("Lightning Helix", "Hélice de Rayos", { ...newer, lang: "es", imageUrl: "es" });

    expect(await searchCards("helix")).toMatchObject([{ imageUrl: "pt" }]);
    // Achada em espanhol, a carta aparece em inglês, e a imagem também.
    expect(await searchCards("rayos")).toMatchObject([{ imageUrl: "en-nova" }]);
  });

  it("sem imagem no idioma do nome, usa a do outro", async () => {
    const { oracleId } = await save("Lightning Helix", "Hélice de Raios");
    const { id: cardId } = await save("Lightning Helix", null, { oracleId, imageUrl: "en" });

    expect(await searchCards("raios")).toMatchObject([
      { cardId, printedName: "Hélice de Raios", imageUrl: "en" },
    ]);
  });

  it("aponta a impressão da imagem e, sem nenhuma imagem, a mais nova (REQ-CMP-06)", async () => {
    const newer = { releasedAt: new Date("2030-01-01") };
    const shown = await save("Lightning Helix", null, { imageUrl: "en" });
    await save("Lightning Helix", null, { ...newer, oracleId: shown.oracleId });
    const old = await save("Lightning Strike", null);
    const recent = await save("Lightning Strike", null, { ...newer, oracleId: old.oracleId });

    expect(await searchCards("lightning")).toMatchObject([
      { cardId: shown.id, imageUrl: "en" },
      { cardId: recent.id, imageUrl: null },
    ]);
  });

  it("carta que só existe em outro idioma também aponta a impressão dela", async () => {
    const { id: cardId } = await save("Elesh Norn", null, { lang: "ph", imageUrl: "ph" });

    expect(await searchCards("elesh")).toMatchObject([{ cardId, imageUrl: null }]);
  });

  it("traz antes as cartas achadas em português ou inglês (P12)", async () => {
    for (let i = 0; i < 21; i++) await save(`Beast ${i}`, `Dragon ${i}`, { lang: "fr" });
    await save("Zap", "Fogo do Dragonete");
    await save("Shivan Dragon", null);

    expect((await found("dragon")).slice(0, 2)).toEqual(["Shivan Dragon", "Zap"]);
    expect(await found("dragon")).toHaveLength(20);
  });

  it("o nome em outro idioma não muda a ordem nem esconde o nome em português (P12)", async () => {
    for (let i = 10; i < 29; i++) await save(`Angry ${i}`, null);
    const { oracleId } = await save("Admonition Angel", null);
    await save("Admonition Angel", "Angelo del Monito", { oracleId, lang: "it" });
    await save("Admonition Angel", "Anjo da Admoestação", { oracleId });

    const matches = await searchCards("ang");
    expect(matches[0]).toMatchObject({ name: "Angry 10" });
    expect(matches[19]).toMatchObject({
      name: "Admonition Angel",
      printedName: "Anjo da Admoestação",
    });
  });

  it("mostra o nome em português mesmo que a edição mais nova não o traga", async () => {
    const { oracleId } = await save("Lightning Bolt", "Raio");
    const releasedAt = new Date("2024-02-23");
    await save("Lightning Bolt", null, { oracleId, lang: "pt", releasedAt });

    expect(await searchCards("lightning")).toMatchObject([{ printedName: "Raio" }]);
  });

  it("traz primeiro o nome exato, depois os que começam pelo texto", async () => {
    await save("Ancestral Bolt", null);
    await save("Bolt Bend", null);
    await save("Zap", "Bolt");
    await save("Bolt Hound", null);

    expect(await found("bolt")).toEqual(["Zap", "Bolt Bend", "Bolt Hound", "Ancestral Bolt"]);
  });

  it("devolve no máximo 20 cartas", async () => {
    for (let i = 0; i < 21; i++) await save(`Forest ${i}`, null);

    expect(await searchCards("forest")).toHaveLength(20);
  });

  it("não trata %, _ e \\ como curingas", async () => {
    await save("Lightning Bolt", null);
    await save("100% Real_Card \\o/", null);

    expect(await found("l%t")).toEqual([]);
    expect(await found("li_ht")).toEqual([]);
    expect(await found("0% real_card \\o")).toEqual(["100% Real_Card \\o/"]);
  });

  it("ignora registros substituídos", async () => {
    await save("Lightning Bolt", null, { replaced: true });

    expect(await searchCards("lightning")).toEqual([]);
  });
});

describe("edições de uma carta", () => {
  const oracleId = "00000000-0000-4000-9000-000000000001";

  it("junta os idiomas de uma edição e usa a carta em inglês como base", async () => {
    const image = "https://example.com/ingles.jpg";
    const pt = await save("Lightning Bolt", "Raio", { oracleId, collectorNumber: "117" });
    const en = await save("Lightning Bolt", null, {
      oracleId,
      collectorNumber: "117",
      finishes: ["foil", "nonfoil", "etched"],
      imageUrl: image,
    });
    const newer = await save("Lightning Bolt", "Raio", {
      oracleId,
      setCode: "clu",
      setName: "Ravnica: Clue Edition",
      releasedAt: new Date("2024-02-23"),
    });
    await save("Lightning Bolt", null, { oracleId, replaced: true });

    expect(await listPrintings(oracleId)).toEqual([
      expect.objectContaining({ cardId: newer.id, setCode: "clu", languages: ["pt"] }),
      {
        cardId: en.id,
        setCode: "2x2",
        setName: "Double Masters 2022",
        collectorNumber: "117",
        releasedAt: "2022-07-08",
        finishes: ["nonfoil", "foil", "etched"],
        languages: ["pt", "en"],
        imageUrl: image,
      },
    ]);
    expect(pt.id).not.toBe(en.id);
  });

  it("usa a imagem de outro idioma quando a base não tem", async () => {
    await save("Lightning Bolt", null, { oracleId, collectorNumber: "117" });
    const imageUrl = "https://example.com/portugues.jpg";
    await save("Lightning Bolt", "Raio", { oracleId, collectorNumber: "117", imageUrl });

    expect(await listPrintings(oracleId)).toMatchObject([{ imageUrl }]);
  });
});

describe("rotas de cartas", () => {
  let cookie: string;
  const request = (path: string, headers: Record<string, string> = { cookie }) =>
    new Request(new URL(path, process.env.BETTER_AUTH_URL), { headers });
  const cards = (nome: string) => getCards(request(`/api/cartas?nome=${encodeURIComponent(nome)}`));
  const printings = (oracleId: string) =>
    getPrintings(request(`/api/cartas/${oracleId}/impressoes`), {
      params: Promise.resolve({ oracleId }),
    });
  const answer = async (response: Response) => [response.status, await response.json()];

  beforeAll(async () => {
    ({ cookie } = await newSession());
  });
  const markLoaded = () => getDb().cardSync.create({ data: { loadedAt: new Date() } });

  it("respondem com as cartas e as edições", async () => {
    await markLoaded();
    const { id, oracleId } = await save("Lightning Bolt", "Raio");

    expect(await answer(await cards("raio"))).toEqual([
      200,
      [{ oracleId, cardId: id, name: "Lightning Bolt", printedName: "Raio", imageUrl: null }],
    ]);
    expect(await answer(await printings(oracleId))).toMatchObject([200, [{ cardId: id }]]);
  });

  it("recusam menos de 3 letras, contando só o que vale para a busca", async () => {
    await markLoaded();

    for (const text of ["", "ab", " ab ", "ab\0"]) {
      expect(await answer(await cards(text))).toEqual([400, { code: "NAME_TOO_SHORT" }]);
    }
    expect((await getCards(request("/api/cartas"))).status).toBe(400);
    expect((await cards("ab\0c")).status).toBe(200);
  });

  it("respondem 404 para uma carta que não existe", async () => {
    await markLoaded();

    for (const id of ["nao-e-uuid", "00000000-0000-4000-9000-999999999999"]) {
      expect(await answer(await printings(id))).toEqual([404, { code: "CARD_NOT_FOUND" }]);
    }
  });

  it("avisam que a base ainda não foi carregada", async () => {
    const { oracleId } = await save("Lightning Bolt", "Raio");
    const notReady = [503, { code: "CARDS_NOT_READY" }];

    expect(await answer(await cards("raio"))).toEqual(notReady);
    expect(await answer(await printings(oracleId))).toEqual(notReady);
  });

  it("exigem sessão", async () => {
    const params = Promise.resolve({ oracleId: "x" });

    expect((await getCards(request("/api/cartas?nome=raio", {}))).status).toBe(401);
    expect((await getPrintings(request("/api/cartas/x/impressoes", {}), { params })).status).toBe(
      401,
    );
  });
});
