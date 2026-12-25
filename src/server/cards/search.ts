import "server-only";

import { Prisma, type Card } from "@/generated/prisma/client";
import { FINISHES, LANGUAGES } from "@/lib/cards";
import { normalizeText } from "@/lib/search";

import { getDb } from "../db";

const MAX_RESULTS = 20;
/** Idiomas em que a busca mostra o nome da carta (P12). */
const SHOWN_LANGUAGES = ["pt", "en"];

export type CardMatch = {
  oracleId: string;
  /** A impressão da imagem ou, se não houver nenhuma, a mais nova. */
  cardId: string;
  name: string;
  printedName: string | null;
  imageUrl: string | null;
};
type FoundCard = Omit<CardMatch, "cardId" | "imageUrl">;

export type Printing = {
  /** A impressão de base: a carta em inglês ou, se não houver, a de outro idioma. */
  cardId: string;
  setCode: string;
  setName: string;
  collectorNumber: string;
  releasedAt: string;
  finishes: string[];
  languages: string[];
  imageUrl: string | null;
};

/** Texto como a busca o compara; quebras de linha e caracteres de controle viram espaço. */
export const toSearchText = (name: string) => normalizeText(name.replace(/[\s\p{Cc}]+/gu, " "));

/** Falso até a primeira carga terminar. */
export async function cardsReady() {
  const status = await getDb().cardSync.findUnique({ where: { id: 1 } });
  return status?.loadedAt != null;
}

/**
 * Cartas com o texto no nome, em qualquer idioma: primeiro as achadas em português ou inglês e, entre
 * elas, o nome exato e os que começam por ele. `printedName` só vem em português; quem digita em
 * outro idioma recebe a carta em inglês.
 */
export async function searchCards(name: string): Promise<CardMatch[]> {
  const text = toSearchText(name).replace(/[\\%_]/g, "\\$&");
  // Procurar no meio do nome é mais lento em textos curtos. Só vale a pena se faltarem resultados.
  const matches = await findCards(text, [`${text}%`, `%\n${text}%`], SHOWN_LANGUAGES);
  return addPrintings(
    matches.length === MAX_RESULTS ? matches : await findCards(text, [`%${text}%`]),
  );
}

/**
 * A edição mais nova com imagem, no idioma do nome mostrado; se não houver, a do outro. Uma carta que
 * só existe em outros idiomas vem sem imagem.
 */
async function addPrintings(found: FoundCard[]): Promise<CardMatch[]> {
  if (found.length === 0) return [];
  type Row = { id: string; oracleId: string; lang: string; imageUrl: string | null };
  const rows = await getDb().$queryRaw<Row[]>`
    SELECT DISTINCT ON ("oracleId", "lang") "id", "oracleId", "lang", "imageUrl"
    FROM "card"
    WHERE "oracleId" = ANY (${found.map(({ oracleId }) => oracleId)}::uuid[]) AND NOT "replaced"
    ORDER BY "oracleId", "lang", "imageUrl" IS NULL, "releasedAt" DESC`;
  const byCard = Map.groupBy(rows, ({ oracleId }) => oracleId);

  return found.map((card) => {
    const printings = byCard.get(card.oracleId) ?? [];
    const shown = (card.printedName ? ["pt", "en"] : ["en", "pt"]).flatMap(
      (lang) => printings.find((one) => one.lang === lang) ?? [],
    );
    const pictured = shown.find(({ imageUrl }) => imageUrl);
    return {
      ...card,
      // Toda carta achada tem ao menos uma impressão que não foi substituída.
      cardId: (pictured ?? shown[0] ?? printings[0]!).id,
      imageUrl: pictured?.imageUrl ?? null,
    };
  });
}

/** `text` já vem com os curingas do LIKE escapados. */
function findCards(text: string, patterns: string[], languages?: string[]) {
  // `search` tem o nome em inglês na primeira linha e o impresso na segunda.
  const inPrinted = `%\n%${text}%`;
  const starts = [`${text}%`, `%\n${text}%`];
  const exact = [text, `${text}\n%`, `%\n${text}`];
  const shown = Prisma.sql`"lang" = ANY (${SHOWN_LANGUAGES})`;
  // O nome em outro idioma só conta para as cartas achadas apenas por ele.
  const matches = (names: string[]) => Prisma.sql`COALESCE(
    bool_or("search" LIKE ANY (${names})) FILTER (WHERE ${shown}),
    bool_or("search" LIKE ANY (${names}))
  )`;

  return getDb().$queryRaw<FoundCard[]>`
    SELECT
      "oracleId",
      min("name") AS "name",
      (array_agg("printedName" ORDER BY "search" LIKE ${inPrinted} DESC, "releasedAt" DESC)
        FILTER (WHERE "printedName" IS NOT NULL AND "lang" = 'pt'))[1] AS "printedName"
    FROM "card"
    WHERE "search" LIKE ANY (${patterns}) AND NOT "replaced"
      ${languages ? Prisma.sql`AND "lang" = ANY (${languages})` : Prisma.empty}
    GROUP BY "oracleId"
    ORDER BY
      bool_or(${shown}) DESC,
      ${matches(exact)} DESC,
      ${matches(starts)} DESC,
      min("name")
    LIMIT ${MAX_RESULTS}`;
}

/** Edições da carta, da mais nova para a mais antiga, cada uma com os idiomas em que existe. */
export async function listPrintings(oracleId: string): Promise<Printing[]> {
  const cards = await getDb().card.findMany({
    where: { oracleId, replaced: false },
    orderBy: [{ releasedAt: "desc" }, { setCode: "asc" }, { collectorNumber: "asc" }],
  });
  const printings = Map.groupBy(cards, (card) => `${card.setCode}|${card.collectorNumber}`);
  return [...printings.values()].map(toPrinting);
}

/** A impressão de uma carta, a partir do id dela em qualquer idioma. */
export async function findPrinting(
  cardId: string,
  db: Prisma.TransactionClient = getDb(),
): Promise<Printing | null> {
  const card = await db.card.findUnique({ where: { id: cardId } });
  if (!card) return null;
  const { setCode, collectorNumber } = card;
  const cards = await db.card.findMany({
    where: { setCode, collectorNumber, replaced: false },
  });
  return toPrinting(cards.length > 0 ? cards : [card]);
}

function toPrinting(cards: Card[]): Printing {
  const byLanguage = sortBy(cards, LANGUAGES, (card) => card.lang);
  const base = cards.find((card) => card.lang === "en") ?? byLanguage[0]!;
  const finishes = new Set(cards.flatMap((card) => card.finishes));

  return {
    cardId: base.id,
    setCode: base.setCode,
    setName: base.setName,
    collectorNumber: base.collectorNumber,
    releasedAt: base.releasedAt.toISOString().slice(0, 10),
    finishes: sortBy([...finishes], FINISHES, (finish) => finish),
    languages: byLanguage.map((card) => card.lang),
    imageUrl: base.imageUrl ?? byLanguage.find((card) => card.imageUrl)?.imageUrl ?? null,
  };
}

/** Segue a ordem da lista; o que não está nela vai para o fim, em ordem alfabética. */
function sortBy<T>(items: T[], order: readonly string[], key: (item: T) => string) {
  const position = (item: T) => {
    const index = order.indexOf(key(item));
    return index === -1 ? order.length : index;
  };
  return items.toSorted((a, b) => position(a) - position(b) || key(a).localeCompare(key(b)));
}
