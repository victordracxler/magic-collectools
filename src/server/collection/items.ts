import "server-only";

import { randomUUID } from "node:crypto";

import { z } from "zod";

import { Prisma, type Card, type CollectionItem } from "@/generated/prisma/client";
import { pickImages } from "@/lib/card-image";
import { CONDITIONS, FINISHES, LANGUAGES, type CardFace } from "@/lib/cards";
import type { OfflineCard } from "@/lib/offline/snapshot";

import { findPrinting, type Printing } from "../cards/search";
import { getDb } from "../db";
import { allocationSelect, sumByDeck } from "./allocations";
import { CollectionError } from "./errors";
import { claimFreeCopies, keepInDecks } from "./outside";
import { mergeItems, writeCollection, type Transaction } from "./write";

export const itemInput = z.object({
  /** Qualquer idioma da impressão serve; o item guarda sempre a de base. */
  cardId: z.guid(),
  quantity: z.int().min(1).max(9999),
  finish: z.enum(FINISHES),
  /** Near Mint, se não for informada. */
  condition: z.enum(CONDITIONS).optional(),
  language: z.string().min(1),
  /** `null` é sem local. */
  locationId: z.guid().nullable().optional(),
});
export type ItemInput = z.infer<typeof itemInput>;

/**
 * Os itens da conta, na ordem em que entraram, com os dados no idioma de cada cópia. `inDeck` deixa só
 * os que estão em um deck: o do id ou, com `true`, qualquer um.
 */
export async function listItems(
  userId: string,
  { inDeck }: { inDeck?: string | true } = {},
): Promise<OfflineCard[]> {
  const items = await getDb().collectionItem.findMany({
    where: {
      userId,
      ...(inDeck && { allocations: { some: inDeck === true ? {} : { deckId: inDeck } } }),
    },
    include: {
      card: true,
      location: { select: { id: true, name: true } },
      allocations: { select: allocationSelect },
    },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
  });

  type Localized = Pick<Card, "id" | "printedName" | "imageUrl" | "imageBackUrl">;
  const rows = await getDb().$queryRaw<(Localized & { itemId: string })[]>`
    SELECT
      "item"."id" AS "itemId", "own"."id", "own"."printedName", "own"."imageUrl",
      "own"."imageBackUrl"
    FROM "collection_item" AS "item"
    JOIN "card" AS "base" ON "base"."id" = "item"."cardId"
    JOIN "card" AS "own"
      ON "own"."setCode" = "base"."setCode"
      AND "own"."collectorNumber" = "base"."collectorNumber"
      AND "own"."lang" = "item"."language"
      AND NOT "own"."replaced"
    WHERE "item"."userId" = ${userId}
      ${inDeck ? Prisma.sql`AND "item"."id" = ANY (${items.map(({ id }) => id)}::uuid[])` : Prisma.empty}`;
  const localized = new Map(rows.map((row) => [row.itemId, row]));
  const otherFaces = await findEnglishFaces(
    items.flatMap(({ card }) => (card.lang === "en" ? [] : card.oracleId)),
  );

  return items.map(({ card, ...item }) => {
    const own = localized.get(item.id);
    return {
      id: item.id,
      scryfallId: (own ?? card).id,
      oracleId: card.oracleId,
      name: card.name,
      printedName: (own ?? card).printedName,
      setCode: card.setCode,
      setName: card.setName,
      collectorNumber: card.collectorNumber,
      quantity: item.quantity,
      finish: item.finish,
      condition: item.condition,
      language: item.language,
      location: item.location,
      decks: sumByDeck(item.allocations),
      ...pickImages(own, card),
      englishText: toText(card.lang === "en" ? card.faces : otherFaces.get(card.oracleId)),
      typeLine: card.typeLine,
      // O Prisma lê a lista nula como vazia, que é o mesmo que uma carta sem cor.
      colors: card.manaValue === null ? null : card.colors,
      colorIdentity: card.legalities === null ? null : card.colorIdentity,
      manaValue: card.manaValue,
      rarity: card.rarity,
      addedAt: item.createdAt.toISOString(),
    };
  });
}

/** Faces da edição em inglês mais nova, para as cartas cuja impressão não existe em inglês. */
export async function findEnglishFaces(oracleIds: string[]) {
  if (oracleIds.length === 0) return new Map<string, Prisma.JsonValue>();
  const cards = await getDb().card.findMany({
    where: { oracleId: { in: oracleIds }, lang: "en", replaced: false },
    select: { oracleId: true, faces: true },
    // A última de cada carta é a que fica no mapa.
    orderBy: { releasedAt: "asc" },
  });
  return new Map(cards.map(({ oracleId, faces }) => [oracleId, faces]));
}

/** Cartas reversíveis trazem a mesma face duas vezes: o texto aparece uma só. */
export function toText(faces: Prisma.JsonValue | undefined): OfflineCard["englishText"] {
  const texts = new Map<string, { name: string; text: string }>();
  for (const { name, text } of (faces ?? []) as CardFace[]) {
    if (text) texts.set(`${name}\n${text}`, { name, text });
  }
  return [...texts.values()];
}

/** Cria o item ou soma ao idêntico. Os decks que esperavam a carta passam a usar as cópias livres. */
export function addItem(userId: string, input: ItemInput) {
  return writeCollection(userId, async (db) => {
    const item = await insertItem(db, userId, input);
    await claimFreeCopies(db, userId, item.id);
    return item;
  });
}

/** O cadastro em si, para quem já está em uma gravação e vai dar destino às cópias. */
export async function insertItem(db: Transaction, userId: string, input: ItemInput) {
  const { quantity, finish, language, condition = "NM", locationId = null } = input;
  const printing = await getPrinting(db, input.cardId);
  checkFinish(printing, finish);
  checkLanguage(printing, language);
  await checkLocation(db, userId, locationId);
  await moveToBase(db, userId, printing);
  const [item] = await db.$queryRaw<{ id: string; quantity: number }[]>`
      INSERT INTO "collection_item" (
        "id", "userId", "cardId", "quantity", "finish", "condition", "language", "locationId",
        "updatedAt"
      )
      VALUES (
        ${randomUUID()}::uuid, ${userId}, ${printing.cardId}::uuid, ${quantity}, ${finish}, ${condition},
        ${language}, ${locationId}::uuid, now()
      )
      ON CONFLICT ("userId", "cardId", "finish", "condition", "language", "locationId")
      DO UPDATE SET
        "quantity" = "collection_item"."quantity" + excluded."quantity",
        "updatedAt" = excluded."updatedAt"
      RETURNING "id", "quantity"`;
  return item!;
}

/**
 * Altera os atributos enviados. Se o item ficar idêntico a outro, os dois viram um só, e o `id`
 * devolvido é o do que ficou. `overAllocated` traz os decks quando há mais cópias alocadas do que
 * possuídas: é um aviso, a alteração já foi salva.
 */
export async function updateItem(userId: string, id: string, changes: Partial<ItemInput>) {
  return writeCollection(userId, async (db) => {
    const current = await findItem(db, userId, id);
    const { quantity, ...identity } = {
      cardId: changes.cardId ?? current.cardId,
      quantity: changes.quantity ?? current.quantity,
      finish: changes.finish ?? current.finish,
      condition: changes.condition ?? current.condition,
      language: changes.language ?? current.language,
      locationId: changes.locationId === undefined ? current.locationId : changes.locationId,
    };

    // Só confere o que mudou: o Scryfall pode ter corrigido a impressão depois do cadastro.
    const printing = await getPrinting(db, identity.cardId);
    const samePrinting =
      printing.setCode === current.card.setCode &&
      printing.collectorNumber === current.card.collectorNumber;
    if (!samePrinting || identity.finish !== current.finish) {
      checkFinish(printing, identity.finish);
    }
    if (!samePrinting || identity.language !== current.language) {
      checkLanguage(printing, identity.language);
    }
    if (identity.locationId !== current.locationId) {
      await checkLocation(db, userId, identity.locationId);
    }

    await moveToBase(db, userId, printing, id);
    await db.collectionItem.update({ where: { id }, data: { quantity } });
    const keptId = await moveOrMerge(db, userId, id, { ...identity, cardId: printing.cardId });
    if (quantity > current.quantity) await claimFreeCopies(db, userId, keptId);
    return {
      id: keptId,
      merged: keptId !== id,
      overAllocated: await findOverAllocated(db, keptId),
    };
  });
}

/**
 * Com cópias em decks, só remove se `confirmed`; antes disso, devolve os decks afetados. Neles, a
 * carta continua, como de fora da coleção.
 */
export async function removeItem(
  userId: string,
  id: string,
  { confirmed }: { confirmed: boolean },
): Promise<{ removed: true } | { removed: false; decks: string[] }> {
  return writeCollection(userId, async (db) => {
    await findItem(db, userId, id);
    const decks = await findDecks(db, id);
    if (decks.length > 0 && !confirmed) {
      return { removed: false, decks: decks.map(({ name }) => name) };
    }
    await keepInDecks(db, id);
    await db.collectionItem.delete({ where: { id } });
    return { removed: true };
  });
}

async function findItem(db: Transaction, userId: string, id: string) {
  const item = await db.collectionItem.findFirst({
    where: { id, userId },
    include: { card: true },
  });
  if (!item) throw new CollectionError("ITEM_NOT_FOUND");
  return item;
}

const findDecks = async (db: Transaction, itemId: string) =>
  sumByDeck(await db.allocation.findMany({ where: { itemId }, select: allocationSelect }));

async function findOverAllocated(db: Transaction, itemId: string) {
  const { quantity } = await db.collectionItem.findUniqueOrThrow({ where: { id: itemId } });
  const decks = await findDecks(db, itemId);
  const allocated = decks.reduce((sum, deck) => sum + deck.quantity, 0);
  if (allocated <= quantity) return [];
  return decks.map((deck) => ({ deck: deck.name, quantity: deck.quantity }));
}

async function getPrinting(db: Transaction, cardId: string) {
  const printing = await findPrinting(cardId, db);
  if (!printing) throw new CollectionError("CARD_NOT_FOUND");
  return printing;
}

function checkFinish(printing: Printing, finish: string) {
  if (!printing.finishes.includes(finish)) throw new CollectionError("FINISH_UNAVAILABLE");
}

/** Os idiomas da lista valem mesmo sem a carta no Scryfall, que demora a receber as traduzidas. */
function checkLanguage(printing: Printing, language: string) {
  const known: readonly string[] = LANGUAGES;
  if (!known.includes(language) && !printing.languages.includes(language)) {
    throw new CollectionError("LANGUAGE_UNAVAILABLE");
  }
}

/**
 * A impressão de base muda se o Scryfall trocar o registro da carta ou publicar a versão em inglês
 * depois. Leva para a atual os itens da conta que ficaram na antiga, senão eles não se juntariam às
 * cópias novas. `exceptId` é o item em edição, que `updateItem` trata.
 */
async function moveToBase(db: Transaction, userId: string, printing: Printing, exceptId?: string) {
  const { cardId, setCode, collectorNumber } = printing;
  const outdated = await db.collectionItem.findMany({
    where: {
      userId,
      cardId: { not: cardId },
      card: { setCode, collectorNumber },
      id: { not: exceptId },
    },
  });
  for (const { id, finish, condition, language, locationId } of outdated) {
    await moveOrMerge(db, userId, id, { cardId, finish, condition, language, locationId });
  }
}

type Identity = Pick<CollectionItem, "cardId" | "finish" | "condition" | "language" | "locationId">;

/** Muda os atributos do item ou, se já houver um idêntico, junta os dois e devolve o id dele. */
async function moveOrMerge(db: Transaction, userId: string, id: string, identity: Identity) {
  const twin = await db.collectionItem.findFirst({
    where: { userId, ...identity, id: { not: id } },
    select: { id: true },
  });
  if (!twin) {
    await db.collectionItem.update({ where: { id }, data: identity });
    return id;
  }
  await mergeItems(db, Prisma.sql`SELECT ${id}::uuid AS "from", ${twin.id}::uuid AS "to"`);
  return twin.id;
}

async function checkLocation(db: Transaction, userId: string, locationId: string | null) {
  if (locationId === null) return;
  const count = await db.location.count({ where: { id: locationId, userId } });
  if (count === 0) throw new CollectionError("LOCATION_NOT_FOUND");
}
