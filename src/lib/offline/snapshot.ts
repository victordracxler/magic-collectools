// Contrato entre a API e a cópia da coleção guardada no aparelho.

/** Aumente ao mudar o formato: cópias de outra versão são ignoradas até sincronizar de novo. */
export const SNAPSHOT_VERSION = 4;

export const IMAGE_CACHE = "imagens-das-cartas";

/** Um item da coleção com os dados da carta, já no idioma da cópia. */
export type OfflineCard = {
  id: string;
  /** Carta no idioma da cópia ou, se o Scryfall não a tiver, a impressão de base. */
  scryfallId: string;
  /** O mesmo em todas as edições da carta; serve para listá-las. */
  oracleId: string;
  /** Em inglês. */
  name: string;
  printedName: string | null;
  setCode: string;
  setName: string;
  collectorNumber: string;
  quantity: number;
  finish: string;
  condition: string;
  language: string;
  location: { id: string; name: string } | null;
  decks: { name: string; quantity: number }[];
  imageUrl: string | null;
  imageBackUrl: string | null;
  /** Texto de cada face que tem um, sempre em inglês. */
  englishText: { name: string; text: string }[];
  /** Tipo em inglês; com os quatro seguintes, é o que os filtros da busca leem. */
  typeLine: string | null;
  /** Letras das cores. Nulo se a base ainda não tem o dado, como nos dois seguintes. */
  colors: string[] | null;
  colorIdentity: string[] | null;
  manaValue: number | null;
  /** A da impressão do item. */
  rarity: string;
  /** Data e hora de inclusão, em ISO 8601. */
  addedAt: string;
};

export type Snapshot = {
  version: number;
  userId: string;
  /** Data e hora da cópia, em ISO 8601. */
  syncedAt: string;
  cards: OfflineCard[];
  /** Nome em português dos subtipos destas cartas, pelo nome em inglês; só os que a base traduz. */
  subtypeNames: Record<string, string>;
};
