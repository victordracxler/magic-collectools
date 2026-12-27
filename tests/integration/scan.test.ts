import { beforeEach, describe, expect, it } from "vitest";

import { POST } from "@/app/api/scan/identificar/route";
import { identifyCard } from "@/server/cards/identify";
import { getDb } from "@/server/db";

import { clearCards, newCard } from "../support/collection";
import { newSession } from "../support/session";

const oracle = (number: number) => `00000000-0000-4000-9000-${String(number).padStart(12, "0")}`;

/** Uma impressão com a versão em inglês e, se houver nome, a em português. */
async function newPrinting(
  number: number,
  name: string,
  printedName: string | null,
  changes: Parameters<typeof newCard>[0] = {},
) {
  const same = { ...changes, oracleId: oracle(number), name };
  const english = await newCard(same);
  if (printedName) await newCard({ ...same, lang: "pt", printedName });
  return english;
}

const identify = (title: string[], footer: string[] = []) => identifyCard({ title, footer });

beforeEach(async () => {
  await clearCards();
  await newPrinting(1, "Augur of Skulls", "Áugure de Crânios", {
    setCode: "fut",
    setName: "Future Sight",
    collectorNumber: "63",
    releasedAt: new Date("2007-05-04"),
  });
});

describe("achar a carta pelo nome lido", () => {
  it("aceita uma letra errada e a falta de acento", async () => {
    expect(await identify(["Augure de Cranios"])).toMatchObject({ oracleId: oracle(1) });
    expect(await identify(["Áugure de Crãnlos"])).toMatchObject({ oracleId: oracle(1) });
  });

  it("em português e em inglês, é a mesma carta, cada uma no seu idioma", async () => {
    expect(await identify(["Áugure de Crânios"])).toMatchObject({
      oracleId: oracle(1),
      language: "pt",
      printedName: "Áugure de Crânios",
    });
    expect(await identify(["Augur of Skulls"])).toMatchObject({
      oracleId: oracle(1),
      language: "en",
      printedName: null,
    });
  });

  it("escolhe o nome inteiro mais parecido, não um que o contém", async () => {
    await newPrinting(2, "Aether Snap", null, { setCode: "dst", collectorNumber: "37" });
    await newPrinting(3, "Snap", null, { setCode: "ulg", collectorNumber: "43" });
    expect(await identify(["Snap"])).toMatchObject({ oracleId: oracle(3) });
    expect(await identify(["Aether Snap"])).toMatchObject({ oracleId: oracle(2) });
  });

  it("não acha nada em um texto qualquer nem em um pedaço curto", async () => {
    await newPrinting(3, "Snap", null, { setCode: "ulg", collectorNumber: "43" });
    expect(await identify(["Lista de compras"])).toBeNull();
    expect(await identify(["Snop"])).toBeNull();
    expect(await identify(["2"])).toBeNull();
    expect(await identify([])).toBeNull();
    expect(await identify(["%_\\' OR 1=1"])).toBeNull();
  });

  it("ignora o custo de mana lido ao lado do nome", async () => {
    expect(await identify(["1*", "Áugure de Crânios", "2B"])).toMatchObject({
      oracleId: oracle(1),
    });
  });

  it("junta um título em duas linhas", async () => {
    await newPrinting(4, "Treasonous Ogre", null, { setCode: "sld", collectorNumber: "2007" });
    await newPrinting(5, "Treason", null, { setCode: "aaa", collectorNumber: "1" });
    expect(await identify(["Ogre", "Treasonous"])).toMatchObject({ oracleId: oracle(4) });
    expect(await identify(["Treasonous", "Ogre"])).toMatchObject({ oracleId: oracle(4) });
  });

  it("reconhece uma dupla face só pela frente, e uma dividida pelo nome inteiro", async () => {
    await newPrinting(6, "Delver of Secrets // Insectile Aberration", null, {
      setCode: "isd",
      collectorNumber: "51",
    });
    await newPrinting(7, "Fire // Ice", null, { setCode: "apc", collectorNumber: "128" });
    expect(await identify(["Delver of Secrets"])).toMatchObject({ oracleId: oracle(6) });
    expect(await identify(["Fire // Ice"])).toMatchObject({ oracleId: oracle(7) });
  });
});

describe("achar a edição pelo rodapé", () => {
  const editions = async () => {
    const old = await newPrinting(8, "Assassinate", "Assassinar", {
      setCode: "m10",
      setName: "Magic 2010",
      collectorNumber: "82",
      releasedAt: new Date("2009-07-17"),
    });
    const recent = await newPrinting(8, "Assassinate", "Assassinar", {
      setCode: "ncc",
      setName: "New Capenna Commander",
      collectorNumber: "39",
      releasedAt: new Date("2022-04-29"),
    });
    return { old, recent };
  };

  it("código, número e idioma levam à impressão exata", async () => {
    const { recent } = await editions();
    expect(
      await identify(["Assassinar"], ["039/093 R", "r & C 2022 Wizards", "NCC · PT ERNaNDA SOUZA"]),
    ).toMatchObject({ cardId: recent.id, sure: true, language: "pt", setCode: "ncc" });
  });

  it("nas cartas antigas, bastam o número e o ano", async () => {
    const { old } = await editions();
    expect(
      await identify(["Assassinate"], ["™ & © 1993-2009 Wizards of the Coast LLC 82/249"]),
    ).toMatchObject({ cardId: old.id, sure: true });
  });

  it("uma palavra do texto da carta não vale como código de edição", async () => {
    await editions();
    const one = await newPrinting(8, "Assassinate", null, {
      setCode: "one",
      setName: "Phyrexia",
      collectorNumber: "900",
      releasedAt: new Date("2001-02-10"),
    });
    const found = await identify(["Assassinate"], ["No one saw it coming."]);
    expect(found).toMatchObject({ sure: false });
    expect(found!.cardId).not.toBe(one.id);
  });

  it("sem rodapé, vem a mais nova, como incerta", async () => {
    const { recent } = await editions();
    expect(await identify(["Assassinar"])).toMatchObject({ cardId: recent.id, sure: false });
  });

  it("sem rodapé, uma carta de uma só edição é certa", async () => {
    expect(await identify(["Augur of Skulls"])).toMatchObject({ setCode: "fut", sure: true });
  });

  it("entre a comum e a promocional de mesmo número, fica a comum", async () => {
    const regular = await newPrinting(9, "Emberheart Challenger", null, {
      setCode: "blb",
      collectorNumber: "133",
      releasedAt: new Date("2024-08-02"),
    });
    await newPrinting(9, "Emberheart Challenger", null, {
      setCode: "pblb",
      collectorNumber: "133p",
      releasedAt: new Date("2024-08-02"),
    });
    expect(
      await identify(["Emberheart Challenger"], ["R 0133", "BLB · EN Chris Rahn"]),
    ).toMatchObject({ cardId: regular.id, sure: true });
  });

  it("uma carta de arte de mesmo nome não toma o lugar da carta", async () => {
    await newPrinting(10, "Augur of Skulls", null, {
      setCode: "afut",
      collectorNumber: "1",
      typeLine: "Card // Card",
      releasedAt: new Date("2025-01-01"),
    });
    expect(await identify(["Augur of Skulls"])).toMatchObject({ oracleId: oracle(1) });
  });

  it("uma impressão substituída pelo Scryfall não aparece", async () => {
    await newPrinting(1, "Augur of Skulls", null, {
      setCode: "old",
      collectorNumber: "9",
      releasedAt: new Date("2026-01-01"),
      replaced: true,
    });
    expect(await identify(["Augur of Skulls"])).toMatchObject({ setCode: "fut" });
  });
});

describe("idioma da cópia (P4)", () => {
  it("na dúvida, com o nome igual ao inglês, é inglês", async () => {
    await newPrinting(11, "Tarmogoyf", "Tarmogoyf", { setCode: "mm2", collectorNumber: "165" });
    expect(await identify(["Tarmogoyf"])).toMatchObject({ language: "en" });
    expect(await identify(["Tarmogoyf"], ["MM2 • PT Ryan Barger"])).toMatchObject({
      language: "pt",
    });
  });

  it("igual só em português e espanhol, é português", async () => {
    const same = { setCode: "sta", collectorNumber: "42" };
    await newPrinting(12, "Bolt of Tests", "Relâmpago", same);
    await newCard({
      ...same,
      oracleId: oracle(12),
      name: "Bolt of Tests",
      lang: "es",
      printedName: "Relámpago",
    });
    expect(await identify(["Relampago"])).toMatchObject({ language: "pt" });
    // Nas cartas em espanhol, o código impresso é SP.
    expect(await identify(["Relampago"], ["STA • SP Artista"])).toMatchObject({ language: "es" });
  });

  it("um nome parecido e mais longo, de outro idioma, não vence o exato", async () => {
    const same = { setCode: "fut", collectorNumber: "173" };
    await newPrinting(13, "Tolaria West", "Tolária Ocidental", same);
    await newCard({
      ...same,
      oracleId: oracle(13),
      name: "Tolaria West",
      lang: "it",
      printedName: "Tolaria Occidentale",
    });
    expect(await identify(["Tolária Ocidental"])).toMatchObject({ language: "pt" });
  });
});

describe("POST /api/scan/identificar", () => {
  beforeEach(async () => {
    await getDb().cardSync.deleteMany();
    await getDb().cardSync.create({ data: { loadedAt: new Date() } });
  });

  const post = (body: unknown, cookie = "") =>
    POST(
      new Request(new URL("/api/scan/identificar", process.env.BETTER_AUTH_URL), {
        method: "POST",
        headers: { "content-type": "application/json", cookie },
        body: JSON.stringify(body),
      }),
    );

  it("exige sessão", async () => {
    expect((await post({ title: ["Augur of Skulls"], footer: [] })).status).toBe(401);
  });

  it("devolve a carta ou nada, e recusa um pedido fora do formato", async () => {
    const { cookie } = await newSession();
    const found = await post({ title: ["Augur of Skulls"], footer: [] }, cookie);
    expect(found.status).toBe(200);
    expect(await found.json()).toMatchObject({ card: { oracleId: oracle(1), sure: true } });
    expect(await (await post({ title: ["nada disso"], footer: [] }, cookie)).json()).toEqual({
      card: null,
    });
    expect((await post({ title: "texto" }, cookie)).status).toBe(400);
    expect((await post({ title: ["x".repeat(500)], footer: [] }, cookie)).status).toBe(400);
  });

  it("avisa quando a base de cartas ainda está em preparação", async () => {
    await getDb().cardSync.deleteMany();
    const { cookie } = await newSession();
    const response = await post({ title: ["Augur of Skulls"], footer: [] }, cookie);
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ code: "CARDS_NOT_READY" });
  });
});
