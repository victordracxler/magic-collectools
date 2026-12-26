import "server-only";

import { randomUUID } from "node:crypto";
import { pipeline, Readable } from "node:stream";
import type { ReadableStream } from "node:stream/web";
import { createGunzip } from "node:zlib";

import { Prisma } from "@/generated/prisma/client";

import { getDb } from "../db";
import { parseCard, type CardRow } from "./scryfall";

/** Aumente ao guardar campos novos: a base é carregada de novo na próxima conferência. */
export const CARD_FIELDS_VERSION = 3;

const SCRYFALL_API = "https://api.scryfall.com";
// O Scryfall recusa pedidos sem estes cabeçalhos.
const HEADERS = { "User-Agent": "card-collection-app/1.0", Accept: "application/json" };

const BATCH_SIZE = 2_000;
/** Acima disto, o problema não é de um registro ou outro: o formato do arquivo mudou. */
const MAX_SKIPPED = 100;
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export type SyncResult = "loaded" | "current" | "busy";

/**
 * Confere a base uma vez por dia, a partir de agora. Uma falha não derruba o app: a base que já
 * existe continua valendo até a próxima tentativa.
 */
export function startCardSync(sync: () => Promise<SyncResult> = syncCards) {
  async function run() {
    let delay = DAY;
    try {
      const result = await sync();
      // Se a outra carga tiver parado no meio, a trava dela vence neste tempo.
      if (result === "busy") delay = 2 * MINUTE;
      if (result === "loaded") console.log("Base de cartas atualizada.");
    } catch (error) {
      delay = HOUR;
      console.error(`A base de cartas não foi atualizada: ${describe(error)}`);
    }
    setTimeout(run, delay).unref();
  }
  void run();
}

/** Baixa as cartas do Scryfall quando a base não existe, tem 7 dias ou guarda campos antigos. */
export async function syncCards({
  apiUrl = SCRYFALL_API,
  now = new Date(),
  batchSize = BATCH_SIZE,
}: { apiUrl?: string; now?: Date; batchSize?: number } = {}): Promise<SyncResult> {
  const db = getDb();
  const readStatus = () => db.cardSync.findUnique({ where: { id: 1 } });
  const isCurrent = (status: Awaited<ReturnType<typeof readStatus>>) =>
    status?.loadedAt != null &&
    hasFields(status) &&
    now.getTime() - status.loadedAt.getTime() < 7 * DAY;

  if (isCurrent(await readStatus())) return "current";

  const owner = randomUUID();
  if (!(await lock(owner))) return "busy";
  try {
    // Outra carga pode ter terminado entre a conferência e a trava.
    const status = await readStatus();
    if (isCurrent(status)) return "current";

    const file = await findFile(apiUrl);
    if (hasFields(status) && status?.fileUpdatedAt?.getTime() === file.updatedAt.getTime()) {
      return "current";
    }

    await load(file.url, owner, batchSize);
    const { count } = await db.cardSync.updateMany({
      where: { id: 1, lockedBy: owner },
      data: { fileUpdatedAt: file.updatedAt, loadedAt: now, fieldsVersion: CARD_FIELDS_VERSION },
    });
    if (count === 0) throw new LostLockError();
    return "loaded";
  } finally {
    await db.cardSync.updateMany({
      where: { id: 1, lockedBy: owner },
      data: { lockedBy: null, lockedUntil: null },
    });
  }
}

/** Uma versão maior é de um app mais novo, que pode dividir o banco com este durante uma troca. */
export const hasFields = (status: { fieldsVersion: number | null } | null) =>
  (status?.fieldsVersion ?? 0) >= CARD_FIELDS_VERSION;

class LostLockError extends Error {
  constructor() {
    super("outra carga assumiu a base de cartas");
  }
}

/** Pega a trava por 2 minutos. O relógio é o do banco, comum a todos os processos. */
async function lock(owner: string) {
  const changed = await getDb().$executeRaw`
    INSERT INTO "card_sync" ("id", "lockedBy", "lockedUntil")
    VALUES (1, ${owner}, now() + interval '2 minutes')
    ON CONFLICT ("id") DO UPDATE
    SET "lockedBy" = excluded."lockedBy", "lockedUntil" = excluded."lockedUntil"
    WHERE "card_sync"."lockedBy" IS NULL
      OR "card_sync"."lockedUntil" < now()`;
  return changed === 1;
}

/** Só quem ainda tem a trava a renova: se outra carga assumiu, esta não pode gravar por cima. */
async function renewLock(owner: string) {
  const changed = await getDb().$executeRaw`
    UPDATE "card_sync" SET "lockedUntil" = now() + interval '2 minutes'
    WHERE "id" = 1 AND "lockedBy" = ${owner}`;
  if (changed === 0) throw new LostLockError();
}

async function findFile(apiUrl: string) {
  const response = await fetch(`${apiUrl}/bulk-data`, { headers: HEADERS, cache: "no-store" });
  if (!response.ok) throw new Error(`a lista de arquivos do Scryfall respondeu ${response.status}`);

  type File = { type: string; updated_at: string; jsonl_download_uri: string };
  const { data } = (await response.json()) as { data: File[] };
  const file = data.find(({ type }) => type === "all_cards");
  if (!file) throw new Error("o Scryfall não listou o arquivo all_cards");
  return { url: file.jsonl_download_uri, updatedAt: new Date(file.updated_at) };
}

async function load(url: string, owner: string, batchSize: number) {
  let total = 0;
  let skipped = 0;
  let batch = new Map<string, CardRow>();

  async function flush() {
    await renewLock(owner);
    // O comando de gravação não aceita o mesmo id duas vezes.
    await saveCards([...new Map([...batch.values()].map((card) => [card.id, card])).values()]);
    total += batch.size;
    batch = new Map();
  }

  for await (const line of readLines(url)) {
    let card: CardRow | null;
    try {
      card = parseCard(line);
    } catch {
      // Um registro com defeito não pode impedir a carga dos outros.
      if (++skipped > MAX_SKIPPED) throw new Error("o formato das cartas do Scryfall mudou");
      continue;
    }
    if (!card) continue;
    batch.set([card.setCode, card.collectorNumber, card.lang].join("|"), card);
    if (batch.size === batchSize) await flush();
  }
  if (batch.size > 0) await flush();
  if (skipped > 0)
    console.warn(`${skipped} cartas do Scryfall vieram com defeito e foram puladas.`);
  if (total === 0) throw new Error("o arquivo do Scryfall veio sem cartas");
}

/** Baixa e descompacta aos poucos: o arquivo inteiro não caberia bem na memória. */
async function* readLines(url: string) {
  const response = await fetch(url, { headers: HEADERS, cache: "no-store" });
  if (!response.ok || !response.body) {
    throw new Error(`o arquivo de cartas do Scryfall respondeu ${response.status}`);
  }
  const text = createGunzip();
  // Com `pipeline`, um download cortado vira erro em `text`, em vez de parecer o fim do arquivo.
  pipeline(Readable.fromWeb(response.body as ReadableStream), text, () => {});
  text.setEncoding("utf8");

  let rest = "";
  for await (const chunk of text) {
    const lines = (rest + chunk).split("\n");
    rest = lines.pop()!;
    yield* lines.filter((line) => line.trim());
  }
  if (rest.trim()) yield rest;
}

/** Grava um lote inteiro ou nada. Linhas iguais às do banco não são regravadas. */
async function saveCards(cards: CardRow[]) {
  const json = JSON.stringify(cards);
  const rows = Prisma.sql`json_to_recordset(${json}::json) AS "row" (
    "id" uuid, "oracleId" uuid, "lang" text, "name" text, "printedName" text, "setCode" text,
    "setName" text, "collectorNumber" text, "releasedAt" date, "rarity" text, "typeLine" text,
    "finishes" text[], "imageStatus" text, "imageUrl" text, "imageBackUrl" text, "search" text,
    "faces" jsonb, "legalities" jsonb, "colorIdentity" text[],
    "colors" text[], "manaValue" double precision
  )`;

  await getDb().$transaction(
    async (db) => {
      // Libera a edição, o número e o idioma que passaram a outro registro.
      await db.$executeRaw`
      UPDATE "card" SET "replaced" = true
      FROM ${rows}
      WHERE "card"."setCode" = "row"."setCode"
        AND "card"."collectorNumber" = "row"."collectorNumber"
        AND "card"."lang" = "row"."lang"
        AND "card"."id" <> "row"."id"
        AND NOT "card"."replaced"`;
      await db.$executeRaw`
      INSERT INTO "card" (
        "id", "oracleId", "lang", "name", "printedName", "setCode", "setName", "collectorNumber",
        "releasedAt", "rarity", "typeLine", "finishes", "imageStatus", "imageUrl", "imageBackUrl",
        "search", "faces", "legalities", "colorIdentity", "colors", "manaValue"
      )
      SELECT * FROM ${rows}
      ON CONFLICT ("id") DO UPDATE SET
        "oracleId" = excluded."oracleId", "lang" = excluded."lang", "name" = excluded."name",
        "printedName" = excluded."printedName", "setCode" = excluded."setCode",
        "setName" = excluded."setName", "collectorNumber" = excluded."collectorNumber",
        "releasedAt" = excluded."releasedAt", "rarity" = excluded."rarity",
        "typeLine" = excluded."typeLine", "finishes" = excluded."finishes",
        "imageStatus" = excluded."imageStatus", "imageUrl" = excluded."imageUrl",
        "imageBackUrl" = excluded."imageBackUrl", "search" = excluded."search",
        "faces" = excluded."faces", "legalities" = excluded."legalities",
        "colorIdentity" = excluded."colorIdentity", "colors" = excluded."colors",
        "manaValue" = excluded."manaValue", "replaced" = excluded."replaced"
      WHERE ("card".*) IS DISTINCT FROM (excluded.*)`;
    },
    // O padrão de 5 s é curto para um lote em disco lento. Menor que o prazo da trava.
    { timeout: MINUTE },
  );
}

/** Erros do banco podem citar dados da conexão; deles, só o tipo vai para o log. Os de rede têm a causa à parte. */
function describe(error: unknown) {
  if (!(error instanceof Error)) return "erro desconhecido";
  if (error.name.startsWith("Prisma")) return error.name;
  const code = (error.cause as { code?: string } | undefined)?.code;
  return code ? `${error.message} (${code})` : error.message;
}
