import "server-only";

import { z } from "zod";

import { BOARDS, isCommander, MAX_COMMANDERS, type Board } from "@/lib/decks";

import { allocationSelect, sumByDeck, type DeckCopies } from "../collection/allocations";
import { CollectionError } from "../collection/errors";
import { writeCollection, type Transaction } from "../collection/write";
import { findDeck } from "./decks";

const board = z.enum(BOARDS);
const copies = z.int().min(1).max(9999);

export const boardInput = board;
export const deckCardInput = z.object({ itemId: z.guid(), quantity: copies, board });
export type DeckCardInput = z.infer<typeof deckCardInput>;

/** Cada pedido muda uma coisa só, na parte do deck que ele diz. */
export const deckCardChange = z.union([
  z.strictObject({ board, quantity: copies }),
  /** Quantas cópias vão para a outra parte. */
  z.strictObject({ board, move: copies }),
  z.strictObject({ board, commander: z.boolean() }),
]);
export type DeckCardChange = z.infer<typeof deckCardChange>;

/** Há mais cópias em decks do que na coleção. É um aviso: a alteração já foi gravada. */
export type Shortage = {
  owned: number;
  /** Em todos os decks, contando este. */
  allocated: number;
  otherDecks: DeckCopies[];
};

/** Põe cópias em uma parte do deck, somando às que já estiverem nela. */
export function addCard(
  userId: string,
  deckId: string,
  { itemId, quantity, board }: DeckCardInput,
): Promise<{ quantity: number; shortage: Shortage | null }> {
  return writeCollection(userId, async (db) => {
    await findDeck(db, userId, deckId);
    const owned = await db.collectionItem.count({ where: { id: itemId, userId } });
    if (owned === 0) throw new CollectionError("ITEM_NOT_FOUND");

    const added = await put(db, { deckId, itemId, board }, quantity);
    return { quantity: added.quantity, shortage: await findShortage(db, deckId, itemId) };
  });
}

export function updateCard(
  userId: string,
  deckId: string,
  itemId: string,
  { board, ...change }: DeckCardChange,
): Promise<{ shortage: Shortage | null }> {
  return writeCollection(userId, async (db) => {
    const deck = await findDeck(db, userId, deckId);
    const row = { deckId, itemId, board };
    const current = await findCard(db, row);
    const where = { deckId_itemId_board: row };

    if ("quantity" in change) {
      await db.allocation.update({ where, data: change });
      const increased = change.quantity > current.quantity;
      return { shortage: increased ? await findShortage(db, deckId, itemId) : null };
    }
    if ("move" in change) {
      const left = current.quantity - change.move;
      if (left > 0) await db.allocation.update({ where, data: { quantity: left } });
      else await db.allocation.delete({ where });
      // A linha nova nasce sem a marca de comandante, que só existe entre as principais.
      const other = board === "main" ? "side" : "main";
      await put(db, { ...row, board: other }, Math.min(change.move, current.quantity));
      return { shortage: null };
    }
    if (change.commander) await checkCommander(db, deck, row);
    await db.allocation.update({ where, data: change });
    return { shortage: null };
  });
}

/** Tira do deck todas as cópias de uma parte; a coleção não muda. */
export function removeCard(userId: string, deckId: string, itemId: string, board: Board) {
  return writeCollection(userId, async (db) => {
    await findDeck(db, userId, deckId);
    const row = { deckId, itemId, board };
    await findCard(db, row);
    await db.allocation.delete({ where: { deckId_itemId_board: row } });
  });
}

type Row = { deckId: string; itemId: string; board: Board };

const put = (db: Transaction, row: Row, quantity: number) =>
  db.allocation.upsert({
    where: { deckId_itemId_board: row },
    create: { ...row, quantity },
    update: { quantity: { increment: quantity } },
  });

/** O deck já foi conferido, e só tem itens da mesma conta. */
async function findCard(db: Transaction, row: Row) {
  const card = await db.allocation.findUnique({ where: { deckId_itemId_board: row } });
  if (!card) throw new CollectionError("CARD_NOT_IN_DECK");
  return card;
}

async function checkCommander(db: Transaction, deck: { format: string }, row: Row) {
  if (!isCommander(deck.format) || row.board !== "main") {
    throw new CollectionError("COMMANDER_UNAVAILABLE");
  }
  const others = await db.allocation.count({
    where: { deckId: row.deckId, commander: true, itemId: { not: row.itemId } },
  });
  if (others >= MAX_COMMANDERS) throw new CollectionError("COMMANDER_LIMIT");
}

/** As cópias são contadas por item: outra edição da mesma carta não cobre a falta (CA-DEC-01). */
async function findShortage(
  db: Transaction,
  deckId: string,
  itemId: string,
): Promise<Shortage | null> {
  const { quantity: owned, allocations } = await db.collectionItem.findUniqueOrThrow({
    where: { id: itemId },
    select: { quantity: true, allocations: { select: allocationSelect } },
  });
  const allocated = allocations.reduce((sum, { quantity }) => sum + quantity, 0);
  if (allocated <= owned) return null;
  const others = allocations.filter(({ deck }) => deck.id !== deckId);
  return { owned, allocated, otherDecks: sumByDeck(others) };
}
