import { normalizeText } from "./search";

/** Formatos com regras conferidas pelo app, na ordem em que a tela os oferece. */
export const FORMATS = [
  "commander",
  "standard",
  "pioneer",
  "modern",
  "legacy",
  "vintage",
  "pauper",
] as const;
export type Format = (typeof FORMATS)[number];

/** Outros nomes para um formato da lista. */
const ALIASES: Record<string, Format> = { edh: "commander" };

/** O código do formato ou, se ele não for da lista, o próprio texto. */
export function toFormat(text: string): string {
  const key = normalizeText(text);
  return FORMATS.find((format) => format === key) ?? ALIASES[key] ?? text;
}

export const isListed = (format: string): format is Format =>
  (FORMATS as readonly string[]).includes(format);

export const isCommander = (format: string) => format === "commander";

/** Partes de um deck: as cartas principais e o sideboard. */
export const BOARDS = ["main", "side"] as const;
export type Board = (typeof BOARDS)[number];

/** O jogo só admite dois comandantes, em casos como Partner e Background. */
export const MAX_COMMANDERS = 2;

export const DECK_NAME_MAX = 60;
export const FORMAT_NAME_MAX = 40;

/** Cópias da coleção que não estão em nenhum deck. Os decks podem ter mais do que a pessoa possui. */
export const freeCopies = ({
  quantity,
  decks,
}: {
  quantity: number;
  decks: { quantity: number }[];
}) => Math.max(0, quantity - decks.reduce((sum, deck) => sum + deck.quantity, 0));
