import "fake-indexeddb/auto";

import Dexie from "dexie";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { SNAPSHOT_VERSION, type OfflineCard, type Snapshot } from "./snapshot";
import { claimDevice, clearDevice, readOwner, readSnapshot, saveSnapshot } from "./store";
import { adoptTheme, chooseTheme, hasPendingTheme, themeInUse } from "./theme-choice";

const card = (id: string, name = `Carta ${id}`): OfflineCard => ({
  id,
  scryfallId: id,
  oracleId: id,
  name,
  printedName: null,
  setCode: "exe",
  setName: "Edição",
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
  typeLine: "Creature — Dragon",
  colors: ["R"],
  colorIdentity: ["R"],
  manaValue: 6,
  rarity: "rare",
  addedAt: "2026-12-21T12:00:00.000Z",
});

const snapshot = (cards: OfflineCard[], userId = "ana"): Snapshot => ({
  version: SNAPSHOT_VERSION,
  userId,
  syncedAt: "2026-12-21T12:00:00.000Z",
  cards,
  subtypeNames: { Dragon: "Dragão" },
});

const savedIds = async () => (await readSnapshot())?.cards.map(({ id }) => id);

const deleteCache = vi.fn(async () => true);
vi.stubGlobal("caches", { delete: deleteCache });

beforeEach(async () => {
  await clearDevice();
  await claimDevice("ana");
  deleteCache.mockClear();
});

describe("cópia da coleção no aparelho", () => {
  it("troca a cópia inteira, e repetir não duplica cartas", async () => {
    await saveSnapshot(snapshot([card("1"), card("2")]));
    await saveSnapshot(snapshot([card("2"), card("3")]));
    await saveSnapshot(snapshot([card("2"), card("3")]));

    expect(await savedIds()).toEqual(["2", "3"]);
  });

  it("mantém a cópia anterior se a troca for interrompida no meio", async () => {
    await saveSnapshot(snapshot([card("1"), card("2")]));
    const broken = { ...card("4"), id: undefined } as unknown as OfflineCard;

    await expect(saveSnapshot(snapshot([card("3"), broken]))).rejects.toThrow();

    expect(await savedIds()).toEqual(["1", "2"]);
  });

  it("não troca a cópia por uma mais antiga, que chegou atrasada de outra aba", async () => {
    const at = (syncedAt: string, id: string) => ({ ...snapshot([card(id)]), syncedAt });
    await saveSnapshot(at("2026-12-21T12:00:05.000Z", "nova"));

    expect(await saveSnapshot(at("2026-12-21T12:00:01.000Z", "velha"))).toBe(true);
    expect(await savedIds()).toEqual(["nova"]);

    // Uma diferença grande é relógio do servidor corrigido, e não atraso.
    await saveSnapshot(at("2026-12-21T10:00:00.000Z", "depois do acerto"));
    expect(await savedIds()).toEqual(["depois do acerto"]);
  });

  it("guarda os dados dos filtros e o nome dos subtipos em português (REQ-BUS-05)", async () => {
    await saveSnapshot(snapshot([card("1")]));

    expect(await readSnapshot()).toMatchObject({
      cards: [{ typeLine: "Creature — Dragon", colors: ["R"], manaValue: 6, rarity: "rare" }],
      subtypeNames: { Dragon: "Dragão" },
    });
  });

  it("ignora a cópia que uma versão anterior do app deixou, até sincronizar", async () => {
    await saveSnapshot(snapshot([card("1")]));
    const raw = new Dexie("magic-collectools");
    await raw.open();
    await raw.table("meta").update("snapshot", { version: SNAPSHOT_VERSION - 1 });
    raw.close();
    expect(await readSnapshot()).toBeNull();

    await saveSnapshot(snapshot([card("2")]));
    expect(await savedIds()).toEqual(["2"]);
  });

  it("recusa uma cópia de outra versão", async () => {
    await saveSnapshot(snapshot([card("1")]));

    expect(await saveSnapshot({ ...snapshot([]), version: SNAPSHOT_VERSION + 1 })).toBe(false);
    expect(await savedIds()).toEqual(["1"]);
  });

  it("não grava nada depois que a pessoa sai da conta", async () => {
    await clearDevice();

    expect(await saveSnapshot(snapshot([card("1")]))).toBe(false);
    expect(await readSnapshot()).toBeNull();
    expect(deleteCache).toHaveBeenCalled();
  });

  it("apaga tudo quando outra conta entra, mas não quando a mesma volta", async () => {
    await saveSnapshot(snapshot([card("1")]));

    await claimDevice("ana");
    expect(await savedIds()).toEqual(["1"]);
    expect(deleteCache).not.toHaveBeenCalled();

    await claimDevice("bia");
    expect(await readSnapshot()).toBeNull();
    expect(deleteCache).toHaveBeenCalled();
    expect(await saveSnapshot(snapshot([card("1")], "ana"))).toBe(false);
  });
  it("diz de quem é o aparelho, ou que não é de ninguém", async () => {
    expect(await readOwner()).toBe("ana");
    await clearDevice();
    expect(await readOwner()).toBeUndefined();
  });

  it("sair ou entrar com outra conta apaga a escolha de tema pendente (REQ-THE-03)", async () => {
    chooseTheme("ana", "obsidianChampagne");
    await claimDevice("ana");
    expect(hasPendingTheme()).toBe(true);

    await clearDevice();
    expect(hasPendingTheme()).toBe(false);

    await claimDevice("ana");
    chooseTheme("ana", "obsidianChampagne");
    await claimDevice("bia");
    expect(hasPendingTheme()).toBe(false);
  });

  it("assumir o aparelho não apaga o tema que a própria conta acabou de trazer", async () => {
    adoptTheme("bia", "collectorGallery");
    chooseTheme("bia", "obsidianChampagne");
    await claimDevice("bia");

    expect(themeInUse("bia")).toBe("obsidianChampagne");
    expect(hasPendingTheme()).toBe(true);
  });
});
