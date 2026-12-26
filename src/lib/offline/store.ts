import Dexie, { type Table } from "dexie";

import { IMAGE_CACHE, SNAPSHOT_VERSION, type OfflineCard, type Snapshot } from "./snapshot";
import { forgetTheme } from "./theme-choice";

/** `owner` diz de quem é o aparelho agora; só ele pode gravar uma cópia. */
type Meta =
  | { key: "owner"; userId: string }
  | ({ key: "snapshot" } & Pick<Snapshot, "version" | "syncedAt" | "subtypeNames">);

const db = new Dexie("magic-collectools") as Dexie & {
  meta: Table<Meta, string>;
  cards: Table<OfflineCard, string>;
};
db.version(1).stores({ meta: "key", cards: "id" });

export async function readOwner() {
  const owner = await db.meta.get("owner");
  return owner?.key === "owner" ? owner.userId : undefined;
}

export const isOwner = async (userId: string) => (await readOwner()) === userId;

/** Marca o usuário como dono do aparelho e apaga o que outra conta tenha deixado. */
export async function claimDevice(userId: string) {
  if (await isOwner(userId)) return;
  forgetTheme({ except: userId });
  await clearCopy();
  await db.meta.put({ key: "owner", userId });
}

/**
 * Apaga o tema, a cópia e as imagens. Sem dono, uma sincronização em andamento não grava mais nada.
 */
export async function clearDevice() {
  forgetTheme();
  await clearCopy();
}

async function clearCopy() {
  await db.transaction("rw", db.meta, db.cards, async () => {
    await db.meta.clear();
    await db.cards.clear();
  });
  await caches.delete(IMAGE_CACHE);
}

/** Atraso máximo esperado de uma resposta. Diferença maior é relógio do servidor corrigido. */
const LATE_MS = 60_000;

/**
 * Troca a cópia inteira em uma transação: ou entra toda, ou a anterior continua. Se outra aba já
 * guardou uma mais nova, ela fica, e o resultado também é `true`.
 */
export async function saveSnapshot({ version, userId, syncedAt, cards, subtypeNames }: Snapshot) {
  if (version !== SNAPSHOT_VERSION) return false;

  return db.transaction("rw", db.meta, db.cards, async () => {
    if (!(await isOwner(userId))) return false;
    const saved = await db.meta.get("snapshot");
    if (saved?.key === "snapshot" && saved.version === version) {
      const lateBy = Date.parse(saved.syncedAt) - Date.parse(syncedAt);
      if (lateBy > 0 && lateBy < LATE_MS) return true;
    }
    await db.cards.clear();
    await db.cards.bulkPut(cards);
    await db.meta.put({ key: "snapshot", version, syncedAt, subtypeNames });
    return true;
  });
}

export async function readSnapshot() {
  return db.transaction("r", db.meta, db.cards, async () => {
    const meta = await db.meta.get("snapshot");
    if (meta?.key !== "snapshot" || meta.version !== SNAPSHOT_VERSION) return null;
    const { syncedAt, subtypeNames } = meta;
    return { syncedAt, subtypeNames, cards: await db.cards.toArray() };
  });
}
