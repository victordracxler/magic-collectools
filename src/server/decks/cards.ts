import "server-only";

import { z } from "zod";
import { BOARDS, isCommander, MAX_COMMANDERS, type Board } from "@/lib/decks";

import { allocationSelect, sumByDeck, type DeckCopies } from "../collection/allocations";
import { CollectionError } from "../collection/errors";
import { insertItem, itemInput } from "../collection/items";
import { claimFreeCopies } from "../collection/outside";
import { writeCollection, type Transaction } from "../collection/write";
import { findDeck } from "./decks";

const board = z.enum(BOARDS);
const copies = z.int().min(1).max(9999);

export const boardInput = board;
export const deckCardInput = z.union([
  /** Uma carta da coleção. */
  z.strictObject({ itemId: z.guid(), quantity: copies, board }),
  /** Uma carta qualquer: o app escolhe a edição. */
  z.strictObject({ oracleId: z.guid(), quantity: copies, board }),
  /** Uma carta que entra também na coleção, com a mesma quantidade. */
  z.strictObject({ item: itemInput.omit({ quantity: true }), quantity: copies, board }),
]);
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
  input: DeckCardInput,
): Promise<{ quantity: number; shortage: Shortage | null }> {
  const { quantity, board } = input;
  return writeCollection(userId, async (db) => {
    await findDeck(db, userId, deckId);
    if ("oracleId" in input) return addOutside(db, userId, { ...input, deckId });

    const itemId = "item" in input ? await register(db, userId, input) : input.itemId;
    const owned = await db.collectionItem.count({ where: { id: itemId, userId } });
    if (owned === 0) throw new CollectionError("ITEM_NOT_FOUND");

    const added = await put(db, { deckId, id: itemId, board, outside: false }, quantity);
    return { quantity: added.quantity, shortage: await findShortage(db, deckId, itemId) };
  });
}

type Registered = Extract<DeckCardInput, { item: unknown }>;
const register = async (db: Transaction, userId: string, { item, quantity }: Registered) =>
  (await insertItem(db, userId, { ...item, quantity })).id;

/** Se a pessoa tem cópias livres da carta, em qualquer edição, o deck usa essas primeiro. */
async function addOutside(
  db: Transaction,
  userId: string,
  {
    deckId,
    oracleId,
    quantity,
    board,
  }: { deckId: string; oracleId: string } & Pick<DeckCardInput, "quantity" | "board">,
) {
  // A mais nova com imagem, em inglês; outro idioma só se a carta não existir em inglês.
  const [card] = await db.$queryRaw<{ id: string }[]>`
    SELECT "id" FROM "card"
    WHERE "oracleId" = ${oracleId}::uuid AND NOT "replaced"
    ORDER BY "lang" = 'en' DESC, "imageUrl" IS NULL, "releasedAt" DESC, "id"
    LIMIT 1`;
  if (!card) throw new CollectionError("CARD_NOT_FOUND");
  await put(db, { deckId, id: card.id, board, outside: true }, quantity);

  const items = await db.collectionItem.findMany({
    where: { userId, card: { oracleId } },
    select: { id: true, cardId: true },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
  });
  const same = items.filter(({ cardId }) => cardId === card.id);
  for (const { id } of new Set([...same, ...items])) await claimFreeCopies(db, userId, id, deckId);

  const [inDeck, outside] = await Promise.all([
    db.allocation.aggregate({
      where: { deckId, board, item: { card: { oracleId } } },
      _sum: { quantity: true },
    }),
    db.outsideCard.aggregate({
      where: { deckId, board, card: { oracleId } },
      _sum: { quantity: true },
    }),
  ]);
  return {
    quantity: (inDeck._sum.quantity ?? 0) + (outside._sum.quantity ?? 0),
    shortage: null,
  };
}

/** `id` é o do item ou, para uma carta de fora da coleção, o da impressão. */
export function updateCard(
  userId: string,
  deckId: string,
  id: string,
  { board, ...change }: DeckCardChange,
): Promise<{ shortage: Shortage | null }> {
  return writeCollection(userId, async (db) => {
    const deck = await findDeck(db, userId, deckId);
    const { row, ...current } = await findCard(db, deckId, id, board);

    if ("quantity" in change) {
      await update(db, row, change);
      const increased = change.quantity > current.quantity && !row.outside;
      return { shortage: increased ? await findShortage(db, deckId, id) : null };
    }
    if ("move" in change) {
      const left = current.quantity - change.move;
      if (left > 0) await update(db, row, { quantity: left });
      else await remove(db, row);
      // A linha nova nasce sem a marca de comandante, que só existe entre as principais.
      const other = board === "main" ? "side" : "main";
      await put(db, { ...row, board: other }, Math.min(change.move, current.quantity));
      return { shortage: null };
    }
    if (change.commander) await checkCommander(db, deck, row);
    await update(db, row, change);
    return { shortage: null };
  });
}

/** Tira do deck todas as cópias de uma parte; a coleção não muda. */
export function removeCard(userId: string, deckId: string, id: string, board: Board) {
  return writeCollection(userId, async (db) => {
    await findDeck(db, userId, deckId);
    const { row } = await findCard(db, deckId, id, board);
    await remove(db, row);
  });
}

/** Uma linha de `Allocation` ou, com `outside`, de `OutsideCard`. */
type Row = { deckId: string; id: string; board: Board; outside: boolean };

const ownKey = ({ deckId, id, board }: Row) => ({
  deckId_itemId_board: { deckId, itemId: id, board },
});
const outsideKey = ({ deckId, id, board }: Row) => ({
  deckId_cardId_board: { deckId, cardId: id, board },
});

const put = (db: Transaction, row: Row, quantity: number): Promise<{ quantity: number }> => {
  const update = { quantity: { increment: quantity } };
  const { deckId, id, board } = row;
  return row.outside
    ? db.outsideCard.upsert({
        where: outsideKey(row),
        create: { deckId, cardId: id, board, quantity },
        update,
      })
    : db.allocation.upsert({
        where: ownKey(row),
        create: { deckId, itemId: id, board, quantity },
        update,
      });
};

const update = (
  db: Transaction,
  row: Row,
  data: { quantity: number } | { commander: boolean },
): Promise<unknown> =>
  row.outside
    ? db.outsideCard.update({ where: outsideKey(row), data })
    : db.allocation.update({ where: ownKey(row), data });

const remove = (db: Transaction, row: Row): Promise<unknown> =>
  row.outside
    ? db.outsideCard.delete({ where: outsideKey(row) })
    : db.allocation.delete({ where: ownKey(row) });

/** O deck já foi conferido, e só tem itens da mesma conta. */
async function findCard(db: Transaction, deckId: string, id: string, board: Board) {
  const row = { deckId, id, board, outside: false };
  const own = await db.allocation.findUnique({ where: ownKey(row) });
  if (own) return { row, quantity: own.quantity };
  const outside = await db.outsideCard.findUnique({ where: outsideKey(row) });
  if (outside) return { row: { ...row, outside: true }, quantity: outside.quantity };
  throw new CollectionError("CARD_NOT_IN_DECK");
}

async function checkCommander(db: Transaction, deck: { format: string }, row: Row) {
  if (!isCommander(deck.format) || row.board !== "main") {
    throw new CollectionError("COMMANDER_UNAVAILABLE");
  }
  const { deckId, id } = row;
  const own = await db.allocation.count({
    where: { deckId, commander: true, itemId: { not: id } },
  });
  const outside = await db.outsideCard.count({
    where: { deckId, commander: true, cardId: { not: id } },
  });
  if (own + outside >= MAX_COMMANDERS) throw new CollectionError("COMMANDER_LIMIT");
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
