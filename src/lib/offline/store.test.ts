import "fake-indexeddb/auto";

import { beforeEach, describe, expect, it, vi } from "vitest";

import { SNAPSHOT_VERSION, type OfflineCard, type Snapshot } from "./snapshot";
import { claimDevice, clearDevice, readSnapshot, saveSnapshot } from "./store";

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
  addedAt: "2026-12-21T12:00:00.000Z",
});

const snapshot = (cards: OfflineCard[], userId = "ana"): Snapshot => ({
  version: SNAPSHOT_VERSION,
  userId,
  syncedAt: "2026-12-21T12:00:00.000Z",
  cards,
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
});
