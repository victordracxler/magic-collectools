import { compareCards } from "./collection-view";
import type { CardProblem } from "./deck-rules";
import type { Board } from "./decks";
import type { OfflineCard } from "./offline/snapshot";

/** Uma carta em uma parte do deck. */
export type DeckCard = {
  /** `id` é o do item da coleção ou, para uma carta de fora dela, o da impressão. */
  card: Pick<
    OfflineCard,
    | "id"
    | "oracleId"
    | "name"
    | "printedName"
    | "setCode"
    | "setName"
    | "collectorNumber"
    | "imageUrl"
    | "imageBackUrl"
    | "englishText"
  >;
  /** O item da coleção, com quantas cópias a pessoa possui; nulo se a carta é de fora dela. */
  copy: Pick<OfflineCard, "quantity" | "finish" | "condition" | "language"> | null;
  /** Tipo em inglês, que toda impressão tem na base. */
  typeLine: string | null;
  board: Board;
  /** Cópias nesta parte do deck. */
  quantity: number;
  commander: boolean;
  /** O que esta carta infringe no formato do deck; vazia se nada. */
  problems: CardProblem[];
};

/** Ordem em que o tipo decide o grupo: um terreno artefato é terreno. */
const PRECEDENCE = [
  "land",
  "creature",
  "planeswalker",
  "battle",
  "instant",
  "sorcery",
  "artifact",
  "enchantment",
] as const;
export type CardType = (typeof PRECEDENCE)[number] | "other";

/** Ordem na tela: os terrenos vêm depois do que se joga com eles. */
const SHOWN: CardType[] = [...PRECEDENCE.slice(1), "land", "other"];

/** Palavras do tipo da frente, sem os subtipos: "Basic Land" em "Basic Land — Forest". */
export const mainTypes = (typeLine: string | null) =>
  (typeLine ?? "").split(" // ")[0]!.split("—")[0]!.toLowerCase().trim().split(/\s+/);

export function isBasicLand(typeLine: string | null) {
  const words = mainTypes(typeLine);
  return words.includes("basic") && words.includes("land");
}

/** A carta que falta à pessoa. Terrenos básicos ficam de fora: quase ninguém os cadastra. */
export const isMissing = ({ copy, typeLine }: Pick<DeckCard, "copy" | "typeLine">) =>
  copy === null && !isBasicLand(typeLine);

export function typeOf(typeLine: string | null): CardType {
  const words = mainTypes(typeLine);
  return PRECEDENCE.find((type) => words.includes(type)) ?? "other";
}

export const countCopies = (cards: DeckCard[]) =>
  cards.reduce((sum, { quantity }) => sum + quantity, 0);

const inOrder = (cards: DeckCard[]) => cards.toSorted((a, b) => compareCards(a.card, b.card));

export type TypeGroup = { type: CardType; copies: number; cards: DeckCard[] };

/** As principais por tipo, sem os comandantes, que têm lugar próprio. Grupo vazio não aparece. */
export function groupByType(cards: DeckCard[]): TypeGroup[] {
  const others = cards.filter(({ board, commander }) => board === "main" && !commander);
  const byType = Map.groupBy(others, ({ typeLine }) => typeOf(typeLine));
  return SHOWN.flatMap((type) => {
    const group = byType.get(type);
    return group ? { type, copies: countCopies(group), cards: inOrder(group) } : [];
  });
}

/** O deck na ordem em que a tela o mostra. */
export const sectionsOf = (cards: DeckCard[]) => ({
  commanders: inOrder(cards.filter(({ commander }) => commander)),
  groups: groupByType(cards),
  side: inOrder(cards.filter(({ board }) => board === "side")),
});
