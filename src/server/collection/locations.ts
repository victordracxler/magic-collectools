import "server-only";

import { z } from "zod";

import { Prisma } from "@/generated/prisma/client";

import { getDb } from "../db";
import { CollectionError } from "./errors";
import { nameInput, toNameKey } from "./names";
import { mergeItems, writeCollection, type Transaction } from "./write";

export const locationInput = z.object({ name: nameInput(60) });

/** Locais da conta em ordem alfabética, com a quantidade de itens de cada um. */
export async function listLocations(userId: string) {
  const locations = await getDb().location.findMany({
    where: { userId },
    orderBy: { nameKey: "asc" },
    select: { id: true, name: true, _count: { select: { items: true } } },
  });
  return locations.map(({ id, name, _count }) => ({ id, name, itemCount: _count.items }));
}

export function createLocation(userId: string, name: string) {
  return writeCollection(userId, async (db) => {
    const data = await checkName(db, userId, name);
    return db.location.create({ data: { userId, ...data }, select: { id: true, name: true } });
  });
}

export function renameLocation(userId: string, id: string, name: string) {
  return writeCollection(userId, async (db) => {
    await checkOwner(db, userId, id);
    const data = await checkName(db, userId, name, id);
    return db.location.update({ where: { id }, data, select: { id: true, name: true } });
  });
}

/** Os itens do local ficam sem local e se juntam aos que já forem idênticos. */
export function removeLocation(userId: string, id: string) {
  return writeCollection(userId, async (db) => {
    await checkOwner(db, userId, id);
    await mergeItems(
      db,
      Prisma.sql`
        SELECT "inside"."id" AS "from", "loose"."id" AS "to"
        FROM "collection_item" AS "inside" JOIN "collection_item" AS "loose"
          USING ("userId", "cardId", "finish", "condition", "language")
        WHERE "inside"."locationId" = ${id}::uuid AND "loose"."locationId" IS NULL`,
    );
    await db.collectionItem.updateMany({ where: { locationId: id }, data: { locationId: null } });
    await db.location.delete({ where: { id } });
  });
}

async function checkOwner(db: Transaction, userId: string, id: string) {
  const count = await db.location.count({ where: { id, userId } });
  if (count === 0) throw new CollectionError("LOCATION_NOT_FOUND");
}

async function checkName(db: Transaction, userId: string, rawName: string, ownId?: string) {
  const { name } = locationInput.parse({ name: rawName });
  const nameKey = toNameKey(name);
  const existing = await db.location.findUnique({ where: { userId_nameKey: { userId, nameKey } } });
  if (existing && existing.id !== ownId) throw new CollectionError("LOCATION_EXISTS");
  return { name, nameKey };
}
