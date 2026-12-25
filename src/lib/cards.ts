// Vocabulário das cartas usado pelo servidor e pelas telas.
export const FINISHES = ["nonfoil", "foil", "etched"] as const;
export type Finish = (typeof FINISHES)[number];

/** Da melhor para a pior; ao adicionar uma carta, o padrão é NM. */
export const CONDITIONS = ["M", "NM", "SP", "MP", "HP", "D"] as const;
export type Condition = (typeof CONDITIONS)[number];

/** Códigos de idioma do Scryfall, com o português primeiro. */
export const LANGUAGES = [
  "pt",
  "en",
  "es",
  "fr",
  "de",
  "it",
  "ja",
  "ko",
  "ru",
  "zhs",
  "zht",
] as const;
export type Language = (typeof LANGUAGES)[number];

/** Dados de jogo de uma face. Só traz o que a face tem; sem tradução, `text` fica ausente. */
export type CardFace = {
  name: string;
  manaCost?: string;
  typeLine?: string;
  text?: string;
  power?: string;
  toughness?: string;
  loyalty?: string;
  defense?: string;
};

/** Quantas cartas a comparação mostra; no celular cabem duas por vez. */
export const COMPARISON_MAX = 4;

/** Situação de uma carta em um formato, com os códigos do Scryfall. */
export type Legality = "legal" | "not_legal" | "banned" | "restricted";
