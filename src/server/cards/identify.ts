import "server-only";

import { z } from "zod";

import { pickImages } from "@/lib/card-image";
import { LANGUAGES } from "@/lib/cards";

import { getDb } from "../db";
import { toSearchText } from "./search";

const lines = z.array(z.string().max(200)).max(20);
/** O texto que o celular leu em uma carta, de cima para baixo; a imagem nunca vem (REQ-SCA-03). */
export const cardTextInput = z.strictObject({ title: lines, footer: lines });
export type CardTextInput = z.infer<typeof cardTextInput>;

export type IdentifiedCard = {
  oracleId: string;
  /** A impressão de base, que é a que um item da coleção guarda. */
  cardId: string;
  name: string;
  /** Só se existir no idioma da cópia. */
  printedName: string | null;
  setCode: string;
  setName: string;
  collectorNumber: string;
  imageUrl: string | null;
  imageBackUrl: string | null;
  language: string;
  /** Falso quando o rodapé não bastou para saber a edição, e veio a mais provável. */
  sure: boolean;
};

export async function identifyCard({
  title,
  footer,
}: CardTextInput): Promise<IdentifiedCard | null> {
  const match = await findName(title);
  if (!match) return null;
  return findEdition(match, footer.join("\n").toUpperCase());
}

/** Semelhança mínima entre o nome lido e o da carta; em nomes curtos, nenhum erro passa. */
const MIN_SIMILARITY = 0.8;
const SHORT_NAME = 5;
/** Textos comparados por pedido: um símbolo lido como letras não pode custar uma busca a mais. */
const MAX_TEXTS = 4;

type NameMatch = {
  text: string;
  similarity: number;
  /** Idiomas em que a carta tem exatamente o nome achado. Nomes iguais podem ser de mais de uma. */
  cards: Map<string, Set<string>>;
};

async function findName(title: string[]): Promise<NameMatch | null> {
  const texts = candidateTexts(title);
  const matches = await Promise.all(texts.map(matchName));
  // Entre textos da mesma carta, vale o que explica mais letras: "Treasonous Ogre", não "Ogre".
  const letters = (match: NameMatch) => match.similarity * match.text.length;
  return matches.reduce(
    (best, match) => (match && (!best || letters(match) > letters(best)) ? match : best),
    null,
  );
}

/** Cada linha e, para os títulos em duas, cada par nas duas ordens: a inclinação pode invertê-las. */
function candidateTexts(title: string[]) {
  const readable = title.map(toComparable).filter((text) => /[a-z]{3}/.test(text));
  const pairs = readable.flatMap((first, index) =>
    readable.flatMap((second, other) => (index === other ? [] : `${first} ${second}`)),
  );
  return [...new Set([...readable, ...pairs])].slice(0, MAX_TEXTS);
}

/** Só letras, números e apóstrofos: a pontuação é o que a leitura mais erra. */
const toComparable = (text: string) =>
  toSearchText(text.replace(/[’‘`´]/g, "'"))
    .replace(/[^a-z0-9' ]+/g, " ")
    .replace(/ +/g, " ")
    .trim();

async function matchName(text: string): Promise<NameMatch | null> {
  type Row = { oracleId: string; lang: string; name: string; printedName: string | null };
  // O índice traz os que contêm algo parecido; o nome inteiro é comparado aqui.
  const rows = await getDb().$queryRaw<Row[]>`
    SELECT "oracleId", "lang", "name", "printedName"
    FROM "card"
    WHERE ${text} <% "search" AND NOT "replaced"
    GROUP BY "oracleId", "lang", "name", "printedName"`;

  let best: NameMatch | null = null;
  for (const { oracleId, lang, name, printedName } of rows) {
    const names = [
      ...facesOf(name).map((one) => [one, "en"] as const),
      ...(printedName ? facesOf(printedName).map((one) => [one, lang] as const) : []),
    ];
    for (const [candidate, language] of names) {
      const similarity = compare(text, candidate);
      if (similarity < (candidate.length <= SHORT_NAME ? 1 : MIN_SIMILARITY)) continue;
      if (!best || similarity > best.similarity) {
        best = { text: candidate, similarity, cards: new Map() };
      }
      if (best.text !== candidate) continue;
      const languages = best.cards.get(oracleId) ?? new Set();
      best.cards.set(oracleId, languages.add(language));
    }
  }
  return best;
}

/** O nome inteiro e o da frente, que é o que se vê em uma dupla face. */
function facesOf(name: string) {
  const [front, ...others] = name.split(" // ");
  return [...(others.length > 0 ? [name] : []), front!].map(toComparable).filter(Boolean);
}

/** De 0 a 1, pela quantidade de letras a trocar, tirar ou acrescentar. */
function compare(a: string, b: string) {
  const longest = Math.max(a.length, b.length);
  if (Math.abs(a.length - b.length) / longest > 1 - MIN_SIMILARITY) return 0;
  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let row = 1; row <= a.length; row++) {
    const current = [row];
    for (let column = 1; column <= b.length; column++) {
      current[column] = Math.min(
        previous[column]! + 1,
        current[column - 1]! + 1,
        previous[column - 1]! + (a[row - 1] === b[column - 1] ? 0 : 1),
      );
    }
    previous = current;
  }
  return 1 - previous[b.length]! / longest;
}

/** Pontos de cada pista do rodapé; a partir de `SURE`, uma impressão que se destaca é segura. */
const POINTS = { set: 3, number: 2, gluedNumber: 1, year: 1 };
const SURE = 2;

async function findEdition(match: NameMatch, footer: string): Promise<IdentifiedCard> {
  const cards = await getDb().card.findMany({
    where: { oracleId: { in: [...match.cards.keys()] }, replaced: false },
    select: {
      id: true,
      oracleId: true,
      lang: true,
      name: true,
      printedName: true,
      setCode: true,
      setName: true,
      collectorNumber: true,
      releasedAt: true,
      typeLine: true,
      imageUrl: true,
      imageBackUrl: true,
    },
  });
  const clues = readFooter(footer);
  const editions = [
    ...Map.groupBy(cards, (card) => `${card.setCode}|${card.collectorNumber}`).values(),
  ]
    .map((printings) => {
      const card = printings[0]!;
      const printed = findLanguage(footer, card.setCode);
      const number = Number.parseInt(card.collectorNumber.replace(/^\D+/, ""), 10);
      const points =
        (printed ? POINTS.set : 0) +
        (clues.numbers.has(number)
          ? POINTS.number
          : number >= 10 && clues.glued.some((digits) => digits.startsWith(String(number)))
            ? POINTS.gluedNumber
            : 0) +
        (card.releasedAt.getUTCFullYear() === clues.year ? POINTS.year : 0);
      return { card, printings, printed, points, variant: isVariant(card) };
    })
    .sort(
      (a, b) =>
        b.points - a.points ||
        Number(a.variant) - Number(b.variant) ||
        b.card.releasedAt.getTime() - a.card.releasedAt.getTime(),
    );

  const [top, next] = editions as [(typeof editions)[number], (typeof editions)[number]?];
  const regular = editions.filter(({ variant }) => !variant);
  const standsOut = !next || top.points > next.points || (!top.variant && next.variant);
  const sure = (regular.length === 1 && regular[0] === top) || (standsOut && top.points >= SURE);

  const { card, printings } = top;
  const language = top.printed ?? guessLanguage(match.cards.get(card.oracleId)!);
  const base = printings.find(({ lang }) => lang === "en") ?? card;
  const own = printings.find(({ lang }) => lang === language);
  return {
    oracleId: card.oracleId,
    cardId: base.id,
    name: card.name,
    printedName: own?.printedName ?? null,
    setCode: card.setCode,
    setName: card.setName,
    collectorNumber: card.collectorNumber,
    ...pickImages(own, base),
    language,
    sure,
  };
}

/**
 * Promocionais repetem o número da comum com uma letra, The List repete o rodapé inteiro, e fichas e
 * cartas de arte podem ter o nome de uma carta: só valem se nada mais servir.
 */
const isVariant = (card: { setCode: string; collectorNumber: string; typeLine: string | null }) =>
  /\D$/.test(card.collectorNumber) ||
  card.setCode === "plst" ||
  /^(Card|Token)\b/.test(card.typeLine ?? "");

/** Número e ano, como as cartas os trazem desde 1998: "82/249", "R 0133" ou "… Coast 362". */
function readFooter(footer: string) {
  const numbers = [
    ...footer.matchAll(/(?<!\d)(\d{1,4})\s*\/\s*\d{2,4}(?!\d)/g),
    ...footer.matchAll(/(?<![A-Z])[CURMLSTB]\s?(\d{4})(?!\d)/g),
    ...footer.matchAll(/(?:COAST|LLC|INC)[., ]*(\d{1,4})$/gm),
  ].map(([, number]) => Number(number));
  const latest = new Date().getUTCFullYear() + 1;
  const years = [...footer.matchAll(/(?:19|20)\d\d/g)]
    .map(([year]) => Number(year))
    .filter((year) => year <= latest);
  return {
    numbers: new Set(numbers),
    /** "82/249" lido como "82249". */
    glued: [...footer.matchAll(/(?<!\d)\d{4,7}(?!\d)/g)].map(([digits]) => digits),
    year: years.length > 0 ? Math.max(...years) : null,
  };
}

/** Os códigos impressos na carta, quando diferem dos do Scryfall. */
const PRINTED_LANGUAGES: Record<string, string> = {
  SP: "es",
  JP: "ja",
  KR: "ko",
  CS: "zhs",
  CT: "zht",
};
const LANGUAGE_CODES = [
  ...LANGUAGES.map((code) => code.toUpperCase()),
  ...Object.keys(PRINTED_LANGUAGES),
].join("|");

/**
 * O idioma ao lado do código da edição, como em "NCC • PT". Os dois juntos é que valem: sozinho, um
 * código como ONE ou WAR pode ser uma palavra do texto da carta.
 */
function findLanguage(footer: string, setCode: string) {
  const code = setCode.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const found = footer.match(new RegExp(`${code}[^A-Z0-9\\n]{1,4}(${LANGUAGE_CODES})(?![A-Z])`));
  if (!found) return null;
  return PRINTED_LANGUAGES[found[1]!] ?? found[1]!.toLowerCase();
}

/** Na dúvida, inglês; se o nome não existe em inglês, português (P4). */
const guessLanguage = (languages: Set<string>) =>
  ["en", "pt"].find((language) => languages.has(language)) ?? [...languages][0]!;
