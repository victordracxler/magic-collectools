import type { CardFilters, FilterableCard } from "../../src/lib/card-filters";

type SampleCard = FilterableCard & { name: string };

const card = (name: string, typeLine: string, changes: Partial<SampleCard> = {}): SampleCard => ({
  name,
  typeLine,
  setCode: "exe",
  rarity: "common",
  colors: [],
  colorIdentity: [],
  manaValue: 0,
  ...changes,
});
/** Uma carta cuja identidade é a própria cor. */
const colored = (colors: string[], manaValue: number, rarity = "common") => ({
  colors,
  colorIdentity: colors,
  manaValue,
  rarity,
});

/** Cada uma é uma carta diferente, com uma só impressão, em inglês. */
export const FILTER_CARDS: SampleCard[] = [
  card("Vermelha", "Creature — Dragon", colored(["R"], 6, "rare")),
  card("Verde", "Creature — Plant", colored(["G"], 2)),
  card("Vermelha e verde", "Legendary Creature — Dragon Shaman", colored(["G", "R"], 4, "mythic")),
  card("Vermelha e azul", "Instant", colored(["R", "U"], 1, "uncommon")),
  // Como Bosh, Iron Golem: sem cor, com um símbolo vermelho no texto.
  card("Golem", "Artifact Creature — Golem", { colorIdentity: ["R"], manaValue: 8 }),
  card("Incolor", "Artifact", { manaValue: 1, setCode: "out" }),
  card("Usina", "Land — Urza's Power-Plant"),
  card("Meio", "Creature — Human Child", colored(["W"], 0.5)),
  card("Doutora", "Legendary Creature — Time Lord Doctor", colored(["W"], 4, "rare")),
  card("Duas faces", "Creature — Human Wizard // Enchantment — Aura", colored(["U"], 2)),
  // Como em uma base que ainda não foi recarregada.
  card("Antiga", "Creature — Dragon", { colors: null, manaValue: null, colorIdentity: ["R"] }),
  card("Sem tipo", "", { typeLine: null, colors: null, manaValue: null, colorIdentity: null }),
];

/** O que cada filtro deixa passar. Vale no navegador e no banco, que não podem divergir. */
export const FILTER_CASES: [title: string, filters: Partial<CardFilters>, names: string[]][] = [
  ["edição", { set: "out" }, ["Incolor"]],
  ["tipo, com as cartas de mais de um", { type: "artifact" }, ["Golem", "Incolor"]],
  ["tipo da frente", { type: "creature", maxCost: 2, colors: ["U"] }, ["Duas faces"]],
  ["tipo do verso", { type: "enchantment" }, ["Duas faces"]],
  ["terreno", { type: "land" }, ["Usina"]],
  ["subtipo", { subtype: "Dragon" }, ["Vermelha", "Vermelha e verde", "Antiga"]],
  ["Plant não acha Power-Plant", { subtype: "Plant" }, ["Verde"]],
  ["Power-Plant", { subtype: "Power-Plant" }, ["Usina"]],
  ["subtipo com apóstrofo", { subtype: "Urza's" }, ["Usina"]],
  ["subtipo de duas palavras", { subtype: "Time Lord" }, ["Doutora"]],
  ["subtipo do verso", { subtype: "Aura" }, ["Duas faces"]],
  ["subtipo com curinga do banco", { subtype: "Dra%" }, []],
  ["uma cor", { colors: ["R"] }, ["Vermelha", "Vermelha e verde", "Vermelha e azul"]],
  ["duas cores", { colors: ["R", "G"] }, ["Vermelha e verde"]],
  ["incolor", { colors: ["C"] }, ["Golem", "Incolor", "Usina"]],
  [
    "uma cor na identidade",
    { colorMode: "identity", colors: ["R"] },
    ["Vermelha", "Golem", "Incolor", "Usina", "Antiga"],
  ],
  [
    "duas cores na identidade",
    { colorMode: "identity", colors: ["R", "G"] },
    ["Vermelha", "Verde", "Vermelha e verde", "Golem", "Incolor", "Usina", "Antiga"],
  ],
  ["incolor na identidade", { colorMode: "identity", colors: ["C"] }, ["Incolor", "Usina"]],
  ["só mínimo", { minCost: 4 }, ["Vermelha", "Vermelha e verde", "Golem", "Doutora"]],
  [
    "só máximo, com terreno e custo ½",
    { maxCost: 1 },
    ["Vermelha e azul", "Incolor", "Usina", "Meio"],
  ],
  [
    "mínimo e máximo",
    { minCost: 2, maxCost: 4 },
    ["Verde", "Vermelha e verde", "Doutora", "Duas faces"],
  ],
  ["mínimo zero", { minCost: 0, maxCost: 0 }, ["Usina"]],
  ["uma raridade", { rarities: ["mythic"] }, ["Vermelha e verde"]],
  [
    "várias raridades",
    { rarities: ["rare", "mythic"] },
    ["Vermelha", "Vermelha e verde", "Doutora"],
  ],
  [
    "filtros combinados",
    { type: "creature", colors: ["R"], rarities: ["rare", "uncommon"], minCost: 1 },
    ["Vermelha"],
  ],
  ["combinação sem resultado", { type: "land", colors: ["R"] }, []],
];
