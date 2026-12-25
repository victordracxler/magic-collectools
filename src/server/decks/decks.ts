import "server-only";

import { z } from "zod";

import { Prisma, type Card } from "@/generated/prisma/client";
import { compareCards, displayName } from "@/lib/collection-view";
import { checkDeck, usesSideboard, type DeckCheck, type RuleCard } from "@/lib/deck-rules";
import { DECK_NAME_MAX, FORMAT_NAME_MAX, isCommander, toFormat, type Board } from "@/lib/decks";
import { countCopies, groupByType, type DeckCard, type TypeGroup } from "@/lib/deck-view";

import { CollectionError } from "../collection/errors";
import { findEnglishFaces, listItems, toText } from "../collection/items";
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
  /** Cópias entre as principais por tipo, sem os comandantes. */
  types: Pick<TypeGroup, "type" | "copies">[];
  status: DeckCheck["status"];
};

type LoadedDeck = {
  id: string;
  name: string;
  format: string;
  cards: DeckCard[];
  /** Calculada a cada leitura: uma carta banida hoje muda o deck sem ninguém tocar nele. */
  check: DeckCheck;
};

export type Deck = LoadedDeck & {
  /** Data dos dados do Scryfall usados na conferência, em ISO 8601. */
  cardsUpdatedAt: string | null;
};

/** Decks da conta em ordem alfabética. */
export async function listDecks(userId: string): Promise<DeckSummary[]> {
  const decks = await loadDecks(userId);
  return decks
    .map(({ id, name, format, cards, check }) => ({
      id,
      name,
      format,
      commanders: cards
        .filter(({ commander }) => commander)
        .map(({ card }) => ({ name: displayName(card), imageUrl: card.imageUrl })),
      main: countCopies(cards.filter(({ board }) => board === "main")),
      side: countCopies(cards.filter(({ board }) => board === "side")),
      types: groupByType(cards).map(({ type, copies }) => ({ type, copies })),
      status: check.status,
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR", { numeric: true }));
}

/** Nulo se não existe ou é de outra conta: quem pede não sabe qual dos dois. */
export async function getDeck(userId: string, id: string): Promise<Deck | null> {
  if (!z.guid().safeParse(id).success) return null;
  const [[deck], sync] = await Promise.all([
    loadDecks(userId, id),
    getDb().cardSync.findUnique({ where: { id: 1 }, select: { fileUpdatedAt: true } }),
  ]);
  return deck ? { ...deck, cardsUpdatedAt: sync?.fileUpdatedAt?.toISOString() ?? null } : null;
}

/** Os decks com as cartas; com `id`, só aquele. */
async function loadDecks(userId: string, id?: string): Promise<LoadedDeck[]> {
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
            item: { select: { card: { select: rulesSelect } } },
          },
        },
        outside: { select: { board: true, quantity: true, commander: true, card: true } },
      },
    }),
    listItems(userId, { inDeck: id ?? true }),
  ]);
  const owned = new Map(items.map((item) => [item.id, item]));
  const outsideCards = decks.flatMap(({ outside }) => outside.map(({ card }) => card));
  const inDecks = [
    ...decks.flatMap(({ allocations }) => allocations.map(({ item }) => item.card)),
    ...outsideCards,
  ];
  const [otherRules, otherFaces] = await Promise.all([
    findOtherRules(inDecks.flatMap((card) => (isOutdated(card) ? card.oracleId : []))),
    findEnglishFaces(outsideCards.flatMap((card) => (card.lang === "en" ? [] : card.oracleId))),
  ]);

  const rulesOf = (own: RulesData) =>
    isOutdated(own) ? { ...own, ...otherRules.get(own.oracleId) } : own;

  return decks.map(({ allocations, outside, ...deck }) => {
    const ownCards = allocations.flatMap(({ itemId, item, board, ...one }) => {
      const card = owned.get(itemId);
      // As duas consultas não são um só instante: o item pode ter saído da coleção entre elas.
      if (!card) return [];
      const { quantity, finish, condition, language } = card;
      const copy = { quantity, finish, condition, language };
      return [{ ...one, card, copy, board: board as Board, data: rulesOf(item.card) }];
    });
    const others = outside.map(({ card, board, ...one }) => ({
      ...one,
      card: {
        ...pick(card),
        englishText: toText(card.lang === "en" ? card.faces : otherFaces.get(card.oracleId)),
      },
      copy: null,
      board: board as Board,
      data: rulesOf(card),
    }));
    const cards = [...ownCards, ...others].sort((a, b) => compareCards(a.card, b.card));
    const { flagged, ...check } = checkDeck(deck.format, cards.map(toRuleCard));
    const isChecked = (board: Board) => board === "main" || usesSideboard(deck.format);
    return {
      ...deck,
      cards: cards.map(({ data, ...one }) => ({
        ...one,
        typeLine: data.typeLine,
        problems: (isChecked(one.board) && flagged.get(one.card.oracleId)) || [],
      })),
      check,
    };
  });
}

const pick = (card: Card) => ({
  id: card.id,
  oracleId: card.oracleId,
  name: card.name,
  printedName: card.printedName,
  setCode: card.setCode,
  setName: card.setName,
  collectorNumber: card.collectorNumber,
  imageUrl: card.imageUrl,
  imageBackUrl: card.imageBackUrl,
});

const rulesSelect = {
  oracleId: true,
  typeLine: true,
  legalities: true,
  colorIdentity: true,
  replaced: true,
} as const;
type RulesData = Pick<Card, keyof typeof rulesSelect>;

/** Sem os dados, ou com os de quando o Scryfall trocou o registro: a carga não o alcança mais. */
const isOutdated = ({ legalities, replaced }: RulesData) => replaced || legalities === null;

/** Legalidade e cor de outra edição, de preferência atual. São da carta, iguais em todas. */
async function findOtherRules(oracleIds: string[]) {
  if (oracleIds.length === 0) return new Map<string, Pick<Card, "legalities" | "colorIdentity">>();
  const cards = await getDb().card.findMany({
    where: { oracleId: { in: oracleIds }, legalities: { not: Prisma.AnyNull } },
    select: { oracleId: true, legalities: true, colorIdentity: true },
    distinct: ["oracleId"],
    orderBy: [{ replaced: "asc" }, { releasedAt: "desc" }],
  });
  return new Map(
    cards.map(({ oracleId, legalities, colorIdentity }) => [
      oracleId,
      { legalities, colorIdentity },
    ]),
  );
}

function toRuleCard({
  card,
  data,
  ...one
}: Omit<DeckCard, "typeLine" | "problems"> & {
  data: RulesData;
}): RuleCard {
  return {
    ...one,
    oracleId: card.oracleId,
    name: displayName(card),
    typeLine: data.typeLine,
    text: card.englishText.map(({ text }) => text).join("\n"),
    legalities: data.legalities as RuleCard["legalities"],
    colorIdentity: data.colorIdentity,
  };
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
      const all = { where: { deckId: id }, data: { commander: false } };
      await db.allocation.updateMany(all);
      await db.outsideCard.updateMany(all);
    }
    return db.deck.update({ where: { id }, data: { name, nameKey, format }, select: summary });
  });
}

/** As cartas voltam a estar só na coleção: o banco apaga o resto junto com o deck. */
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
