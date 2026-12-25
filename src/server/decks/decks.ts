import "server-only";

import { z } from "zod";

import { displayName } from "@/lib/collection-view";
import { DECK_NAME_MAX, FORMAT_NAME_MAX, isCommander, toFormat, type Board } from "@/lib/decks";
import type { OfflineCard } from "@/lib/offline/snapshot";

import { CollectionError } from "../collection/errors";
import { listItems } from "../collection/items";
import { nameInput, toNameKey } from "../collection/names";
import { writeCollection, type Transaction } from "../collection/write";
import { getDb } from "../db";

export const deckInput = z.object({
  name: nameInput(DECK_NAME_MAX),
  /** Um código da lista ou o texto de "Outro"; o que for da lista vira o código dela. */
  format: nameInput(FORMAT_NAME_MAX).transform(toFormat),
});
export type DeckInput = z.input<typeof deckInput>;

const summary = { id: true, name: true, format: true } as const;

export type DeckSummary = {
  id: string;
  name: string;
  format: string;
  commanders: { name: string; imageUrl: string | null }[];
  /** Cópias entre as principais, contando os comandantes, e no sideboard. */
  main: number;
  side: number;
};

export type DeckCard = {
  /** A carta como na coleção; `card.quantity` é quanto a pessoa possui. */
  card: OfflineCard;
  /** Tipo em inglês, que toda impressão tem. */
  typeLine: string | null;
  board: Board;
  /** Cópias nesta parte do deck. */
  quantity: number;
  commander: boolean;
};

export type Deck = { id: string; name: string; format: string; cards: DeckCard[] };

/** Decks da conta em ordem alfabética. */
export async function listDecks(userId: string): Promise<DeckSummary[]> {
  const decks = await loadDecks(userId);
  return decks
    .map(({ id, name, format, cards }) => ({
      id,
      name,
      format,
      commanders: cards
        .filter(({ commander }) => commander)
        .map(({ card }) => ({ name: displayName(card), imageUrl: card.imageUrl })),
      main: countCopies(cards, "main"),
      side: countCopies(cards, "side"),
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR", { numeric: true }));
}

const countCopies = (cards: DeckCard[], board: Board) =>
  cards.reduce((sum, card) => (card.board === board ? sum + card.quantity : sum), 0);

/** Os decks com as cartas; com `id`, só aquele. */
async function loadDecks(userId: string, id?: string): Promise<Deck[]> {
  const [decks, items] = await Promise.all([
    getDb().deck.findMany({
      where: { userId, id },
      select: {
        ...summary,
        allocations: {
          select: {
            itemId: true,
            board: true,
            quantity: true,
            commander: true,
            item: { select: { card: { select: { typeLine: true } } } },
          },
        },
      },
    }),
    listItems(userId, { inDeck: id ?? true }),
  ]);
  const cards = new Map(items.map((item) => [item.id, item]));

  return decks.map(({ allocations, ...deck }) => ({
    ...deck,
    cards: allocations.flatMap(({ itemId, item, board, quantity, commander }) => {
      const card = cards.get(itemId);
      // As duas consultas não são um só instante: o item pode ter saído da coleção entre elas.
      if (!card) return [];
      return [{ card, typeLine: item.card.typeLine, board: board as Board, quantity, commander }];
    }),
  }));
}

export function createDeck(userId: string, input: DeckInput) {
  const { name, format } = deckInput.parse(input);
  return writeCollection(userId, async (db) => {
    const nameKey = await checkName(db, userId, name);
    return db.deck.create({ data: { userId, name, nameKey, format }, select: summary });
  });
}

/** Ao deixar de ser Commander, o deck mantém as cartas, mas nenhuma é mais comandante. */
export function updateDeck(userId: string, id: string, input: Partial<DeckInput>) {
  const { name, format } = deckInput.partial().parse(input);
  return writeCollection(userId, async (db) => {
    await findDeck(db, userId, id);
    const nameKey = name === undefined ? undefined : await checkName(db, userId, name, id);
    if (format !== undefined && !isCommander(format)) {
      await db.allocation.updateMany({ where: { deckId: id }, data: { commander: false } });
    }
    return db.deck.update({ where: { id }, data: { name, nameKey, format }, select: summary });
  });
}

/** As cartas voltam a estar só na coleção: o banco apaga as alocações junto com o deck. */
export function removeDeck(userId: string, id: string) {
  return writeCollection(userId, async (db) => {
    await findDeck(db, userId, id);
    await db.deck.delete({ where: { id } });
  });
}

export async function findDeck(db: Transaction, userId: string, id: string) {
  const deck = await db.deck.findFirst({ where: { id, userId }, select: summary });
  if (!deck) throw new CollectionError("DECK_NOT_FOUND");
  return deck;
}

async function checkName(db: Transaction, userId: string, name: string, ownId?: string) {
  const nameKey = toNameKey(name);
  const existing = await db.deck.findUnique({ where: { userId_nameKey: { userId, nameKey } } });
  if (existing && existing.id !== ownId) throw new CollectionError("DECK_EXISTS");
  return nameKey;
}
