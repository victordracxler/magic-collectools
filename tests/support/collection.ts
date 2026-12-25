import { randomUUID } from "node:crypto";

import { normalizeText } from "@/lib/search";
import { getDb } from "@/server/db";

/** Esvazia a base de cartas e tudo que aponta para ela. */
export async function clearCards() {
  await getDb().collectionItem.deleteMany();
  await getDb().outsideCard.deleteMany();
  await getDb().card.deleteMany();
}

/** Conta sem login, para testar as regras sem passar pelas rotas. */
export async function newUser() {
  const id = randomUUID();
  await getDb().user.create({
    data: { id, username: id, name: id, email: `${id}@example.com`, emailVerified: true },
  });
  return id;
}

/** Uma impressão da base de cartas: por padrão, "Lightning Bolt" em inglês. */
export function newCard(changes: Partial<Parameters<typeof createCard>[0]> = {}) {
  const name = changes.name ?? "Lightning Bolt";
  const printedName = changes.printedName ?? null;
  return createCard({
    id: randomUUID(),
    oracleId: "00000000-0000-4000-9000-000000000001",
    lang: "en",
    name,
    printedName,
    setCode: "2x2",
    setName: "Double Masters 2022",
    collectorNumber: "117",
    releasedAt: new Date("2022-07-08"),
    rarity: "uncommon",
    finishes: ["nonfoil", "foil"],
    imageStatus: "highres_scan",
    search: [name, printedName ?? ""].map(normalizeText).filter(Boolean).join("\n"),
    ...changes,
  });
}
const createCard = (data: Parameters<ReturnType<typeof getDb>["card"]["create"]>[0]["data"]) =>
  getDb().card.create({ data });

/** Um deck criado direto no banco; em `copies`, as cópias de cada item entre as principais. */
export function newDeck(
  userId: string,
  name: string,
  copies: Record<string, number>,
  { side = {}, commanders = [] }: { side?: Record<string, number>; commanders?: string[] } = {},
) {
  const toRows = (board: string, quantities: Record<string, number>) =>
    Object.entries(quantities).map(([itemId, quantity]) => ({
      itemId,
      quantity,
      board,
      commander: board === "main" && commanders.includes(itemId),
    }));
  return getDb().deck.create({
    data: {
      userId,
      name,
      nameKey: normalizeText(name),
      format: "commander",
      allocations: { create: [...toRows("main", copies), ...toRows("side", side)] },
    },
  });
}
