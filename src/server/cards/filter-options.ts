import "server-only";

import {
  subtypesOf,
  toSubtypeOptions,
  type FilterOptions,
  type SetOption,
} from "@/lib/card-filters";

import { getDb } from "../db";

type Loaded = {
  /** Muda a cada carga da base. */
  version: string;
  options: Promise<FilterOptions>;
};
let loaded: Loaded | undefined;

/** Edições e subtipos de toda a base. Ficam na memória até a próxima carga: a leitura é demorada. */
export async function listFilterOptions(): Promise<FilterOptions> {
  const status = await getDb().cardSync.findUnique({ where: { id: 1 } });
  const version = `${status?.loadedAt?.getTime()} ${status?.fileUpdatedAt?.getTime()}`;
  if (loaded?.version !== version) {
    const options = readOptions();
    loaded = { version, options };
    // Uma falha não pode ficar guardada como resposta.
    options.catch(() => {
      if (loaded?.options === options) loaded = undefined;
    });
  }
  return loaded!.options;
}

/** Os subtipos com nome em português, entre os destas cartas. */
export async function findSubtypeNames(cards: { typeLine: string | null }[]) {
  const used = new Set(cards.flatMap(({ typeLine }) => subtypesOf(typeLine)));
  if (used.size === 0) return {};
  const { subtypes } = await listFilterOptions();
  return Object.fromEntries(
    subtypes.flatMap(({ name, translation }) =>
      translation && used.has(name) ? [[name, translation]] : [],
    ),
  );
}

async function readOptions(): Promise<FilterOptions> {
  const [sets, types, translated] = await Promise.all([
    // Salta de uma edição à seguinte pelo índice, em vez de ler a tabela inteira.
    getDb().$queryRaw<SetOption[]>`
      WITH RECURSIVE "found" AS (
        (SELECT "setCode", "setName" FROM "card" WHERE NOT "replaced" ORDER BY "setCode" LIMIT 1)
        UNION ALL
        SELECT "next".* FROM "found", LATERAL (
          SELECT "setCode", "setName" FROM "card"
          WHERE "setCode" > "found"."setCode" AND NOT "replaced"
          ORDER BY "setCode" LIMIT 1
        ) AS "next"
      )
      SELECT "setCode" AS "code", "setName" AS "name" FROM "found" ORDER BY "setName", "setCode"`,
    getDb().$queryRaw<{ typeLine: string }[]>`
      SELECT DISTINCT "typeLine" FROM "card"
      WHERE "lang" = 'en' AND NOT "replaced" AND "typeLine" LIKE '%—%'`,
    getDb().$queryRaw<{ typeLine: string; printed: string; count: number }[]>`
      SELECT "typeLine", "faces"->0->>'typeLine' AS "printed", count(*)::int AS "count"
      FROM "card"
      WHERE "lang" = 'pt' AND NOT "replaced" AND "typeLine" LIKE '%—%'
        AND "typeLine" NOT LIKE '%//%' AND "faces"->0->>'typeLine' LIKE '%—%'
      GROUP BY 1, 2`,
  ]);
  return {
    sets,
    subtypes: toSubtypeOptions(
      types.flatMap(({ typeLine }) => subtypesOf(typeLine)),
      translations(translated),
    ),
  };
}

/** Só as cartas de um subtipo dizem qual palavra traduz qual; entre elas, vale o nome mais frequente. */
function translations(rows: { typeLine: string; printed: string; count: number }[]) {
  const counts = new Map<string, Map<string, number>>();
  for (const { typeLine, printed, count } of rows) {
    const [subtype, ...others] = subtypesOf(typeLine);
    const name = printed.split("—")[1]?.trim();
    if (!subtype || others.length > 0 || !name) continue;
    const names = counts.get(subtype) ?? new Map<string, number>();
    names.set(name, (names.get(name) ?? 0) + count);
    counts.set(subtype, names);
  }
  return Object.fromEntries(
    [...counts].map(([subtype, names]) => [
      subtype,
      [...names].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]![0],
    ]),
  );
}
