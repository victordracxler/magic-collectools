import "server-only";

import type { CardFace, Legality } from "@/lib/cards";
import { FORMATS, type Format } from "@/lib/decks";
import { normalizeText } from "@/lib/search";

/** Uma linha da tabela `Card`. */
export type CardRow = {
  id: string;
  oracleId: string;
  lang: string;
  name: string;
  printedName: string | null;
  setCode: string;
  setName: string;
  collectorNumber: string;
  releasedAt: string;
  rarity: string;
  typeLine: string | null;
  finishes: string[];
  imageStatus: string;
  imageUrl: string | null;
  imageBackUrl: string | null;
  search: string;
  faces: CardFace[] | null;
  /** Só os formatos do app. */
  legalities: Partial<Record<Format, Legality>>;
  colorIdentity: string[];
  colors: string[];
  manaValue: number;
};

type RawFace = {
  oracle_id?: string;
  name: string;
  printed_name?: string;
  mana_cost?: string;
  type_line?: string;
  printed_type_line?: string;
  oracle_text?: string;
  printed_text?: string;
  power?: string;
  toughness?: string;
  loyalty?: string;
  defense?: string;
  colors?: string[];
  cmc?: number;
  image_uris?: { normal: string };
};

type RawCard = RawFace & {
  id: string;
  lang: string;
  set: string;
  set_name: string;
  collector_number: string;
  released_at: string;
  rarity: string;
  finishes: string[];
  games: string[];
  image_status: string;
  card_faces?: RawFace[];
  legalities: Record<string, Legality>;
  color_identity: string[];
};

/**
 * Lê uma linha do arquivo do Scryfall. Devolve `null` se a carta não existe em papel e lança um erro
 * se faltar algo que o banco exige.
 */
export function parseCard(line: string): CardRow | null {
  const card = JSON.parse(line) as RawCard;
  if (!card.games.includes("paper")) return null;

  // Carta comum não traz `card_faces`: ela mesma é a única face.
  const faces = card.card_faces ?? [card];
  const [front, back] = faces;
  const oracleId = card.oracle_id ?? front?.oracle_id;
  if (!oracleId) throw new Error(`Carta do Scryfall sem oracle_id: ${card.id}`);

  const printedName = faces.some((face) => face.printed_name)
    ? faces.map((face) => face.printed_name ?? face.name).join(" // ")
    : (card.printed_name ?? null);
  const hasImage = card.image_status !== "missing" && card.image_status !== "placeholder";
  // Aventuras e cartas divididas têm duas partes, mas uma só imagem.
  const images = card.image_uris ? [card.image_uris] : [front?.image_uris, back?.image_uris];

  const row = {
    id: card.id,
    oracleId,
    lang: card.lang,
    name: card.name,
    printedName,
    setCode: card.set,
    setName: card.set_name,
    collectorNumber: card.collector_number,
    releasedAt: card.released_at,
    rarity: card.rarity,
    typeLine: card.type_line ?? front?.type_line ?? null,
    finishes: card.finishes,
    imageStatus: card.image_status,
    imageUrl: (hasImage && images[0]?.normal) || null,
    imageBackUrl: (hasImage && images[1]?.normal) || null,
    // Em linhas separadas, para a busca saber onde cada nome começa.
    search: [card.name, printedName ?? ""].map(normalizeText).filter(Boolean).join("\n"),
    faces:
      card.lang === "en" || card.lang === "pt"
        ? faces.map((face) => toFace(face, card.lang === "en"))
        : null,
    legalities: card.legalities && pickFormats(card.legalities),
    colorIdentity: card.color_identity,
    colors: card.colors ?? sumColors(faces),
    manaValue: card.cmc ?? front?.cmc,
  };
  const missing = Object.entries(row).find(([, value]) => value === undefined);
  if (missing) throw new Error(`Carta do Scryfall sem ${missing[0]}: ${card.id}`);
  return row as CardRow;
}

/** Uma carta com uma face azul e outra vermelha é das duas cores. */
const sumColors = (faces: RawFace[]) =>
  faces.some(({ colors }) => colors)
    ? [...new Set(faces.flatMap(({ colors }) => colors ?? []))].sort()
    : undefined;

const pickFormats = (legalities: Record<string, Legality>) =>
  Object.fromEntries(
    FORMATS.flatMap((format) => (legalities[format] ? [[format, legalities[format]]] : [])),
  );

function toFace(face: RawFace, english: boolean): CardFace {
  const values = {
    manaCost: face.mana_cost,
    typeLine: english ? face.type_line : face.printed_type_line,
    text: english ? face.oracle_text : face.printed_text,
    power: face.power,
    toughness: face.toughness,
    loyalty: face.loyalty,
    defense: face.defense,
  };
  const present = Object.entries(values).filter(([, value]) => value);
  return {
    name: (english ? undefined : face.printed_name) ?? face.name,
    ...Object.fromEntries(present),
  };
}
