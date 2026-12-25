import { randomUUID } from "node:crypto";

import { afterAll, beforeEach, describe, expect, it } from "vitest";

import { COMPARISON_MAX } from "@/lib/cards";
import { getComparison } from "@/server/cards/comparison";
import { getDb } from "@/server/db";

import { clearCards, newCard, newDeck, newUser } from "../support/collection";

let userId: string;

beforeEach(async () => {
  await clearCards();
  userId = await newUser();
});
afterAll(clearCards);

const give = (owner: string, cardId: string, quantity: number, condition = "NM") =>
  getDb().collectionItem.create({
    data: { userId: owner, cardId, quantity, condition, finish: "nonfoil", language: "en" },
  });

/** Uma carta diferente das outras. */
const newOtherCard = (changes: Parameters<typeof newCard>[0] = {}) =>
  newCard({ oracleId: randomUUID(), collectorNumber: randomUUID().slice(0, 8), ...changes });

const english = { name: "Lightning Bolt", manaCost: "{R}", typeLine: "Instant", text: "3 damage." };
const portuguese = { name: "Raio", manaCost: "{R}", typeLine: "Mágica Instantânea", text: "3." };
const image = (name: string) => `https://imagens.example.com/normal/${name}.jpg`;

const compareOne = async (id: string) => (await getComparison(userId, [id])).cards[0]!;

describe("quais cartas entram na comparação (REQ-CMP-02)", () => {
  it("mantém a ordem do endereço", async () => {
    const ids = [];
    for (const name of ["C", "A", "B"]) ids.push((await newOtherCard({ name })).id);

    const { cards, ignored } = await getComparison(userId, ids);
    expect(cards.map(({ id }) => id)).toEqual(ids);
    expect(ignored).toBe(0);
  });

  it("conta uma vez duas impressões da mesma carta, sem dizer que ignorou", async () => {
    const first = await newCard();
    const second = await newCard({ setCode: "clu", collectorNumber: "141" });

    const { cards, ignored } = await getComparison(userId, [first.id, second.id, first.id]);
    expect(cards).toMatchObject([{ id: first.id, oracleId: first.oracleId }]);
    expect(ignored).toBe(0);
  });

  it("ignora, sem erro, id inválido, desconhecido ou além do máximo", async () => {
    const ids = [];
    for (let index = 0; index <= COMPARISON_MAX; index++) ids.push((await newOtherCard()).id);

    const { cards, ignored } = await getComparison(userId, ["' OR 1=1", randomUUID(), ...ids]);
    // As que valem ocupam os lugares, mesmo depois de outras que não valem.
    expect(cards.map(({ id }) => id)).toEqual(ids.slice(0, COMPARISON_MAX));
    expect(ignored).toBe(3);
  });

  it("sem nenhum id, vem vazia", async () => {
    expect(await getComparison(userId, [])).toEqual({ cards: [], ignored: 0 });
  });
});

describe("textos em português e em inglês (REQ-CMP-04)", () => {
  it("usa os da mesma impressão, com a imagem de cada idioma", async () => {
    const { id } = await newCard({ faces: [english], imageUrl: image("en") });
    await newCard({
      lang: "pt",
      printedName: "Raio",
      faces: [portuguese],
      imageUrl: image("pt"),
    });

    expect(await compareOne(id)).toMatchObject({
      pt: { name: "Raio", faces: [portuguese], imageUrl: image("pt") },
      en: { name: "Lightning Bolt", faces: [english], imageUrl: image("en") },
    });
  });

  it("dá o mesmo resultado a partir da carta em português", async () => {
    await newCard({ faces: [english], imageUrl: image("en") });
    const { id } = await newCard({ lang: "pt", printedName: "Raio", faces: [portuguese] });

    expect(await compareOne(id)).toMatchObject({
      id,
      // Sem imagem em português, vale a em inglês da mesma impressão.
      pt: { name: "Raio", imageUrl: image("en") },
      en: { faces: [english], imageUrl: image("en") },
    });
  });

  it("sem texto na impressão, usa o da mais recente que tenha, com a imagem da própria", async () => {
    const { id } = await newCard({ faces: [english], imageUrl: image("en") });
    const pt = { lang: "pt", printedName: "Raio" };
    const withText = (text: string) => ({ ...pt, faces: [{ ...portuguese, text }] });
    await newCard({ ...pt, faces: [{ name: "Raio", manaCost: "{R}" }] });
    const other = (setCode: string, year: number) => ({
      setCode,
      releasedAt: new Date(`${year}-01-01`),
      imageUrl: image(setCode),
    });
    await newCard({ ...withText("Antigo."), ...other("old", 2010) });
    await newCard({ ...withText("Recente."), ...other("rec", 2020) });
    await newCard({ ...pt, faces: [{ name: "Raio" }], ...other("sem", 2024) });
    await newCard({ ...withText("Substituído."), ...other("sub", 2025), replaced: true });

    expect((await compareOne(id)).pt).toEqual({
      name: "Raio",
      faces: [{ ...portuguese, text: "Recente." }],
      imageUrl: image("en"),
      imageBackUrl: null,
    });
  });

  it("sem nenhum texto em português, `pt` é nulo", async () => {
    const { id } = await newCard({ faces: [english] });
    await newCard({ lang: "pt", printedName: "Raio", faces: [{ name: "Raio" }] });

    expect(await compareOne(id)).toMatchObject({ pt: null, en: { faces: [english] } });
  });

  it("falta de texto em uma só face também conta como sem português", async () => {
    const back = { name: "Verso", text: "Flying" };
    const { id } = await newCard({ faces: [english, back] });
    await newCard({ lang: "pt", printedName: "Raio", faces: [portuguese, { name: "Verso" }] });

    expect((await compareOne(id)).pt).toBeNull();
  });

  it("carta sem regras em idioma nenhum continua em português, com o tipo em inglês se faltar", async () => {
    const bear = { name: "Grizzly Bears", typeLine: "Creature — Bear", power: "2", toughness: "2" };
    const { id } = await newCard({ name: bear.name, faces: [bear] });
    await newCard({
      name: bear.name,
      lang: "pt",
      printedName: "Ursos Pardos",
      faces: [{ name: "Ursos Pardos", power: "2", toughness: "2" }],
    });

    expect((await compareOne(id)).pt).toMatchObject({
      name: "Ursos Pardos",
      faces: [{ name: "Ursos Pardos", typeLine: "Creature — Bear", power: "2" }],
    });
  });

  it("impressão que não existe em inglês usa o texto da edição em inglês mais nova", async () => {
    const { id } = await newCard({ lang: "ja", printedName: "稲妻", imageUrl: image("ja") });
    const old = { ...english, text: "Old." };
    await newCard({ setCode: "a", releasedAt: new Date("2010-01-01"), faces: [old] });
    await newCard({ setCode: "b", releasedAt: new Date("2020-01-01"), faces: [english] });

    expect(await compareOne(id)).toMatchObject({
      pt: null,
      en: { name: "Lightning Bolt", faces: [english], imageUrl: image("ja") },
    });
  });

  it("carta sem dados de jogo ainda traz nome e tipo", async () => {
    const { id } = await newCard({ lang: "ph", typeLine: "Legendary Creature" });

    expect(await compareOne(id)).toMatchObject({
      pt: null,
      en: { name: "Lightning Bolt", faces: [{ typeLine: "Legendary Creature" }] },
    });
  });

  it("não repete a face de uma carta reversível", async () => {
    const { id } = await newCard({ faces: [english, english] });
    expect((await compareOne(id)).en.faces).toEqual([english]);
  });
});

describe("cópias e decks (REQ-CMP-03 e 05)", () => {
  it("soma as cópias de todas as edições", async () => {
    const card = await newCard();
    const other = await newCard({ setCode: "clu", collectorNumber: "141" });
    await give(userId, card.id, 1);
    await give(userId, other.id, 2);

    expect((await compareOne(card.id)).owned).toBe(3);
  });

  it("soma as cópias de cada deck e de cada parte dele", async () => {
    const card = await newCard();
    const [near, played] = [await give(userId, card.id, 1), await give(userId, card.id, 1, "SP")];
    await newDeck(userId, "Vermelho", { [near.id]: 1, [played.id]: 1 }, { side: { [near.id]: 1 } });
    await newDeck(userId, "Azul", { [near.id]: 4 });
    await newDeck(userId, "Sem a carta", {});

    expect((await compareOne(card.id)).decks).toEqual([
      { name: "Azul", quantity: 4 },
      { name: "Vermelho", quantity: 3 },
    ]);
  });

  it("cita também o deck que usa a carta sem ela estar na coleção (REQ-DEC-16)", async () => {
    const card = await newCard();
    const { id: deckId } = await newDeck(userId, "Azul", {});
    await getDb().outsideCard.create({ data: { deckId, cardId: card.id, quantity: 2 } });

    expect(await compareOne(card.id)).toMatchObject({
      owned: 0,
      decks: [{ name: "Azul", quantity: 2 }],
    });
  });

  it("com o mesmo endereço, cada conta recebe as próprias cópias e os próprios decks", async () => {
    const card = await newCard();
    const other = await newUser();
    const [mine, theirs] = [await give(userId, card.id, 1), await give(other, card.id, 5)];
    await newDeck(userId, "Meu", { [mine.id]: 1 });
    await newDeck(other, "Alheio", { [theirs.id]: 5 });
    const third = await newUser();

    const seenBy = async (owner: string) => (await getComparison(owner, [card.id])).cards;
    expect(await seenBy(userId)).toMatchObject([
      { owned: 1, decks: [{ name: "Meu", quantity: 1 }] },
    ]);
    expect(await seenBy(other)).toMatchObject([
      { owned: 5, decks: [{ name: "Alheio", quantity: 5 }] },
    ]);
    expect(await seenBy(third)).toMatchObject([{ owned: 0, decks: [] }]);
  });
});
