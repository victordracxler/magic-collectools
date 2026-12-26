import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { GET as getCard } from "@/app/api/cartas/[oracleId]/route";
import { GET as getPrintings } from "@/app/api/cartas/[oracleId]/impressoes/route";
import { GET as getOptions } from "@/app/api/cartas/filtros/route";
import { GET as getCards } from "@/app/api/cartas/route";
import { listFilterOptions } from "@/server/cards/filter-options";
import { listPrintings, PAGE_SIZE, searchCards, toSearchText } from "@/server/cards/search";
import { CARD_FIELDS_VERSION, syncCards } from "@/server/cards/sync";
import { NO_FILTERS, type CardFilters } from "@/lib/card-filters";
import { normalizeText } from "@/lib/search";
import { getDb } from "@/server/db";

import { FILTER_CARDS, FILTER_CASES } from "../support/card-filter-cases";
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

  it("preenche a legalidade, as cores e o valor de mana em uma base da versão anterior, sem mudar a coleção nem os decks", async () => {
    await sync();
    // Como a primeira versão do app deixou: sem os campos que vieram depois.
    await getDb().$executeRaw`
      UPDATE "card" SET "legalities" = NULL, "colorIdentity" = NULL, "colors" = NULL,
        "manaValue" = NULL`;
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
    expect(found).toMatchObject({
      colorIdentity: ["U"],
      legalities: { commander: "legal" },
      colors: ["U"],
      manaValue: 4,
    });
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

const byName = async (text: string) => (await searchCards({ name: toSearchText(text) })).cards;

describe("busca de cartas por nome", () => {
  const found = async (text: string) => (await byName(text)).map(({ name }) => name);

  it("acha a mesma carta pelo nome impresso, sem acento, e pelo nome em inglês", async () => {
    const { id: cardId, oracleId } = await save("Lightning Strike", "Golpe de Relâmpago");
    await save("Lightning Strike", null, { oracleId });
    await save("Giant Growth", "Crescimento Gigante");
    const name = { name: "Lightning Strike", printedName: "Golpe de Relâmpago" };
    const expected = [{ oracleId, cardId, ...name, imageUrl: null }];

    expect(await byName("relamp")).toEqual(expected);
    expect(await byName("LIGHTNING  str")).toEqual(expected);
  });

  it("acha pelo nome em outro idioma, mas mostra a carta só em inglês (P12)", async () => {
    const { oracleId } = await save("Lightning Helix", "Hélice de Rayos", { lang: "es" });
    const portuguese = await save("Lightning Helix", "Hélice de Raios", { oracleId });
    const english = await save("Lightning Helix", null, { oracleId });
    const found = { oracleId, name: "Lightning Helix", imageUrl: null };

    expect(await byName("rayos")).toEqual([{ ...found, cardId: english.id, printedName: null }]);
    // Em português ou em inglês, os dois nomes aparecem.
    const both = [{ ...found, cardId: portuguese.id, printedName: "Hélice de Raios" }];
    expect(await byName("raios")).toEqual(both);
    expect(await byName("helix")).toEqual(both);
  });

  it("traz a imagem mais nova, no idioma do nome mostrado", async () => {
    const { oracleId } = await save("Lightning Helix", "Hélice de Raios", { imageUrl: "pt" });
    const newer = { oracleId, releasedAt: new Date("2030-01-01") };
    await save("Lightning Helix", null, { oracleId, imageUrl: "en" });
    await save("Lightning Helix", null, { ...newer, imageUrl: "en-nova" });
    await save("Lightning Helix", null, { ...newer, imageUrl: "trocada", replaced: true });
    await save("Lightning Helix", "Hélice de Rayos", { ...newer, lang: "es", imageUrl: "es" });

    expect(await byName("helix")).toMatchObject([{ imageUrl: "pt" }]);
    // Achada em espanhol, a carta aparece em inglês, e a imagem também.
    expect(await byName("rayos")).toMatchObject([{ imageUrl: "en-nova" }]);
  });

  it("sem imagem no idioma do nome, usa a do outro", async () => {
    const { oracleId } = await save("Lightning Helix", "Hélice de Raios");
    const { id: cardId } = await save("Lightning Helix", null, { oracleId, imageUrl: "en" });

    expect(await byName("raios")).toMatchObject([
      { cardId, printedName: "Hélice de Raios", imageUrl: "en" },
    ]);
  });

  it("aponta a impressão da imagem e, sem nenhuma imagem, a mais nova (REQ-CMP-06)", async () => {
    const newer = { releasedAt: new Date("2030-01-01") };
    const shown = await save("Lightning Helix", null, { imageUrl: "en" });
    await save("Lightning Helix", null, { ...newer, oracleId: shown.oracleId });
    const old = await save("Lightning Strike", null);
    const recent = await save("Lightning Strike", null, { ...newer, oracleId: old.oracleId });

    expect(await byName("lightning")).toMatchObject([
      { cardId: shown.id, imageUrl: "en" },
      { cardId: recent.id, imageUrl: null },
    ]);
  });

  it("carta que só existe em outro idioma também aponta a impressão dela", async () => {
    const { id: cardId } = await save("Elesh Norn", null, { lang: "ph", imageUrl: "ph" });

    expect(await byName("elesh")).toMatchObject([{ cardId, imageUrl: null }]);
  });

  it("traz antes as cartas achadas em português ou inglês (P12)", async () => {
    for (let i = 0; i < 21; i++) await save(`Beast ${i}`, `Dragon ${i}`, { lang: "fr" });
    await save("Zap", "Fogo do Dragonete");
    await save("Shivan Dragon", null);

    expect((await found("dragon")).slice(0, 2)).toEqual(["Shivan Dragon", "Zap"]);
  });

  it("o nome em outro idioma não muda a ordem nem esconde o nome em português (P12)", async () => {
    for (let i = 10; i < 29; i++) await save(`Angry ${i}`, null);
    const { oracleId } = await save("Admonition Angel", null);
    await save("Admonition Angel", "Angelo del Monito", { oracleId, lang: "it" });
    await save("Admonition Angel", "Anjo da Admoestação", { oracleId });

    const matches = await byName("ang");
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

    expect(await byName("lightning")).toMatchObject([{ printedName: "Raio" }]);
  });

  it("traz primeiro o nome exato, depois os que começam pelo texto", async () => {
    await save("Ancestral Bolt", null);
    await save("Bolt Bend", null);
    await save("Zap", "Bolt");
    await save("Bolt Hound", null);

    expect(await found("bolt")).toEqual(["Zap", "Bolt Bend", "Bolt Hound", "Ancestral Bolt"]);
  });

  it("a segunda página continua a primeira, sem repetir, e as duas dizem o total", async () => {
    // Nomes iguais: a ordem entre eles também não pode mudar de uma página para a outra.
    for (let i = 0; i < PAGE_SIZE + 5; i++) await save("Forest", null);

    const [first, second] = [
      await searchCards({ name: "forest" }),
      await searchCards({ name: "forest", page: 2 }),
    ];
    expect([first.cards.length, second.cards.length]).toEqual([PAGE_SIZE, 5]);
    expect([first.total, second.total]).toEqual([PAGE_SIZE + 5, PAGE_SIZE + 5]);
    const ids = [...first.cards, ...second.cards].map(({ oracleId }) => oracleId);
    expect(new Set(ids).size).toBe(PAGE_SIZE + 5);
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

    expect(await byName("lightning")).toEqual([]);
  });
});

describe("filtros da busca (REQ-BUS-01 e 02)", () => {
  const search = (filters: Partial<CardFilters>, name = "", page = 1) =>
    searchCards({ name, filters: { ...NO_FILTERS, ...filters }, page });
  const names = async (...args: Parameters<typeof search>) =>
    (await search(...args)).cards.map(({ name }) => name);
  const creature = { typeLine: "Creature — Dragon", colors: ["R"], colorIdentity: ["R"] };

  it.each(FILTER_CASES)(
    "%s: o mesmo resultado que no navegador",
    async (_title, filters, wanted) => {
      for (const { name, colors, colorIdentity, ...rest } of FILTER_CARDS) {
        const { id } = await save(name, null, rest);
        // O Prisma não grava lista nula, que é como a base antiga fica depois da migration.
        await getDb().$executeRaw`
        UPDATE "card" SET "colors" = ${colors}::text[], "colorIdentity" = ${colorIdentity}::text[]
        WHERE "id" = ${id}::uuid`;
      }
      const { cards, total } = await search(filters);
      expect(cards.map(({ name }) => name).sort()).toEqual([...wanted].sort());
      expect(total).toBe(wanted.length);
    },
  );

  it("CA-BUS-01: edição, cor e raridade juntas, com as duas primeiras na mesma impressão", async () => {
    const both = await save("Rara em neo", null, { ...creature, setCode: "neo", rarity: "rare" });
    // Existe em neo e é rara, mas em outra edição.
    const { oracleId } = await save("Comum em neo", null, { ...creature, setCode: "neo" });
    await save("Comum em neo", null, { ...creature, oracleId, setCode: "old", rarity: "rare" });
    await save("Azul", null, { setCode: "neo", rarity: "rare", colors: ["U"] });

    const filters = {
      set: "neo",
      colors: ["R"],
      rarities: ["rare"],
    } satisfies Partial<CardFilters>;
    expect((await search(filters)).cards).toMatchObject([{ oracleId: both.oracleId }]);
  });

  it("a imagem é de uma impressão que atende aos filtros", async () => {
    const newer = { releasedAt: new Date("2030-01-01") };
    const old = { setCode: "old", rarity: "rare", imageUrl: "antiga" };
    const { oracleId, id } = await save("Shivan Dragon", null, { ...creature, ...old });
    await save("Shivan Dragon", null, { ...creature, ...newer, oracleId, imageUrl: "nova" });
    await save("Shivan Dragon", "Dragão de Shiv", { ...newer, oracleId, imageUrl: "nova-pt" });

    for (const filters of [{ set: "old" }, { rarities: ["rare"] }] as Partial<CardFilters>[]) {
      expect((await search(filters)).cards).toMatchObject([{ cardId: id, imageUrl: "antiga" }]);
      expect((await search(filters, "shivan")).cards).toMatchObject([{ imageUrl: "antiga" }]);
    }
    expect((await search({ type: "creature" })).cards).toMatchObject([{ imageUrl: "nova-pt" }]);
  });

  it("sem nome, cada carta aparece uma vez, em ordem alfabética e com o nome em português", async () => {
    const { oracleId } = await save("Shivan Dragon", null, creature);
    await save("Shivan Dragon", null, { ...creature, oracleId });
    await save("Shivan Dragon", "Dragão de Shiv", { ...creature, oracleId });
    await save("Shivan Dragon", "Dragón de Shiv", { ...creature, oracleId, lang: "es" });
    await save("Ancient Dragon", null, creature);

    expect(await search({ subtype: "Dragon" })).toMatchObject({
      total: 2,
      cards: [
        { name: "Ancient Dragon", printedName: null },
        { name: "Shivan Dragon", printedName: "Dragão de Shiv" },
      ],
    });
  });

  it("uma edição sem cartas em inglês funciona, com a imagem dela", async () => {
    const foreign = { lang: "ja", setCode: "4bb", imageUrl: "ja" };
    const { oracleId } = await save("Shivan Dragon", "シヴ山のドラゴン", {
      ...creature,
      ...foreign,
    });
    await save("Shivan Dragon", null, { ...creature, oracleId, imageUrl: "en" });

    expect((await search({ set: "4bb" })).cards).toMatchObject([
      { name: "Shivan Dragon", printedName: null, imageUrl: "ja" },
    ]);
  });

  it("nome e filtros valem juntos, e o nome pode ser de outra edição e outro idioma", async () => {
    const { oracleId } = await save("Shivan Dragon", null, { ...creature, setCode: "neo" });
    await save("Shivan Dragon", "Dragón de Shiv", { oracleId, lang: "es", setCode: "old" });
    await save("Shivan Reef", null, { typeLine: "Land", setCode: "neo" });

    expect(await names({ type: "creature" }, "shivan")).toEqual(["Shivan Dragon"]);
    expect(await names({ set: "neo" }, "dragon de")).toEqual(["Shivan Dragon"]);
    expect(await names({ type: "land" }, "dragon")).toEqual([]);
    expect(await names({ set: "neo" }, "reef")).toEqual(["Shivan Reef"]);
  });

  it("ignora registros substituídos", async () => {
    await save("Shivan Dragon", null, { ...creature, replaced: true });
    expect(await names({ type: "creature" })).toEqual([]);
  });

  it("a segunda página dos filtros continua a primeira", async () => {
    for (let i = 0; i < PAGE_SIZE + 5; i++) await save("Dragon", null, creature);

    const [first, second] = [
      await search({ type: "creature" }),
      await search({ type: "creature" }, "", 2),
    ];
    const ids = [...first.cards, ...second.cards].map(({ oracleId }) => oracleId);
    expect(new Set(ids).size).toBe(PAGE_SIZE + 5);
    expect(second.total).toBe(PAGE_SIZE + 5);
  });
});

describe("edições e subtipos para escolher (REQ-BUS-02)", () => {
  const loadedAt = (iso: string) =>
    getDb().cardSync.upsert({
      where: { id: 1 },
      create: { loadedAt: new Date(iso) },
      update: { loadedAt: new Date(iso) },
    });
  const translated = (typeLine: string, printed: string) =>
    save("Carta", "Carta", { typeLine, faces: [{ name: "Carta", typeLine: printed }] });

  it("traduz pelas cartas de um só subtipo, com o nome mais frequente", async () => {
    await loadedAt("2026-01-01");
    await save("Carta", null, {
      typeLine: "Creature — Dragon Whelp",
      setCode: "neo",
      setName: "Neo",
    });
    await save("Carta", null, { typeLine: "Creature — Dragon", setCode: "abc", setName: "Zeta" });
    await save("Carta", null, { typeLine: "Instant", setCode: "sub", replaced: true });
    await translated("Creature — Dragon", "Criatura — Draco");
    for (let i = 0; i < 2; i++) await translated("Creature — Dragon", "Criatura — Dragão");
    // De duas palavras, não dá para saber qual traduz qual.
    await translated("Creature — Dragon Whelp", "Criatura — Dragão Filhote");
    await getDb().card.updateMany({
      where: { lang: "pt" },
      data: { setCode: "abc", setName: "Zeta" },
    });

    expect(await listFilterOptions()).toEqual({
      sets: [
        { code: "neo", name: "Neo" },
        { code: "abc", name: "Zeta" },
      ],
      subtypes: [
        { name: "Dragon", translation: "Dragão" },
        { name: "Whelp", translation: null },
      ],
    });
  });

  it("guarda a lista até a base ser carregada de novo", async () => {
    await loadedAt("2026-01-02");
    await save("Carta", null, { typeLine: "Creature — Elf" });
    const subtypes = async () => (await listFilterOptions()).subtypes.map(({ name }) => name);
    expect(await subtypes()).toEqual(["Elf"]);

    await save("Carta", null, { typeLine: "Creature — Goblin" });
    expect(await subtypes()).toEqual(["Elf"]);
    await loadedAt("2026-01-09");
    expect(await subtypes()).toEqual(["Elf", "Goblin"]);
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
  let userId: string;
  const request = (path: string, headers: Record<string, string> = { cookie }) =>
    new Request(new URL(path, process.env.BETTER_AUTH_URL), { headers });
  const cards = (nome: string) => getCards(request(`/api/cartas?nome=${encodeURIComponent(nome)}`));
  const printings = (oracleId: string) =>
    getPrintings(request(`/api/cartas/${oracleId}/impressoes`), {
      params: Promise.resolve({ oracleId }),
    });
  const answer = async (response: Response) => [response.status, await response.json()];

  beforeAll(async () => {
    ({ cookie, userId } = await newSession());
  });
  const markLoaded = (fieldsVersion = CARD_FIELDS_VERSION) =>
    getDb().cardSync.create({ data: { loadedAt: new Date(), fieldsVersion } });

  it("respondem com as cartas e as edições", async () => {
    await markLoaded();
    const { id, oracleId } = await save("Lightning Bolt", "Raio");

    expect(await answer(await cards("raio"))).toEqual([
      200,
      {
        cards: [
          {
            ...{ oracleId, cardId: id, name: "Lightning Bolt", printedName: "Raio" },
            ...{ imageUrl: null, owned: 0, decks: [] },
          },
        ],
        total: 1,
      },
    ]);
    expect(await answer(await printings(oracleId))).toMatchObject([200, [{ cardId: id }]]);
  });

  it("a de uma carta traz os textos, a impressão pedida e só o que a pessoa tem", async () => {
    await markLoaded();
    const oracleId = "00000000-0000-4000-9000-000000000001";
    const faces = [{ name: "Lightning Bolt", manaCost: "{R}", typeLine: "Instant", text: "Hit." }];
    const older = await save("Lightning Bolt", null, {
      ...{ oracleId, faces, setCode: "lea", collectorNumber: "161" },
      ...{ imageUrl: "https://example.com/lea.jpg", releasedAt: new Date("1993-08-05") },
    });
    const newer = await save("Lightning Bolt", null, { oracleId, faces, setCode: "clu" });
    const other = await newSession();
    for (const owner of [userId, other.userId]) {
      await getDb().collectionItem.create({
        data: {
          ...{ userId: owner, cardId: older.id, quantity: owner === userId ? 2 : 5 },
          ...{ finish: "nonfoil", condition: "NM", language: "en" },
        },
      });
    }
    const card = async (id: string, query = "", headers?: Record<string, string>) =>
      answer(
        await getCard(request(`/api/cartas/${id}${query}`, headers), {
          params: Promise.resolve({ oracleId: id }),
        }),
      );

    expect(await card(oracleId, `?impressao=${older.id}`)).toMatchObject([
      200,
      {
        ...{ oracleId, owned: 2, decks: [], pt: null },
        printing: { setCode: "lea", collectorNumber: "161" },
        en: { name: "Lightning Bolt", faces, imageUrl: "https://example.com/lea.jpg" },
      },
    ]);
    // Sem impressão, ou com uma que não é desta carta, vale a mais nova.
    const stranger = await save("Sol Ring", null);
    for (const query of ["", "?impressao=x", `?impressao=${stranger.id}`]) {
      expect(await card(oracleId, query)).toMatchObject([200, { id: newer.id }]);
    }
    for (const id of ["x", "00000000-0000-4000-9000-000000000099"]) {
      expect(await card(id)).toEqual([404, { code: "CARD_NOT_FOUND" }]);
    }
    expect((await card(oracleId, "", {}))[0]).toBe(401);
  });

  it("recusam menos de 3 letras, contando só o que vale para a busca", async () => {
    await markLoaded();

    for (const text of ["", "ab", " ab ", "ab\0"]) {
      expect(await answer(await cards(text))).toEqual([400, { code: "NAME_TOO_SHORT" }]);
    }
    expect((await getCards(request("/api/cartas"))).status).toBe(400);
    expect((await cards("ab\0c")).status).toBe(200);
  });

  it("aceitam só filtros, e um filtro inválido não conta como um", async () => {
    await markLoaded();
    await save("Shivan Dragon", null, { typeLine: "Creature — Dragon" });
    const search = async (query: string) => answer(await getCards(request(`/api/cartas?${query}`)));

    expect(await search("tipo=creature")).toMatchObject([
      200,
      { total: 1, cards: [{ name: "Shivan Dragon" }] },
    ]);
    expect(await search("tipo=creature&pagina=2")).toMatchObject([200, { cards: [] }]);
    expect(await search("tipo=creature&pagina=x")).toMatchObject([200, { total: 1 }]);
    expect(await search("tipo=qualquer")).toEqual([400, { code: "NAME_TOO_SHORT" }]);
  });

  it("com um filtro, o nome também precisa de 3 letras, e só espaços contam como sem nome", async () => {
    await markLoaded();
    await save("Shivan Dragon", null, { typeLine: "Creature — Dragon" });
    const search = async (query: string) => answer(await getCards(request(`/api/cartas?${query}`)));

    for (const name of ["s", "sh", "+sh+"]) {
      expect(await search(`tipo=creature&nome=${name}`)).toEqual([400, { code: "NAME_TOO_SHORT" }]);
    }
    for (const name of ["shi", "", "+++"]) {
      expect(await search(`tipo=creature&nome=${name}`)).toMatchObject([200, { total: 1 }]);
    }
  });

  it("antes da recarga, cor da carta e custo estão em preparação, e o resto funciona", async () => {
    await markLoaded(CARD_FIELDS_VERSION - 1);
    await save("Lightning Bolt", "Raio");
    const search = async (query: string) => answer(await getCards(request(`/api/cartas?${query}`)));

    const preparing = [503, { code: "FILTERS_NOT_READY" }];
    for (const query of ["cores=R", "custo-min=1", "nome=raio&custo-max=3"]) {
      expect(await search(query)).toEqual(preparing);
    }
    for (const query of ["nome=raio", "raridade=rare", "cor-por=identidade&cores=R"]) {
      expect(await search(query)).toMatchObject([200, {}]);
    }
  });

  it("CA-BUS-04: dizem quantas cópias a pessoa tem, somando as edições, e em quais decks", async () => {
    await markLoaded();
    const first = await save("Lightning Bolt", null);
    const second = await save("Lightning Bolt", null, { oracleId: first.oracleId });
    const other = await save("Lightning Helix", null);
    const give = (owner: string, cardId: string, quantity: number) =>
      getDb().collectionItem.create({
        data: { userId: owner, cardId, quantity, finish: "foil", condition: "NM", language: "en" },
      });
    const [mine] = [await give(userId, first.id, 1), await give(userId, second.id, 2)];
    await newDeck(userId, "Krenko", { [mine.id]: 1 });
    // Um deck que usa a carta sem ela estar na coleção também aparece.
    const outside = await newDeck(userId, "Azul", {});
    await getDb().outsideCard.create({
      data: { deckId: outside.id, cardId: other.id, quantity: 2 },
    });
    const stranger = await newUser();
    const theirs = await give(stranger, other.id, 7);
    await newDeck(stranger, "Alheio", { [theirs.id]: 7 });

    expect(await answer(await cards("lightning"))).toMatchObject([
      200,
      {
        cards: [
          { name: "Lightning Bolt", owned: 3, decks: [{ name: "Krenko", quantity: 1 }] },
          { name: "Lightning Helix", owned: 0, decks: [{ name: "Azul", quantity: 2 }] },
        ],
      },
    ]);
  });

  it("listam edições e subtipos quando a base está pronta", async () => {
    await save("Shivan Dragon", null, { typeLine: "Creature — Dragon" });
    const options = async () => answer(await getOptions(request("/api/cartas/filtros")));
    expect(await options()).toEqual([503, { code: "CARDS_NOT_READY" }]);

    await markLoaded();
    expect(await options()).toMatchObject([
      200,
      { sets: [{ code: "2x2" }], subtypes: [{ name: "Dragon", translation: null }] },
    ]);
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
    expect((await getOptions(request("/api/cartas/filtros", {}))).status).toBe(401);
    expect((await getPrintings(request("/api/cartas/x/impressoes", {}), { params })).status).toBe(
      401,
    );
  });
});
