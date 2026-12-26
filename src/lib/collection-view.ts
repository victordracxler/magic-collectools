import { lacksData, matchesFilters, type CardFilters } from "./card-filters";
import { CONDITIONS, FINISHES } from "./cards";
import type { OfflineCard } from "./offline/snapshot";
import { normalizeText } from "./search";

export const SORTS = ["nome", "edicao", "quantidade", "inclusao"] as const;
export type Sort = (typeof SORTS)[number];

/** Valor do filtro de local para os itens que não têm nenhum. */
export const NO_LOCATION = "sem-local";

/** Filtros e ordem da coleção; texto vazio é sem filtro. */
export type CollectionView = {
  name: string;
  set: string;
  finish: string;
  condition: string;
  language: string;
  locationId: string;
  sort: Sort;
  direction: "asc" | "desc";
};

export const DEFAULT_VIEW: CollectionView = {
  name: "",
  set: "",
  finish: "",
  condition: "",
  language: "",
  locationId: "",
  sort: "nome",
  direction: "asc",
};

const PARAMS: Record<keyof CollectionView, string> = {
  name: "nome",
  set: "edicao",
  finish: "acabamento",
  condition: "condicao",
  language: "idioma",
  locationId: "local",
  sort: "ordem",
  direction: "direcao",
};
const FIELDS = Object.keys(PARAMS) as (keyof CollectionView)[];
const ALLOWED: Partial<Record<keyof CollectionView, readonly string[]>> = {
  finish: FINISHES,
  condition: CONDITIONS,
  sort: SORTS,
  direction: ["asc", "desc"],
};

export function viewFromParams(params: URLSearchParams): CollectionView {
  const entries = FIELDS.map((field) => {
    const value = params.get(PARAMS[field]);
    const valid = value !== null && (ALLOWED[field]?.includes(value) ?? true);
    return [field, valid ? value : DEFAULT_VIEW[field]];
  });
  return Object.fromEntries(entries) as CollectionView;
}

export function viewToParams(view: CollectionView) {
  const changed = FIELDS.filter((field) => view[field] !== DEFAULT_VIEW[field]);
  return new URLSearchParams(changed.map((field) => [PARAMS[field], view[field]]));
}

/** O nome que aparece na tela: o impresso na cópia ou, sem ele, o em inglês. */
export const displayName = (card: Pick<OfflineCard, "name" | "printedName">) =>
  card.printedName ?? card.name;

// `numeric` põe os números de colecionador na ordem 2, 12, 12a, 100.
const { compare } = new Intl.Collator("pt-BR", { numeric: true });

type Sortable = Pick<OfflineCard, "id" | "name" | "setName" | "collectorNumber">;

const byName = (a: Sortable, b: Sortable) => compare(a.name, b.name);
const bySet = (a: Sortable, b: Sortable) =>
  compare(a.setName, b.setName) || compare(a.collectorNumber, b.collectorNumber);

/** A ordem de sempre: nome em inglês e, na mesma carta, a edição. */
export const compareCards = (a: Sortable, b: Sortable) =>
  byName(a, b) || bySet(a, b) || compare(a.id, b.id);

const COMPARE: Record<Sort, (a: OfflineCard, b: OfflineCard) => number> = {
  nome: byName,
  edicao: bySet,
  quantidade: (a, b) => a.quantity - b.quantity,
  // Datas em ISO 8601 seguem a ordem do texto.
  inclusao: (a, b) => (a.addedAt < b.addedAt ? -1 : Number(a.addedAt > b.addedAt)),
};

/** Itens que atendem a todos os filtros, na ordem escolhida. */
export function applyView(cards: OfflineCard[], view: CollectionView): OfflineCard[] {
  const name = normalizeText(view.name);
  const matches = (wanted: string, value: string) => !wanted || wanted === value;
  const order = COMPARE[view.sort];
  const sign = view.direction === "desc" ? -1 : 1;

  return cards
    .filter(
      (card) =>
        matches(view.set, card.setCode) &&
        matches(view.finish, card.finish) &&
        matches(view.condition, card.condition) &&
        matches(view.language, card.language) &&
        matches(view.locationId, card.location?.id ?? NO_LOCATION) &&
        [card.name, card.printedName ?? ""].some((text) => normalizeText(text).includes(name)),
    )
    .sort((a, b) => sign * order(a, b) || compareCards(a, b));
}

/**
 * Itens da coleção pelo nome e pelos filtros da busca (REQ-BUS-04). Nulo se faltam na base os dados de
 * um filtro em uso: o resultado sairia incompleto.
 */
export function searchCollection(
  cards: OfflineCard[],
  view: Partial<CollectionView>,
  filters: CardFilters,
): OfflineCard[] | null {
  if (lacksData(cards, filters)) return null;
  return applyView(cards, { ...DEFAULT_VIEW, ...view }).filter((card) =>
    matchesFilters(card, filters),
  );
}

/** Os itens de uma mesma carta, na ordem em que apareceriam sozinhos. */
export type CardGroup = {
  items: [OfflineCard, ...OfflineCard[]];
  copies: number;
  editions: number;
};

export const toGroup = (items: CardGroup["items"]): CardGroup => ({
  items,
  copies: items.reduce((sum, { quantity }) => sum + quantity, 0),
  editions: new Set(items.map((card) => `${card.setCode} ${card.collectorNumber}`)).size,
});

/** Os itens da carta, para achar na página o botão que a abre. */
export const itemIds = ({ items }: CardGroup) => items.map(({ id }) => id).join(" ");

/** Cada item como uma carta à parte, para a tela tratar os dois casos do mesmo jeito. */
export const asGroups = (cards: OfflineCard[]) => cards.map((card) => toGroup([card]));

/** Junta os itens da mesma carta. Recebe o resultado de `applyView`, já filtrado e em ordem. */
export function groupCards(cards: OfflineCard[], view: CollectionView): CardGroup[] {
  const byCard = new Map<string, CardGroup["items"]>();
  for (const card of cards) {
    const items = byCard.get(card.oracleId);
    if (items) items.push(card);
    else byCard.set(card.oracleId, [card]);
  }
  const groups = [...byCard.values()].map(toGroup);
  // Nas outras ordens, a carta fica no lugar do primeiro item dela.
  if (view.sort !== "quantidade") return groups;
  const sign = view.direction === "desc" ? -1 : 1;
  return groups.sort((a, b) => sign * (a.copies - b.copies) || byName(a.items[0], b.items[0]));
}
