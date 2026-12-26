import "server-only";

import { z } from "zod";

import type { Card } from "@/generated/prisma/client";
import { pickImages, type CardImages } from "@/lib/card-image";
import { COMPARISON_MAX, type CardFace } from "@/lib/cards";

import { findOwned, type OwnedCopies } from "../collection/allocations";
import { getDb } from "../db";

/** A carta em um dos idiomas. */
export type CardSide = CardImages & { name: string; faces: CardFace[] };

export type ComparedCard = OwnedCopies & {
  /** O `scryfall_id` recebido, para o endereço da comparação não mudar. */
  id: string;
  oracleId: string;
  /** Edição e número da impressão recebida. */
  printing: { setCode: string; collectorNumber: string };
  /** Nulo se nenhuma impressão tiver o texto em português. */
  pt: CardSide | null;
  en: CardSide;
};

const isId = (id: string) => z.guid().safeParse(id).success;

/**
 * As cartas do endereço, na ordem dele. Duas impressões da mesma carta contam como uma. `ignored` diz
 * quantas ficaram de fora por não existirem ou passarem do máximo.
 */
export async function getComparison(
  userId: string,
  ids: string[],
): Promise<{ cards: ComparedCard[]; ignored: number }> {
  const asked = [...new Set(ids.map((id) => id.toLowerCase()))];
  const found = await getDb().card.findMany({ where: { id: { in: asked.filter(isId) } } });
  const known = asked.flatMap((id) => found.find((card) => card.id === id) ?? []);
  const distinct = [...Map.groupBy(known, ({ oracleId }) => oracleId).values()].map(
    ([first]) => first!,
  );
  const chosen = distinct.slice(0, COMPARISON_MAX);
  const ignored = asked.length - known.length + distinct.length - chosen.length;
  if (chosen.length === 0) return { cards: [], ignored };

  const oracleIds = chosen.map(({ oracleId }) => oracleId);
  const [printings, owned] = await Promise.all([
    getDb().card.findMany({
      where: { oracleId: { in: oracleIds }, lang: { in: ["pt", "en"] }, replaced: false },
      orderBy: [{ releasedAt: "desc" }, { setCode: "asc" }, { collectorNumber: "asc" }],
    }),
    findOwned(userId, oracleIds),
  ]);

  const cards = chosen.map((card) => ({
    id: card.id,
    oracleId: card.oracleId,
    printing: { setCode: card.setCode, collectorNumber: card.collectorNumber },
    ...toSides(
      card,
      printings.filter(({ oracleId }) => oracleId === card.oracleId),
    ),
    ...owned(card.oracleId),
  }));
  return { cards, ignored };
}

/**
 * Uma carta, com os mesmos dados da comparação e a imagem da impressão pedida; sem ela, a da edição
 * mais nova. Nulo se a carta não existe.
 */
export async function getCard(userId: string, oracleId: string, printingId?: string | null) {
  if (!isId(oracleId)) return null;
  const asked =
    printingId && isId(printingId)
      ? await getDb().card.findFirst({ where: { id: printingId, oracleId } })
      : null;
  const card =
    asked ??
    (await getDb().card.findFirst({
      where: { oracleId, replaced: false },
      orderBy: { releasedAt: "desc" },
    }));
  return card && (await getComparison(userId, [card.id])).cards[0]!;
}

/** `printings` são as impressões da carta em português e em inglês, da mais nova para a mais antiga. */
function toSides(card: Card, printings: Card[]): Pick<ComparedCard, "pt" | "en"> {
  const isSame = ({ setCode, collectorNumber }: Card) =>
    setCode === card.setCode && collectorNumber === card.collectorNumber;
  // A mesma impressão vem antes das outras.
  const inLanguage = (lang: string) =>
    printings.filter((one) => one.lang === lang).sort((a, b) => +isSame(b) - +isSame(a));
  const [portuguese, english] = [inLanguage("pt"), inLanguage("en")];

  const englishFaces = english.map(toFaces).find((faces) => faces.length > 0) ?? [
    { name: card.name, ...(card.typeLine && { typeLine: card.typeLine }) },
  ];
  // A imagem é sempre a da impressão escolhida, mesmo que o texto venha de outra.
  const baseImages = pickImages(english.find(isSame), card);
  const translated = portuguese.find((one) => isTranslated(toFaces(one), englishFaces));

  return {
    pt: translated
      ? {
          name: translated.printedName ?? translated.name,
          // Há impressões em português sem o tipo.
          faces: toFaces(translated).map((face, index) => ({
            ...face,
            typeLine: face.typeLine ?? englishFaces[index]?.typeLine,
          })),
          ...pickImages(portuguese.find(isSame), baseImages),
        }
      : null,
    en: { name: card.name, faces: englishFaces, ...baseImages },
  };
}

/** Cartas reversíveis trazem a mesma face duas vezes. */
function toFaces({ faces }: Card): CardFace[] {
  const distinct = new Map(
    ((faces ?? []) as CardFace[]).map((face) => [JSON.stringify(face), face]),
  );
  return [...distinct.values()];
}

/** Toda face que tem texto em inglês tem também em português; cartas sem regras não têm em nenhum. */
const isTranslated = (portuguese: CardFace[], english: CardFace[]) =>
  portuguese.length > 0 && english.every(({ text }, index) => !text || portuguese[index]?.text);
