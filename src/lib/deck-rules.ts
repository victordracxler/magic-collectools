import type { Legality } from "./cards";
import { mainTypes } from "./deck-view";
import { isListed, type Board, type Format } from "./decks";

/** O que as regras precisam saber de uma carta em uma parte do deck. */
export type RuleCard = {
  /** O mesmo em todas as edições e idiomas: é ele que diz que duas cópias são da mesma carta. */
  oracleId: string;
  /** O nome que a tela mostra. */
  name: string;
  /** Em inglês. */
  typeLine: string | null;
  /** Texto de regras em inglês, de onde sai o limite próprio de cópias. */
  text: string;
  board: Board;
  quantity: number;
  commander: boolean;
  /** Nulo se a base ainda não tem o dado; nesse caso, a cor também não vale. */
  legalities: Partial<Record<Format, Legality>> | null;
  colorIdentity: string[];
};

type Counted = { name: string; count: number; limit: number };
type Checked = Counted & { oracleId: string };

/** Problemas de uma carta, e não do deck inteiro, do mais forte ao mais fraco. */
const CARD_PROBLEMS = ["banned", "notLegal", "restricted", "copies", "offColor"] as const;
export type CardProblem = (typeof CARD_PROBLEMS)[number];

/** Um motivo, que a tela traduz. */
export type Problem =
  | { code: "tooFew" | "tooMany" | "sideTooMany"; count: number; limit: number }
  | { code: "noCommander" }
  | { code: "copies" | "restricted"; cards: Counted[] }
  | { code: "banned" | "notLegal" | "offColor"; cards: string[] };

export type DeckCheck = {
  /** `unchecked`: o app não conhece as regras do formato. */
  status: "ok" | "incomplete" | "illegal" | "unchecked";
  /** Os que tornam o deck ilegal vêm primeiro. */
  problems: Problem[];
  /** Alguma carta está sem legalidade e cor, e essas regras não foram conferidas por inteiro. */
  missingData: boolean;
};

type Rules = { min: number; max: number; copies: number; side: number | null; commander: boolean };

const CONSTRUCTED: Rules = { min: 60, max: Infinity, copies: 4, side: 15, commander: false };
const RULES: Record<Format, Rules> = {
  // `side: null`: o formato não usa sideboard, que fica como lista de reserva.
  commander: { min: 100, max: 100, copies: 1, side: null, commander: true },
  standard: CONSTRUCTED,
  pioneer: CONSTRUCTED,
  modern: CONSTRUCTED,
  legacy: CONSTRUCTED,
  vintage: CONSTRUCTED,
  pauper: CONSTRUCTED,
};

/** Quantas cartas principais o formato pede; `undefined` se o app não conhece as regras dele. */
export function deckSize(format: string): { min: number; exact: boolean } | undefined {
  if (!isListed(format)) return undefined;
  const { min, max } = RULES[format];
  return { min, exact: min === max };
}

/** Falso se o formato não usa sideboard, que então só serve de lista de reserva. */
export const usesSideboard = (format: string) => !isListed(format) || RULES[format].side !== null;

/** Confere o deck pelas regras do formato. Só informa: nada é gravado nem impedido. */
export function checkDeck(
  format: string,
  cards: RuleCard[],
): DeckCheck & {
  /** Os problemas de cada carta conferida, por `oracleId`; as corretas ficam de fora. */
  flagged: Map<string, CardProblem[]>;
} {
  if (!isListed(format)) {
    return { status: "unchecked", problems: [], missingData: false, flagged: new Map() };
  }
  const rules = RULES[format];
  const main = cards.filter(({ board }) => board === "main");
  const checked = rules.side === null ? main : cards;
  const commanders = main.filter(({ commander }) => commander);
  const byCard = [...Map.groupBy(checked, ({ oracleId }) => oracleId).values()].map((same) => ({
    ...same[0]!,
    count: countCopies(same),
    limit: Infinity,
    // As edições podem diferir, e uma não permitida basta para apontar a carta.
    is: (legality: Legality) => same.some(({ legalities }) => legalities?.[format] === legality),
  }));
  const found: Record<CardProblem, Checked[]> = {
    banned: byCard.filter((card) => card.is("banned")),
    notLegal: byCard.filter((card) => card.is("not_legal")),
    restricted: byCard
      .filter((card) => card.is("restricted") && card.count > 1)
      .map((card) => ({ ...card, limit: 1 })),
    copies: byCard
      // De uma banida nenhuma cópia vale, e a restrita já tem o próprio motivo.
      .filter((card) => !isBasicLand(card) && !card.is("banned") && !card.is("restricted"))
      .map((card) => ({ ...card, limit: ownLimit(card.text) ?? rules.copies }))
      .filter(({ count, limit }) => count > limit),
    offColor: rules.commander ? findOffColor(byCard, commanders) : [],
  };
  const flagged = new Map<string, CardProblem[]>();
  for (const code of CARD_PROBLEMS) {
    for (const { oracleId } of found[code]) {
      flagged.set(oracleId, [...(flagged.get(oracleId) ?? []), code]);
    }
  }

  const mainCount = countCopies(main);
  const sideCount = countCopies(cards) - mainCount;
  const illegal: Problem[] = [
    ...(mainCount > rules.max
      ? [{ code: "tooMany" as const, count: mainCount, limit: rules.max }]
      : []),
    ...(rules.side !== null && sideCount > rules.side
      ? [{ code: "sideTooMany" as const, count: sideCount, limit: rules.side }]
      : []),
    ...CARD_PROBLEMS.filter((code) => found[code].length > 0).map((code): Problem =>
      code === "copies" || code === "restricted"
        ? { code, cards: found[code].map(({ name, count, limit }) => ({ name, count, limit })) }
        : { code, cards: found[code].map(({ name }) => name) },
    ),
  ];
  const incomplete: Problem[] = [
    ...(mainCount < rules.min
      ? [{ code: "tooFew" as const, count: mainCount, limit: rules.min }]
      : []),
    ...(rules.commander && commanders.length === 0 ? [{ code: "noCommander" as const }] : []),
  ];

  return {
    status: illegal.length > 0 ? "illegal" : incomplete.length > 0 ? "incomplete" : "ok",
    problems: [...illegal, ...incomplete],
    missingData: checked.some(({ legalities }) => legalities === null),
    flagged,
  };
}

const countCopies = (cards: RuleCard[]) => cards.reduce((sum, { quantity }) => sum + quantity, 0);

function isBasicLand({ typeLine }: RuleCard) {
  const words = mainTypes(typeLine);
  return words.includes("basic") && words.includes("land");
}

/** Sem comandante, ou sem a cor de um deles, não há com o que comparar. */
function findOffColor<Card extends RuleCard>(cards: Card[], commanders: RuleCard[]) {
  if (commanders.length === 0 || commanders.some(({ legalities }) => legalities === null)) {
    return [];
  }
  const allowed = new Set(commanders.flatMap(({ colorIdentity }) => colorIdentity));
  return cards.filter(
    ({ legalities, colorIdentity }) =>
      legalities !== null && colorIdentity.some((color) => !allowed.has(color)),
  );
}

const NUMBERS = "one two three four five six seven eight nine ten eleven twelve".split(" ");

/** O limite escrito na carta, como "A deck can have up to nine cards named Nazgûl." */
function ownLimit(text: string) {
  const [, amount] =
    /A deck can have (any number of|only one|up to \w+) cards? named/i.exec(text) ?? [];
  if (!amount) return undefined;
  if (/^any/i.test(amount)) return Infinity;
  const word = amount.split(" ").at(-1)!.toLowerCase();
  // Um número por extenso que não esteja na lista cai no limite comum: o pior caso é um aviso a mais.
  return NUMBERS.includes(word) ? NUMBERS.indexOf(word) + 1 : Number(word) || undefined;
}
