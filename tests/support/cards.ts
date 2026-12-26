import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "../../src/generated/prisma/client";

import { testEnv } from "./env";

/** Endereço de mentira: os testes respondem às imagens sem acessar a internet. */
export const IMAGE_HOST = "https://imagens.example.com";
const image = (name: string) => `${IMAGE_HOST}/normal/${name}.jpg`;

const FORMATS = ["commander", "standard", "pioneer", "modern", "legacy", "vintage", "pauper"];
const legalIn = (formats: string[], others: Record<string, string> = {}) => ({
  ...Object.fromEntries(
    FORMATS.map((format) => [format, formats.includes(format) ? "legal" : "not_legal"]),
  ),
  ...others,
});

const card = (number: number, changes: object) => ({
  id: `00000000-0000-4000-8000-${String(number).padStart(12, "0")}`,
  lang: "en",
  printedName: null as string | null,
  rarity: "common",
  finishes: ["nonfoil", "foil"],
  imageStatus: "highres_scan",
  imageUrl: null as string | null,
  imageBackUrl: null as string | null,
  legalities: legalIn(FORMATS),
  colors: [] as string[],
  colorIdentity: [] as string[],
  manaValue: 0,
  ...changes,
});
const oracle = (number: number) => `00000000-0000-4000-9000-${String(number).padStart(12, "0")}`;

const bolt = {
  oracleId: oracle(1),
  name: "Lightning Bolt",
  setCode: "2x2",
  setName: "Double Masters 2022",
  collectorNumber: "117",
  releasedAt: new Date("2022-07-08"),
  typeLine: "Instant",
  legalities: legalIn(["commander", "modern", "legacy", "vintage", "pauper"]),
  rarity: "uncommon",
  colors: ["R"],
  colorIdentity: ["R"],
  manaValue: 1,
};
const solRing = {
  oracleId: oracle(2),
  name: "Sol Ring",
  setCode: "c21",
  setName: "Commander 2021",
  collectorNumber: "263",
  releasedAt: new Date("2021-04-23"),
  typeLine: "Artifact",
  rarity: "uncommon",
  manaValue: 1,
  legalities: legalIn(["commander"], { legacy: "banned", vintage: "restricted" }),
};
const delver = {
  oracleId: oracle(3),
  name: "Delver of Secrets // Insectile Aberration",
  setCode: "isd",
  setName: "Innistrad",
  collectorNumber: "51",
  releasedAt: new Date("2011-09-30"),
  typeLine: "Creature — Human Wizard // Creature — Human Insect",
  colors: ["U"],
  colorIdentity: ["U"],
  manaValue: 1,
};

const filtered = (
  name: string,
  collectorNumber: string,
  typeLine: string,
  colors: string[],
  manaValue: number,
) => ({
  name,
  setCode: "flt",
  setName: "Edição dos filtros",
  collectorNumber,
  releasedAt: new Date("2020-01-01"),
  typeLine,
  colors,
  colorIdentity: colors,
  manaValue,
});

/** Cartas de exemplo; os itens apontam para a impressão em inglês. */
export const CARDS = {
  /** Em português não tem imagem própria. Sem texto de regras em nenhum idioma. */
  bolt: card(1, {
    ...bolt,
    imageUrl: image("raio"),
    faces: [{ name: "Lightning Bolt", manaCost: "{R}", typeLine: "Instant" }],
  }),
  boltPt: card(2, {
    ...bolt,
    lang: "pt",
    printedName: "Raio",
    faces: [{ name: "Raio", manaCost: "{R}", typeLine: "Mágica Instantânea" }],
  }),
  boltEs: card(9, { ...bolt, lang: "es", printedName: "Rayo" }),
  /** Outra edição, só em inglês, sem foil e com outra raridade. */
  boltClue: card(3, {
    ...bolt,
    rarity: "rare",
    setCode: "clu",
    setName: "Ravnica: Clue Edition",
    collectorNumber: "141",
    releasedAt: new Date("2024-02-23"),
    finishes: ["nonfoil"],
    imageUrl: image("raio-clue"),
  }),
  solRing: card(4, {
    ...solRing,
    finishes: ["nonfoil", "foil", "etched"],
    imageUrl: image("anel"),
    faces: [{ name: "Sol Ring", manaCost: "{1}", typeLine: "Artifact", text: "{T}: Add {C}{C}." }],
  }),
  solRingPt: card(5, {
    ...solRing,
    lang: "pt",
    printedName: "Anel Solar",
    imageUrl: image("anel-pt"),
    faces: [
      { name: "Anel Solar", manaCost: "{1}", typeLine: "Artefato", text: "{T}: Adicione {C}{C}." },
    ],
  }),
  /** Dupla face, sem versão em português. */
  delver: card(6, {
    ...delver,
    imageUrl: image("investigador"),
    imageBackUrl: image("aberracao"),
    faces: [
      {
        name: "Delver of Secrets",
        manaCost: "{U}",
        typeLine: "Creature — Human Wizard",
        power: "1",
        toughness: "1",
        text: "At the beginning of your upkeep, look at the top card of your library.",
      },
      {
        name: "Insectile Aberration",
        typeLine: "Creature — Human Insect",
        power: "3",
        toughness: "2",
        text: "Flying",
      },
    ],
  }),
  /** Só existe em phyrexiano. */
  norn: card(8, {
    oracleId: oracle(5),
    name: "Elesh Norn, Mother of Machines",
    lang: "ph",
    setCode: "one",
    setName: "Phyrexia: All Will Be One",
    collectorNumber: "416",
    releasedAt: new Date("2023-02-10"),
    imageUrl: image("norn"),
  }),
  /** Sem nenhuma imagem. */
  outpost: card(7, {
    oracleId: oracle(4),
    name: "Abandoned Outpost",
    setCode: "ody",
    setName: "Odyssey",
    collectorNumber: "312",
    releasedAt: new Date("2001-10-01"),
    imageStatus: "missing",
    typeLine: "Land",
    colorIdentity: ["W"],
  }),
  forest: card(10, {
    oracleId: oracle(6),
    name: "Forest",
    setCode: "neo",
    setName: "Kamigawa: Neon Dynasty",
    collectorNumber: "301",
    releasedAt: new Date("2022-02-18"),
    imageUrl: image("floresta"),
    typeLine: "Basic Land — Forest",
    colorIdentity: ["G"],
  }),
  /** Pode ser comandante. */
  omnath: card(11, {
    oracleId: oracle(7),
    name: "Omnath, Locus of Mana",
    setCode: "wwk",
    setName: "Worldwake",
    collectorNumber: "109",
    releasedAt: new Date("2010-02-05"),
    imageUrl: image("omnath"),
    typeLine: "Legendary Creature — Elemental",
    rarity: "mythic",
    colors: ["G"],
    colorIdentity: ["G"],
    manaValue: 3,
  }),
  /** Como em uma base carregada por uma versão anterior do app: sem legalidade nem cor. */
  enigma: card(12, {
    oracleId: oracle(8),
    name: "Enigma",
    setCode: "exe",
    setName: "Edição de exemplo",
    collectorNumber: "e1",
    releasedAt: new Date("2020-01-01"),
    typeLine: "Artifact",
    legalities: undefined,
  }),
  /** Daqui em diante, cartas inventadas para os filtros da busca, em uma edição só delas. */
  dragon: card(13, {
    ...filtered("Ember Drake", "1", "Creature — Dragon", ["R"], 6),
    oracleId: oracle(9),
    rarity: "rare",
    imageUrl: image("dragao"),
  }),
  dragonPt: card(14, {
    ...filtered("Ember Drake", "1", "Creature — Dragon", ["R"], 6),
    oracleId: oracle(9),
    lang: "pt",
    printedName: "Dragonete da Brasa",
    rarity: "rare",
    faces: [{ name: "Dragonete da Brasa", manaCost: "{5}{R}", typeLine: "Criatura — Dragão" }],
  }),
  /** Nunca impressa em português. */
  dragonDuo: card(15, {
    ...filtered("Twin-Hued Drake", "2", "Creature — Dragon", ["G", "R"], 4),
    oracleId: oracle(10),
    rarity: "mythic",
  }),
  mossBear: card(16, {
    ...filtered("Moss Bear", "3", "Creature — Bear", ["G"], 2),
    oracleId: oracle(11),
  }),
  /** Sem cor, com um símbolo vermelho no texto. */
  redGolem: card(17, {
    ...filtered("Furnace Golem", "4", "Artifact Creature — Golem", [], 8),
    oracleId: oracle(12),
    colorIdentity: ["R"],
    rarity: "rare",
  }),
} as const;

/** Setenta cartas "Vitrine 01", "Vitrine 02"…: mais que uma página de resultados. */
export const SHOWCASE = 70;
const showcase = Array.from({ length: SHOWCASE }, (_, index) => {
  const number = String(index + 1).padStart(2, "0");
  return card(5000 + index, {
    oracleId: oracle(5000 + index),
    name: `Vitrine ${number}`,
    setCode: "vit",
    setName: "Vitrine",
    collectorNumber: number,
    releasedAt: new Date("2020-01-01"),
    imageUrl: image(`vitrine-${number}`),
    typeLine: "Conspiracy",
    rarity: "special",
    manaValue: 50,
  });
});

/** Data dos dados das cartas, como a tela a mostra. */
export const CARDS_DATE = { iso: "2026-12-21T10:00:00.000Z", text: "21 de dezembro de 2026" };

let client: PrismaClient | undefined;
const db = () =>
  (client ??= new PrismaClient({
    adapter: new PrismaPg({ connectionString: testEnv("_e2e").DATABASE_URL }),
  }));

/** Sem acento e em minúsculas, como o app compara os nomes. */
const toKey = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

/** Roda uma vez, antes de todos os testes, com o servidor já no ar e o banco migrado. */
export default async function seedCards() {
  await db().collectionItem.deleteMany();
  await db().outsideCard.deleteMany();
  await db().card.deleteMany();
  await db().card.createMany({
    data: [...Object.values(CARDS), ...showcase].map((one) => {
      const row = one as unknown as typeof one & { name: string };
      const search = [row.name, row.printedName ?? ""].map(toKey).filter(Boolean).join("\n");
      return { ...row, search } as never;
    }),
  });
  const loaded = {
    loadedAt: new Date(),
    fileUpdatedAt: new Date(CARDS_DATE.iso),
    fieldsVersion: 3,
  };
  await db().cardSync.upsert({ where: { id: 1 }, create: loaded, update: loaded });
  await db().$disconnect();
  client = undefined;
}

/** As que podem ser a impressão de base de um item. */
type SampleCard = Exclude<keyof typeof CARDS, "boltPt" | "boltEs" | "solRingPt" | "dragonPt">;

type SampleItem = {
  card: SampleCard;
  quantity?: number;
  finish?: string;
  condition?: string;
  language?: string;
  location?: string;
  /** Cópias por deck, pelo nome; o deck é criado se ainda não existir. */
  decks?: Record<string, number>;
};

const createDeck = (userId: string, name: string) =>
  db().deck.create({ data: { userId, name, nameKey: toKey(name), format: "commander" } });

/** Põe itens direto na coleção de uma conta. */
export async function giveItems(email: string, items: SampleItem[]) {
  const { id: userId } = await db().user.findUniqueOrThrow({ where: { email } });
  const findDeck = async (name: string) =>
    (await db().deck.findFirst({ where: { userId, name } })) ?? (await createDeck(userId, name));

  for (const { card: key, location, decks = {}, ...attributes } of items) {
    const nameKey = location?.toLowerCase();
    const place =
      location && nameKey
        ? await db().location.upsert({
            where: { userId_nameKey: { userId, nameKey } },
            create: { userId, name: location, nameKey },
            update: {},
          })
        : null;
    const item = await db().collectionItem.create({
      data: {
        userId,
        cardId: CARDS[key].id,
        locationId: place?.id,
        quantity: 1,
        finish: "nonfoil",
        condition: "NM",
        language: "pt",
        ...attributes,
      },
    });
    for (const [name, quantity] of Object.entries(decks)) {
      const { id: deckId } = await findDeck(name);
      await db().allocation.create({ data: { deckId, itemId: item.id, quantity } });
    }
  }
}

/**
 * Põe na coleção muitos itens, cada um de uma carta com nome e imagem próprios: "Página 001",
 * "Página 002" e assim por diante.
 */
export async function giveManyItems(email: string, count: number) {
  const { id: userId } = await db().user.findUniqueOrThrow({ where: { email } });
  const cards = Array.from({ length: count }, (_, index) => {
    const number = String(index + 1).padStart(3, "0");
    return card(1000 + index, {
      oracleId: oracle(1000 + index),
      name: `Página ${number}`,
      setCode: "exe",
      setName: "Edição de exemplo",
      collectorNumber: number,
      releasedAt: new Date("2020-01-01"),
      imageUrl: image(`pagina-${number}`),
      search: `pagina ${number}`,
    });
  });
  // Outro teste, ao mesmo tempo, pode já ter criado as mesmas cartas.
  await db().card.createMany({ data: cards as never, skipDuplicates: true });
  await db().collectionItem.createMany({
    data: cards.map(({ id }) => ({
      userId,
      cardId: id,
      quantity: 1,
      finish: "nonfoil",
      condition: "NM",
      language: "en",
    })),
  });
}

/** O que está no banco, para conferir o que a tela gravou. */
export const itemsOf = (email: string) =>
  db().collectionItem.findMany({
    where: { user: { email } },
    include: { location: true, allocations: true },
    orderBy: { createdAt: "asc" },
  });

/** Apaga um local por fora, como outra aba faria. */
export async function deleteLocation(email: string, name: string) {
  const location = { name, user: { email } };
  await db().collectionItem.updateMany({ where: { location }, data: { locationId: null } });
  await db().location.deleteMany({ where: location });
}

/** Apaga um item por fora, como outra aba faria. */
export const deleteItem = (id: string) => db().collectionItem.delete({ where: { id } });

/** Aloca uma cópia a um deck por fora, como outra aba faria. */
export async function allocate(itemId: string, name: string) {
  const { userId } = await db().collectionItem.findUniqueOrThrow({ where: { id: itemId } });
  const deck = await createDeck(userId, name);
  await db().allocation.create({ data: { deckId: deck.id, itemId, quantity: 1 } });
}

type SampleDeckCard = {
  card: SampleCard;
  /** Cópias no deck; por padrão, uma. */
  quantity?: number;
  /** Cópias na coleção; por padrão, as que estão no deck. Zero é uma carta de fora da coleção. */
  owned?: number;
  board?: "main" | "side";
  commander?: boolean;
};

/** Um deck pronto, com as cartas também na coleção, a não ser as com `owned: 0`. Devolve o id dele. */
export async function giveDeck(
  email: string,
  { name, format = "commander", cards }: { name: string; format?: string; cards: SampleDeckCard[] },
) {
  const { id: userId } = await db().user.findUniqueOrThrow({ where: { email } });
  const deck = await db().deck.create({ data: { userId, name, nameKey: toKey(name), format } });
  for (const { card: key, quantity = 1, owned = quantity, board = "main", commander } of cards) {
    if (owned === 0) {
      const cardId = CARDS[key].id;
      await db().outsideCard.create({
        data: { deckId: deck.id, cardId, quantity, board, commander },
      });
      continue;
    }
    const where = { userId, cardId: CARDS[key].id };
    const item =
      (await db().collectionItem.findFirst({ where })) ??
      (await db().collectionItem.create({
        data: { ...where, quantity: owned, finish: "nonfoil", condition: "NM", language: "pt" },
      }));
    await db().allocation.create({
      data: { deckId: deck.id, itemId: item.id, quantity, board, commander },
    });
  }
  return deck.id;
}

/** O que está gravado em um deck da conta, na ordem dos nomes das cartas. */
export async function deckOf(email: string, name: string) {
  const { allocations, outside, ...deck } = await db().deck.findFirstOrThrow({
    where: { user: { email }, name },
    include: {
      allocations: { include: { item: { include: { card: true } } } },
      outside: { include: { card: true } },
    },
  });
  return {
    ...deck,
    outside: outside.map(({ card, board, quantity }) => ({ name: card.name, board, quantity })),
    cards: allocations
      .map(({ item, board, quantity, commander }) => ({
        name: item.card.name,
        board,
        quantity,
        commander,
      }))
      .sort((a, b) => `${a.name}${a.board}`.localeCompare(`${b.name}${b.board}`)),
  };
}

/** Exclui um deck por fora, como outra aba faria. */
export const deleteDeck = (id: string) => db().deck.delete({ where: { id } });

/** Tira tudo de um deck por fora, como outra aba faria. */
export const emptyDeck = (deckId: string) => db().allocation.deleteMany({ where: { deckId } });
