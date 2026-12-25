import "server-only";

import { Prisma } from "@/generated/prisma/client";

import { getDb } from "../db";

export type Transaction = Prisma.TransactionClient;

/**
 * Toda gravação na coleção passa por aqui, uma por vez em cada conta. Assim, conferir se existe um
 * item idêntico e gravar não disputam com outra aba ou aparelho.
 */
export function writeCollection<T>(userId: string, run: (db: Transaction) => Promise<T>) {
  return getDb().$transaction(async (db) => {
    // NO KEY UPDATE não atrapalha quem só referencia a conta, como uma sessão nova.
    await db.$executeRaw`SELECT 1 FROM "user" WHERE "id" = ${userId} FOR NO KEY UPDATE`;
    return run(db);
  });
}

/**
 * Junta itens que ficaram idênticos: soma quantidades e alocações no que fica e apaga o outro. Cada
 * parte do deck soma em separado, e a carta que sobra é comandante se uma das duas era.
 * `pairs` é uma consulta com as colunas `from` e `to`, em que cada item aparece em um só par: dois
 * `from` para o mesmo `to` perderiam cópias.
 */
export async function mergeItems(db: Transaction, pairs: Prisma.Sql) {
  await db.$executeRaw`
    INSERT INTO "allocation" ("deckId", "itemId", "board", "quantity", "commander")
    SELECT "allocation"."deckId", "pair"."to", "allocation"."board", "allocation"."quantity",
      "allocation"."commander"
    FROM "allocation" JOIN (${pairs}) AS "pair" ON "pair"."from" = "allocation"."itemId"
    ON CONFLICT ("deckId", "itemId", "board")
    DO UPDATE SET
      "quantity" = "allocation"."quantity" + excluded."quantity",
      "commander" = "allocation"."commander" OR excluded."commander"`;
  await db.$executeRaw`
    UPDATE "collection_item" AS "kept"
    SET "quantity" = "kept"."quantity" + "gone"."quantity", "updatedAt" = now()
    FROM (${pairs}) AS "pair" JOIN "collection_item" AS "gone" ON "gone"."id" = "pair"."from"
    WHERE "kept"."id" = "pair"."to"`;
  await db.$executeRaw`
    DELETE FROM "collection_item" USING (${pairs}) AS "pair"
    WHERE "collection_item"."id" = "pair"."from"`;
}
