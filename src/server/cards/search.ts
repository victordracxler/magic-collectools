import "server-only";

import { Prisma, type Card } from "@/generated/prisma/client";
import { countActive, NO_FILTERS, typeWord, type CardFilters } from "@/lib/card-filters";
import { FINISHES, LANGUAGES } from "@/lib/cards";
import { normalizeText } from "@/lib/search";

import { findOwned, type OwnedCopies } from "../collection/allocations";
import { getDb } from "../db";
import { hasFields } from "./sync";

/** Cartas em cada página de resultados. */
export const PAGE_SIZE = 60;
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
/** Um resultado da busca com o que a pessoa tem da carta, em qualquer edição. */
export type OwnedMatch = CardMatch & OwnedCopies;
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

/** `cards`: a primeira carga terminou. `filters`: a base já tem os dados de todos os filtros. */
export async function readReadiness() {
  const status = await getDb().cardSync.findUnique({ where: { id: 1 } });
  const cards = status?.loadedAt != null;
  return { cards, filters: cards && hasFields(status) };
}

export type CardQuery = {
  /** Já no formato de `toSearchText`; vazio busca só pelos filtros. */
  name: string;
  filters?: CardFilters;
  /** A partir de 1. */
  page?: number;
};

/**
 * Cartas que atendem ao nome e aos filtros, uma vez cada. Com nome, em qualquer idioma: primeiro as
 * achadas em português ou inglês e, entre elas, o nome exato e os que começam por ele. Sem nome, em
 * ordem alfabética. `printedName` só vem em português; quem digita em outro idioma recebe a carta em
 * inglês.
 */
export async function searchCards({
  name,
  filters = NO_FILTERS,
  page = 1,
}: CardQuery): Promise<{ cards: CardMatch[]; total: number }> {
  const range = Prisma.sql`LIMIT ${PAGE_SIZE} OFFSET ${(page - 1) * PAGE_SIZE}`;
  const rows = await (name ? findByName(name, filters, range) : findByFilters(filters, range));
  const found = rows.map(({ oracleId, name: english, printedName }) => ({
    oracleId,
    name: english,
    printedName,
  }));
  return { cards: await addPrintings(found, filters), total: rows[0]?.total ?? 0 };
}

/** Acrescenta o que a pessoa tem de cada carta, somando todas as edições (REQ-BUS-06). */
export async function addOwned(userId: string, cards: CardMatch[]): Promise<OwnedMatch[]> {
  const owned = await findOwned(
    userId,
    cards.map(({ oracleId }) => oracleId),
  );
  return cards.map((card) => ({ ...card, ...owned(card.oracleId) }));
}

/**
 * As impressões que atendem aos filtros, com as mesmas regras de `matchesFilters`. Leem só as em
 * inglês, que toda carta tem, a não ser com uma edição escolhida: algumas não existem em inglês.
 */
function filterPrintings(filters: CardFilters) {
  const { type, subtype, colorMode, colors, minCost, maxCost } = filters;
  const hasWord = (word: string) =>
    Prisma.sql`' ' || "typeLine" || ' ' LIKE ${`% ${escapeLike(word)} %`}`;
  const own = colorMode === "color" ? Prisma.sql`"colors"` : Prisma.sql`"colorIdentity"`;
  const contains = colorMode === "color" ? Prisma.sql`@>` : Prisma.sql`<@`;
  const wanted = colors[0] === "C" ? [] : colors;
  const conditions = [
    Prisma.sql`NOT "replaced"`,
    ...(filters.set ? [] : [Prisma.sql`"lang" = 'en'`]),
    ...ofPrinting(filters),
    ...(type ? [hasWord(typeWord(type))] : []),
    ...(subtype ? [hasWord(subtype)] : []),
    ...(colors.length > 0
      ? [
          wanted.length > 0
            ? Prisma.sql`${own} ${contains} ${wanted}::text[]`
            : Prisma.sql`${own} = '{}'`,
        ]
      : []),
    ...(minCost !== null ? [Prisma.sql`"manaValue" >= ${minCost}`] : []),
    ...(maxCost !== null ? [Prisma.sql`"manaValue" <= ${maxCost}`] : []),
  ];
  return Prisma.join(conditions, " AND ");
}

/** Os filtros que mudam de uma edição para outra da mesma carta. */
const ofPrinting = ({ set, rarities }: CardFilters) => [
  ...(set ? [Prisma.sql`"setCode" = ${set}`] : []),
  ...(rarities.length > 0 ? [Prisma.sql`"rarity" = ANY (${rarities})`] : []),
];

/**
 * A edição mais nova com imagem, entre as que atendem aos filtros, no idioma do nome mostrado; se não
 * houver, a do outro. Uma carta que só existe em outros idiomas vem sem imagem, a não ser que a pessoa
 * tenha escolhido uma edição que é assim.
 */
async function addPrintings(found: FoundCard[], filters: CardFilters): Promise<CardMatch[]> {
  if (found.length === 0) return [];
  type Row = { id: string; oracleId: string; lang: string; imageUrl: string | null };
  const conditions = Prisma.join(
    [
      Prisma.sql`"oracleId" = ANY (${found.map(({ oracleId }) => oracleId)}::uuid[])`,
      Prisma.sql`NOT "replaced"`,
      ...ofPrinting(filters),
    ],
    " AND ",
  );
  const rows = await getDb().$queryRaw<Row[]>`
    SELECT DISTINCT ON ("oracleId", "lang") "id", "oracleId", "lang", "imageUrl"
    FROM "card"
    WHERE ${conditions}
    ORDER BY "oracleId", "lang", "imageUrl" IS NULL, "releasedAt" DESC`;
  const byCard = Map.groupBy(rows, ({ oracleId }) => oracleId);

  return found.map((card) => {
    const printings = byCard.get(card.oracleId) ?? [];
    const shown = (card.printedName ? ["pt", "en"] : ["en", "pt"]).flatMap(
      (lang) => printings.find((one) => one.lang === lang) ?? [],
    );
    const pictured = (filters.set ? [...shown, ...printings] : shown).find(
      ({ imageUrl }) => imageUrl,
    );
    return {
      ...card,
      // Toda carta achada tem ao menos uma impressão que não foi substituída.
      cardId: (pictured ?? shown[0] ?? printings[0]!).id,
      imageUrl: pictured?.imageUrl ?? null,
    };
  });
}

type FoundRow = FoundCard & { total: number };

/** Sem nome digitado, o impresso é o da edição em português mais nova que o traga. */
const findByFilters = (filters: CardFilters, range: Prisma.Sql) =>
  getDb().$queryRaw<FoundRow[]>`
    WITH "found" AS (
      SELECT "oracleId", min("name") AS "name", (count(*) OVER ())::int AS "total"
      FROM "card"
      WHERE ${filterPrintings(filters)}
      GROUP BY "oracleId"
      ORDER BY min("name"), "oracleId"
      ${range}
    )
    SELECT "found".*, (
      SELECT "printedName" FROM "card"
      WHERE "card"."oracleId" = "found"."oracleId" AND "lang" = 'pt' AND NOT "replaced"
        AND "printedName" IS NOT NULL
      ORDER BY "releasedAt" DESC
      LIMIT 1
    ) AS "printedName"
    FROM "found"
    ORDER BY "name", "oracleId"`;

function findByName(name: string, filters: CardFilters, range: Prisma.Sql) {
  const text = escapeLike(name);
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
  // O nome vale em qualquer edição e idioma; os filtros, em uma impressão que atenda a todos eles.
  const filtered = countActive(filters)
    ? Prisma.sql`AND "oracleId" IN (SELECT "oracleId" FROM "card" WHERE ${filterPrintings(filters)})`
    : Prisma.empty;

  return getDb().$queryRaw<FoundRow[]>`
    SELECT
      "oracleId",
      min("name") AS "name",
      (array_agg("printedName" ORDER BY "search" LIKE ${inPrinted} DESC, "releasedAt" DESC)
        FILTER (WHERE "printedName" IS NOT NULL AND "lang" = 'pt'))[1] AS "printedName",
      (count(*) OVER ())::int AS "total"
    FROM "card"
    WHERE "search" LIKE ${`%${text}%`} AND NOT "replaced" ${filtered}
    GROUP BY "oracleId"
    ORDER BY
      bool_or(${shown}) DESC,
      ${matches(exact)} DESC,
      ${matches(starts)} DESC,
      min("name"),
      "oracleId"
    ${range}`;
}

const escapeLike = (text: string) => text.replace(/[\\%_]/g, "\\$&");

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
