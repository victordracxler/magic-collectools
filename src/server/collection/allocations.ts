import "server-only";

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
