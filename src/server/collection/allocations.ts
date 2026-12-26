import "server-only";

import { getDb } from "../db";

/** O que cada alocação, ou carta de fora, precisa trazer do banco para `sumByDeck`. */
export const allocationSelect = {
  quantity: true,
  deck: { select: { id: true, name: true } },
} as const;

export type DeckCopies = { name: string; quantity: number };

/**
 * Cópias em cada deck, em ordem alfabética. Um deck pode ter mais de uma linha: uma por item e por
 * parte, principais ou sideboard.
 */
export function sumByDeck(
  allocations: { quantity: number; deck: { id: string; name: string } }[],
): DeckCopies[] {
  return [...Map.groupBy(allocations, ({ deck }) => deck.id).values()]
    .map((same) => ({
      name: same[0]!.deck.name,
      quantity: same.reduce((sum, { quantity }) => sum + quantity, 0),
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
}

export type OwnedCopies = {
  /** Cópias da pessoa, somando todas as edições. */
  owned: number;
  /** Também os decks que usam a carta sem ela estar na coleção. */
  decks: DeckCopies[];
};

/** O que a conta tem de cada carta. Devolve uma função, que responde também pelas que ela não tem. */
export async function findOwned(userId: string, oracleIds: string[]) {
  const card = { oracleId: { in: oracleIds } };
  const [items, outside] = await Promise.all([
    getDb().collectionItem.findMany({
      where: { userId, card },
      select: {
        quantity: true,
        card: { select: { oracleId: true } },
        allocations: { where: { deck: { userId } }, select: allocationSelect },
      },
    }),
    getDb().outsideCard.findMany({
      where: { deck: { userId }, card },
      select: { ...allocationSelect, card: { select: { oracleId: true } } },
    }),
  ]);
  const itemsOf = Map.groupBy(items, (item) => item.card.oracleId);
  const outsideOf = Map.groupBy(outside, (one) => one.card.oracleId);

  return (oracleId: string): OwnedCopies => {
    const own = itemsOf.get(oracleId) ?? [];
    return {
      owned: own.reduce((sum, { quantity }) => sum + quantity, 0),
      decks: sumByDeck([
        ...own.flatMap(({ allocations }) => allocations),
        ...(outsideOf.get(oracleId) ?? []),
      ]),
    };
  };
}
