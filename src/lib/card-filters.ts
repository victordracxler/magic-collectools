// Filtros da busca (REQ-BUS-02), iguais no servidor, no navegador e na cópia do aparelho. A tradução
// para SQL está em src/server/cards/search.ts, e uma só tabela de casos testa as duas.

export const TYPES = [
  "creature",
  "planeswalker",
  "battle",
  "instant",
  "sorcery",
  "artifact",
  "enchantment",
  "land",
] as const;
export type FilterType = (typeof TYPES)[number];

/** As cinco cores e o incolor, com as letras do Scryfall. */
export const COLORS = ["W", "U", "B", "R", "G", "C"] as const;
export type Color = (typeof COLORS)[number];

export const RARITIES = ["common", "uncommon", "rare", "mythic", "special"] as const;
export type Rarity = (typeof RARITIES)[number];

/** Texto e lista vazios, e custo nulo, são sem filtro. */
export type CardFilters = {
  /** Código da edição. */
  set: string;
  type: FilterType | "";
  /** Em inglês. */
  subtype: string;
  colorMode: "color" | "identity";
  /** `C`, de incolor, só aparece sozinho. */
  colors: Color[];
  minCost: number | null;
  maxCost: number | null;
  rarities: Rarity[];
};

export const NO_FILTERS: CardFilters = {
  set: "",
  type: "",
  subtype: "",
  colorMode: "color",
  colors: [],
  minCost: null,
  maxCost: null,
  rarities: [],
};

/** O maior custo que existe é 1.000.000. */
export const COST_DIGITS = 7;

/** O que os filtros leem de uma impressão. */
export type FilterableCard = {
  setCode: string;
  /** Em inglês. */
  typeLine: string | null;
  /** Nulo se a base ainda não tem o dado, como nos dois campos seguintes. */
  colors: string[] | null;
  colorIdentity: string[] | null;
  manaValue: number | null;
  rarity: string;
};

/** O tipo como aparece na carta, em inglês. */
export const typeWord = (type: FilterType) => type[0]!.toUpperCase() + type.slice(1);

export function matchesFilters(card: FilterableCard, filters: CardFilters) {
  const { set, type, subtype, minCost, maxCost, rarities } = filters;
  const hasWord = (word: string) => ` ${card.typeLine ?? ""} `.includes(` ${word} `);
  const { manaValue } = card;
  return (
    (!set || card.setCode === set) &&
    (!type || hasWord(typeWord(type))) &&
    (!subtype || hasWord(subtype)) &&
    matchesColors(card, filters) &&
    (minCost === null || (manaValue !== null && manaValue >= minCost)) &&
    (maxCost === null || (manaValue !== null && manaValue <= maxCost)) &&
    (rarities.length === 0 || (rarities as string[]).includes(card.rarity))
  );
}

function matchesColors(card: FilterableCard, { colorMode, colors }: CardFilters) {
  if (colors.length === 0) return true;
  const own = colorMode === "color" ? card.colors : card.colorIdentity;
  if (own === null) return false;
  if (colors[0] === "C") return own.length === 0;
  return colorMode === "color"
    ? colors.every((color) => own.includes(color))
    : own.every((color) => (colors as string[]).includes(color));
}

/** Marca ou desmarca uma cor. O incolor não combina com as outras. */
export function toggleColor(colors: Color[], color: Color): Color[] {
  if (colors.includes(color)) return colors.filter((one) => one !== color);
  return color === "C"
    ? ["C"]
    : COLORS.filter((one) => one !== "C" && [...colors, color].includes(one));
}

const MIN_LETTERS = 3;

/** Dá para buscar em todas as cartas: com 3 letras do nome ou, sem nome, com algum filtro. */
export function canSearchAll(name: string, filters: CardFilters) {
  const letters = [...name.trim()].length;
  return letters === 0 ? countActive(filters) > 0 : letters >= MIN_LETTERS;
}

/** Quantos filtros estão em uso; mínimo e máximo contam como um. */
export const countActive = ({
  set,
  type,
  subtype,
  colors,
  minCost,
  maxCost,
  rarities,
}: CardFilters) =>
  [set, type, subtype, colors.length, minCost !== null || maxCost !== null, rarities.length].filter(
    Boolean,
  ).length;

export const invertedCost = ({ minCost, maxCost }: CardFilters) =>
  minCost !== null && maxCost !== null && minCost > maxCost;

/** A cor da carta e o custo chegaram depois dos outros dados, com uma recarga da base. */
export const needsNewData = ({ colorMode, colors, minCost, maxCost }: CardFilters) =>
  (colorMode === "color" && colors.length > 0) || minCost !== null || maxCost !== null;

/** Os filtros deixariam de fora cartas que só estão sem os dados. */
export const lacksData = (cards: Pick<FilterableCard, "colors">[], filters: CardFilters) =>
  needsNewData(filters) && cards.some(({ colors }) => colors === null);

const PARAMS = {
  set: "edicao",
  type: "tipo",
  subtype: "subtipo",
  colorMode: "cor-por",
  colors: "cores",
  minCost: "custo-min",
  maxCost: "custo-max",
  rarities: "raridade",
} as const satisfies Record<keyof CardFilters, string>;
const IDENTITY = "identidade";

export function filtersFromParams(params: URLSearchParams): CardFilters {
  const text = (field: keyof CardFilters) => params.get(PARAMS[field]) ?? "";
  const cost = (field: "minCost" | "maxCost") =>
    new RegExp(`^\\d{1,${COST_DIGITS}}$`).test(text(field)) ? Number(text(field)) : null;
  const letters = COLORS.filter((color) => text("colors").includes(color));
  const rarities = text("rarities").split(",");
  return {
    set: text("set"),
    type: TYPES.find((type) => type === text("type")) ?? "",
    subtype: text("subtype"),
    colorMode: text("colorMode") === IDENTITY ? "identity" : "color",
    colors: letters.length > 1 ? letters.filter((color) => color !== "C") : letters,
    minCost: cost("minCost"),
    maxCost: cost("maxCost"),
    rarities: RARITIES.filter((rarity) => rarities.includes(rarity)),
  };
}

export function filtersToParams(filters: CardFilters) {
  const values: Record<keyof CardFilters, string> = {
    set: filters.set,
    type: filters.type,
    subtype: filters.subtype,
    colorMode: filters.colorMode === "identity" ? IDENTITY : "",
    colors: filters.colors.join(""),
    minCost: String(filters.minCost ?? ""),
    maxCost: String(filters.maxCost ?? ""),
    rarities: filters.rarities.join(","),
  };
  return new URLSearchParams(
    (Object.keys(PARAMS) as (keyof CardFilters)[]).flatMap((field) =>
      values[field] ? [[PARAMS[field], values[field]]] : [],
    ),
  );
}

export type SetOption = { code: string; name: string };
export type SubtypeOption = {
  /** Em inglês, como o filtro o compara. */
  name: string;
  /** Em português, se a base trouxer. */
  translation: string | null;
};
/** O que há para escolher nos filtros de edição e de subtipo. */
export type FilterOptions = { sets: SetOption[]; subtypes: SubtypeOption[] };
export const NO_OPTIONS: FilterOptions = { sets: [], subtypes: [] };

/** Os únicos subtipos com espaço no nome. */
const TWO_WORDS = ["Time Lord"];

/** Os subtipos de todas as faces, em inglês e sem repetir. */
export function subtypesOf(typeLine: string | null): string[] {
  const words = (typeLine ?? "").split(" // ").flatMap((face) => {
    let rest = face.split("—")[1] ?? "";
    const whole = TWO_WORDS.filter((name) => ` ${rest} `.includes(` ${name} `));
    for (const name of whole) rest = rest.replace(name, "");
    return [...whole, ...rest.split(/\s+/)];
  });
  return [...new Set(words.filter(Boolean))];
}

const { compare } = new Intl.Collator("pt-BR", { numeric: true });

/** Em ordem alfabética, pelo nome que a pessoa vê. `names` traduz os subtipos. */
export const toSubtypeOptions = (
  subtypes: Iterable<string>,
  names: Record<string, string>,
): SubtypeOption[] =>
  [...new Set(subtypes)]
    .map((name) => ({ name, translation: Object.hasOwn(names, name) ? names[name]! : null }))
    .sort((a, b) => compare(a.translation ?? a.name, b.translation ?? b.name));

/** Só o que existe nas cartas da coleção, que é onde a busca vai procurar. */
export function collectionOptions(
  cards: { setCode: string; setName: string; typeLine: string | null }[],
  subtypeNames: Record<string, string>,
): FilterOptions {
  const sets = new Map(cards.map(({ setCode, setName }) => [setCode, setName]));
  return {
    sets: [...sets].map(([code, name]) => ({ code, name })).sort((a, b) => compare(a.name, b.name)),
    subtypes: toSubtypeOptions(
      cards.flatMap(({ typeLine }) => subtypesOf(typeLine)),
      subtypeNames,
    ),
  };
}
