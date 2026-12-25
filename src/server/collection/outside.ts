import "server-only";

import type { Transaction } from "./write";

/**
 * Usa as cópias livres de um item no lugar das cartas de fora da coleção, em qualquer edição da mesma
 * carta. Nunca passa das cópias livres, para não criar falta em outro deck. Sem cópias para todos, vai
 * primeiro para o deck mais antigo e, nele, para o comandante, as principais e o sideboard.
 * Com `deckId`, só mexe naquele deck.
 */
export async function claimFreeCopies(
  db: Transaction,
  userId: string,
  itemId: string,
  deckId?: string,
) {
  const item = await db.collectionItem.findUniqueOrThrow({
    where: { id: itemId, userId },
    select: {
      quantity: true,
      card: { select: { oracleId: true } },
      allocations: { select: { quantity: true } },
    },
  });
  let free = item.allocations.reduce((left, { quantity }) => left - quantity, item.quantity);
  if (free <= 0) return;

  const outside = await db.outsideCard.findMany({
    where: { deckId, deck: { userId }, card: { oracleId: item.card.oracleId } },
    orderBy: [
      { deck: { createdAt: "asc" } },
      { deckId: "asc" },
      { commander: "desc" },
      { board: "asc" },
      { cardId: "asc" },
    ],
  });
  for (const { quantity, commander, ...row } of outside) {
    if (free <= 0) return;
    const taken = Math.min(free, quantity);
    free -= taken;

    const { cardId, ...place } = row;
    await db.allocation.upsert({
      where: { deckId_itemId_board: { ...place, itemId } },
      create: { ...place, itemId, quantity: taken, commander },
      update: { quantity: { increment: taken }, ...(commander && { commander }) },
    });
    const where = { deckId_cardId_board: { ...place, cardId } };
    if (taken === quantity) await db.outsideCard.delete({ where });
    // A marca de comandante foi com as cópias da pessoa: nas duas linhas, contaria dois.
    else {
      await db.outsideCard.update({
        where,
        data: { quantity: quantity - taken, commander: false },
      });
    }
  }
}

/** Antes de remover o item, deixa nos decks a mesma carta, como de fora da coleção (REQ-COL-05). */
export const keepInDecks = (db: Transaction, itemId: string) => db.$executeRaw`
  INSERT INTO "outside_card" ("deckId", "cardId", "board", "quantity", "commander")
  SELECT "allocation"."deckId", "item"."cardId", "allocation"."board", "allocation"."quantity",
    "allocation"."commander"
  FROM "allocation" JOIN "collection_item" AS "item" ON "item"."id" = "allocation"."itemId"
  WHERE "item"."id" = ${itemId}::uuid
  ON CONFLICT ("deckId", "cardId", "board")
  DO UPDATE SET
    "quantity" = "outside_card"."quantity" + excluded."quantity",
    "commander" = "outside_card"."commander" OR excluded."commander"`;
