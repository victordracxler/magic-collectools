import { expect, test } from "vitest";

import { groupByType, sectionsOf, typeOf, type DeckCard } from "./deck-view";
import type { OfflineCard } from "./offline/snapshot";

test.each([
  ["Artifact Land", "land"],
  ["Basic Snow Land — Forest", "land"],
  ["Artifact Creature — Golem", "creature"],
  ["Enchantment Creature — God", "creature"],
  ["Legendary Planeswalker — Ajani", "planeswalker"],
  ["Battle — Siege // Creature — Angel", "battle"],
  // Em cartas de duas faces, vale a da frente.
  ["Instant // Land", "instant"],
  ["Creature — Giant // Instant — Adventure", "creature"],
  ["Kindred Sorcery — Goblin", "sorcery"],
  ["Artifact — Equipment", "artifact"],
  ["Enchantment — Aura", "enchantment"],
  ["Conspiracy", "other"],
  // O que vem depois do travessão é subtipo.
  ["Artifact — Land", "artifact"],
  [null, "other"],
])("%s fica em %s", (typeLine, type) => {
  expect(typeOf(typeLine)).toBe(type);
});

const deckCard = (name: string, typeLine: string | null, changes: Partial<DeckCard> = {}) =>
  ({
    card: { id: name, name, setName: "", collectorNumber: "1" } as OfflineCard,
    typeLine,
    board: "main",
    quantity: 1,
    commander: false,
    problems: [],
    ...changes,
  }) satisfies DeckCard;
const names = (cards: DeckCard[]) => cards.map(({ card }) => card.name);

test("os grupos trazem o total de cópias, com os terrenos por último e outras no fim", () => {
  const groups = groupByType([
    deckCard("Estranha", null),
    deckCard("Forest", "Basic Land — Forest", { quantity: 10 }),
    deckCard("Urso", "Creature — Bear"),
    deckCard("Elfo", "Creature — Elf", { quantity: 2 }),
    deckCard("Raio", "Instant"),
  ]);

  expect(groups.map(({ type, copies }) => [type, copies])).toEqual([
    ["creature", 3],
    ["instant", 1],
    ["land", 10],
    ["other", 1],
  ]);
  expect(names(groups[0]!.cards)).toEqual(["Elfo", "Urso"]);
});

test("um deck vazio não tem grupos", () => {
  expect(groupByType([])).toEqual([]);
});

test("os comandantes e o sideboard ficam fora dos grupos", () => {
  const { commanders, groups, side } = sectionsOf([
    deckCard("Krenko", "Legendary Creature — Goblin", { commander: true }),
    deckCard("Urso", "Creature — Bear"),
    deckCard("Zebra", "Creature — Horse", { board: "side", quantity: 2 }),
    deckCard("Raio", "Instant", { board: "side" }),
  ]);

  expect(names(commanders)).toEqual(["Krenko"]);
  expect(groups).toMatchObject([{ type: "creature", copies: 1 }]);
  expect(names(side)).toEqual(["Raio", "Zebra"]);
});
