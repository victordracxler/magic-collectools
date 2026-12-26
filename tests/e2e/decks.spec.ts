import { readFileSync } from "node:fs";

import type { Page } from "@playwright/test";

import messages from "../../src/messages/pt-BR.json" with { type: "json" };
import {
  CARDS_DATE,
  deckOf,
  deleteDeck,
  emptyDeck,
  giveDeck,
  giveItems,
  IMAGE_HOST,
  itemsOf,
} from "../support/cards";

import {
  cardDetail,
  enterAsNewPerson,
  goToArea,
  heading,
  seeCard,
  sideScroll,
} from "./account-steps";
import { APPEARANCES, expect, test } from "./fixtures";

const { CardFilters, Collection, Decks, Header, NotFound, Offline, Search } = messages;
const { form, page: deckPage, picker, problems, status } = Decks;

test.use({ serviceWorkers: "block" });

test.beforeEach(async ({ context }) => {
  const body = readFileSync("public/icon-192.png");
  await context.route(`${IMAGE_HOST}/**`, (route) =>
    route.fulfill({
      body,
      contentType: "image/png",
      headers: { "Access-Control-Allow-Origin": "*" },
    }),
  );
});

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const dialog = (page: Page) => page.getByRole("dialog").last();
const section = (page: Page, name: string) => page.getByRole("region", { name });
const commanders = (page: Page) => page.getByRole("list", { name: /^Comandantes?$/ });
const tag = (page: Page) => page.locator("[data-deck-tag]");
const reasons = (page: Page) => page.getByRole("list", { name: status.reasons });
const row = (page: Page, name: RegExp) =>
  page.getByRole("main").getByRole("listitem").getByRole("button", { name });

/** Entra e abre um deck já montado. */
async function enterDeck(page: Page, deck: Parameters<typeof giveDeck>[1]) {
  const { email } = await enterAsNewPerson(page);
  const id = await giveDeck(email, deck);
  await page.goto(`/decks/${id}`);
  await expect(heading(page)).toHaveText(deck.name);
  return { email, id };
}

/** Cria um deck pela tela, a partir da lista. */
async function createDeck(page: Page, name: string, format: string) {
  await goToArea(page, Header.decks);
  await expect(heading(page)).toHaveText(Decks.title);
  await button(page, Decks.create).or(button(page, Decks.createFirst)).click();
  await page.getByLabel(form.name).fill(name);
  await page.getByLabel(form.format).selectOption({ label: format });
  await dialog(page).getByRole("button", { name: Decks.create }).click();
  await expect(heading(page)).toHaveText(name);
}

/** Abre a busca na coleção e adiciona uma carta por ela. */
async function addFromDeck(page: Page, search: string, name: RegExp) {
  await page.getByLabel(picker.search).fill(search);
  await dialog(page).getByRole("listitem").getByRole("button", { name }).click();
}

test.describe("lista de decks (REQ-DEC-01)", () => {
  test("Decks vem depois de Coleção no PC e à esquerda do scan no celular", async ({
    page,
    isMobile,
  }) => {
    await enterAsNewPerson(page);
    const x = async (name: string, role: "link" | "button" = "link") =>
      (await page.getByRole(role, { name, exact: true }).boundingBox())!;
    const [collection, decks] = [await x(Header.collection), await x(Header.decks)];
    expect(collection.x).toBeLessThan(decks.x);
    if (isMobile) {
      const scan = await x(Header.scan, "button");
      expect(decks.x + decks.width).toBeLessThanOrEqual(scan.x);
      expect(scan.x + scan.width / 2).toBeCloseTo(page.viewportSize()!.width / 2, 0);
    }
  });

  test("sem decks, convida a criar o primeiro; o formato da lista leva ao deck", async ({
    page,
  }) => {
    const { email } = await enterAsNewPerson(page);
    await goToArea(page, Header.decks);
    await expect(page.getByText(Decks.empty)).toBeVisible();
    await button(page, Decks.createFirst).click();
    await expect(page.getByLabel(form.name)).toBeFocused();

    // O app não supõe o formato.
    const submit = dialog(page).getByRole("button", { name: Decks.create });
    await page.getByLabel(form.name).fill("Dragões");
    await submit.click();
    await expect(page.getByText(Collection.errors.DECK_FORMAT)).toBeVisible();
    await page.getByLabel(form.format).selectOption({ label: "Commander" });
    await submit.click();

    await expect(page).toHaveURL(/\/decks\/[\w-]{36}$/);
    await expect(heading(page)).toHaveText("Dragões");
    await expect(page.getByText(Decks.formats.commander, { exact: true })).toBeVisible();
    await expect(page.getByText(deckPage.noCards)).toBeVisible();
    expect(await deckOf(email, "Dragões")).toMatchObject({ format: "commander" });
  });

  test("em “Outro”, o deck mostra o formato escrito", async ({ page }) => {
    await enterAsNewPerson(page);
    await page.goto("/decks");
    await button(page, Decks.createFirst).click();
    await page.getByLabel(form.name).fill("Anos 90");
    await page.getByLabel(form.format).selectOption({ label: form.other });
    await page.getByLabel(form.custom).fill("Premodern");
    await dialog(page).getByRole("button", { name: Decks.create }).click();

    await expect(heading(page)).toHaveText("Anos 90");
    await expect(page.getByText("Premodern", { exact: true })).toBeVisible();
    await page.goto("/decks");
    await expect(page.getByRole("link", { name: /Anos 90.*Premodern/ })).toBeVisible();
  });

  test("nome repetido mostra o erro no campo e mantém o que foi digitado", async ({ page }) => {
    const { email } = await enterAsNewPerson(page);
    await giveDeck(email, { name: "Dragões", cards: [] });
    await page.goto("/decks");
    await button(page, Decks.create).click();
    await page.getByLabel(form.name).fill("dragoes");
    await page.getByLabel(form.format).selectOption({ label: "Modern" });
    await dialog(page).getByRole("button", { name: Decks.create }).click();

    const name = page.getByLabel(form.name);
    await expect(name).toHaveAccessibleDescription(Collection.errors.DECK_EXISTS);
    await expect(name).toHaveValue("dragoes");
    await expect(page.getByLabel(form.format)).toHaveValue("modern");
  });

  test("sem conexão, não deixa criar e diz o motivo", async ({ page, context }) => {
    await enterAsNewPerson(page);
    await page.goto("/decks");
    await button(page, Decks.createFirst).click();
    await context.setOffline(true);

    await expect(dialog(page).getByRole("button", { name: Decks.create })).toBeDisabled();
    await expect(dialog(page).getByText(Offline.requiresConnection)).toBeVisible();
  });

  test("cada linha traz formato, comandantes, total e etiqueta", async ({ page }) => {
    const { email } = await enterAsNewPerson(page);
    await giveDeck(email, {
      name: "Verde",
      cards: [
        { card: "omnath", commander: true },
        { card: "forest", quantity: 61 },
        { card: "solRing", board: "side" },
      ],
    });
    await giveDeck(email, {
      name: "Burn",
      format: "modern",
      cards: [{ card: "bolt", quantity: 5 }],
    });
    await page.goto("/decks");

    const decks = page.getByRole("list", { name: Decks.title }).getByRole("listitem");
    await expect(decks).toHaveCount(2);
    await expect(decks.nth(0)).toContainText("Burn");
    await expect(decks.nth(0)).toContainText(status.illegal);
    await expect(decks.nth(1)).toContainText("Omnath, Locus of Mana");
    await expect(decks.nth(1)).toContainText("62/100");
    await expect(decks.nth(1)).toContainText("1 no sideboard");
    await expect(decks.nth(1)).toContainText(status.incomplete);
    expect(await sideScroll(page)).toBe(0);

    await decks.nth(1).getByRole("link").click();
    await expect(heading(page)).toHaveText("Verde");
  });
});

test.describe("página do deck (REQ-DEC-12)", () => {
  const sample = {
    name: "Mistura",
    format: "modern",
    cards: [
      { card: "delver" },
      { card: "omnath" },
      { card: "outpost", quantity: 10 },
      { card: "bolt", quantity: 3 },
      { card: "bolt", quantity: 1, board: "side" },
    ],
  } satisfies Parameters<typeof giveDeck>[1];

  test("abre em lista por tipo; a grade vale ao reabrir, sem mudar a da coleção", async ({
    page,
  }) => {
    const { id } = await enterDeck(page, sample);
    await expect(section(page, "Criaturas 2").getByRole("listitem")).toHaveCount(2);
    await expect(section(page, "Terrenos 10")).toContainText("Abandoned Outpost");
    await expect(section(page, "Mágicas instantâneas 3")).toContainText("Raio");
    await expect(section(page, "Sideboard 1")).toContainText("Raio");
    await expect(page.getByRole("main").getByRole("img", { name: "Raio" })).toHaveCount(0);

    await button(page, Collection.modes.grid).click();
    await expect(
      section(page, "Mágicas instantâneas 3").getByRole("img", { name: "Raio" }),
    ).toBeVisible();
    await expect(section(page, "Criaturas 2").getByRole("listitem")).toHaveCount(2);
    await page.goto(`/decks/${id}`);
    await expect(section(page, "Sideboard 1").getByRole("img", { name: "Raio" })).toBeVisible();

    await page.evaluate(() => localStorage.setItem("colecao-visao", "list"));
    await page.goto("/colecao");
    await expect(page.getByRole("table")).toBeVisible();
  });

  test("principais e sideboard têm contagens separadas", async ({ page }) => {
    await enterDeck(page, sample);
    await expect(page.getByText("15/60")).toBeVisible();
    await expect(page.getByText("1 no sideboard")).toBeVisible();
  });

  test("em 360 px, nada rola para o lado, nem com nomes longos", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    const longName = "Supercalifragilisticexpialidocious".repeat(2).slice(0, 60);
    await enterDeck(page, { ...sample, name: longName });
    expect(await sideScroll(page)).toBe(0);
    await button(page, Collection.modes.grid).click();
    expect(await sideScroll(page)).toBe(0);
    await row(page, /Raio/).first().click();
    await expect(dialog(page)).toBeVisible();
    const inside = await dialog(page).evaluate((one) => one.scrollWidth - one.clientWidth);
    expect(inside).toBeLessThanOrEqual(0);
    await page.goto("/decks");
    await expect(page.getByRole("link", { name: new RegExp(longName) })).toBeVisible();
    expect(await sideScroll(page)).toBe(0);
  });

  test("renomear e trocar o formato aparecem na hora (REQ-DEC-11)", async ({ page }) => {
    const { email } = await enterDeck(page, {
      name: "Verde",
      cards: [{ card: "omnath", commander: true }],
    });
    await expect(commanders(page).getByRole("listitem")).toHaveCount(1);
    await button(page, deckPage.edit).click();
    await page.getByLabel(form.name).fill("Verde antigo");
    await page.getByLabel(form.format).selectOption({ label: "Legacy" });
    await expect(page.getByText(form.leaveCommander)).toBeVisible();
    await button(page, form.save).click();

    await expect(heading(page)).toHaveText("Verde antigo");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByText("Legacy", { exact: true })).toBeVisible();
    await expect(commanders(page)).toHaveCount(0);
    await expect(section(page, "Criaturas 1")).toContainText("Omnath");
    expect((await deckOf(email, "Verde antigo")).cards).toMatchObject([{ commander: false }]);
  });

  test("excluir pergunta antes e mantém as cartas na coleção (REQ-DEC-08)", async ({ page }) => {
    const { email } = await enterDeck(page, sample);
    const owned = (await itemsOf(email)).length;
    await button(page, deckPage.remove).click();
    await expect(dialog(page)).toContainText("As cartas dele continuam na sua coleção.");
    await dialog(page).getByRole("button", { name: Decks.cancel }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);

    await button(page, deckPage.remove).click();
    await dialog(page).getByRole("button", { name: deckPage.remove }).click();
    await expect(page).toHaveURL("/decks");
    await expect(page.getByText(Decks.empty)).toBeVisible();
    const items = await itemsOf(email);
    expect(items).toHaveLength(owned);
    expect(items.flatMap(({ allocations }) => allocations)).toEqual([]);
  });

  test("deck de outra conta e deck que não existe mostram a mesma página", async ({
    page,
    browser,
  }) => {
    const { id } = await enterDeck(page, sample);
    const context = await browser.newContext();
    const other = await context.newPage();
    await enterAsNewPerson(other);
    const seen = [];
    for (const path of [id, "00000000-0000-4000-8000-000000000000", "nada"]) {
      await other.goto(`/decks/${path}`);
      await expect(heading(other)).toHaveText(NotFound.title);
      // Um cabeçalho só, com a navegação de quem está na conta.
      await expect(other.getByRole("banner")).toHaveCount(1);
      seen.push([await other.title(), await heading(other).locator("..").innerText()]);
    }
    expect(seen[0]).toEqual(seen[1]);
    expect(seen[0]).toEqual(seen[2]);
    await context.close();
  });
});

test.describe("adicionar pela página do deck (REQ-DEC-04 e 13)", () => {
  test("CA-DEC-01: avisa quanto há, quanto está alocado e onde, com a carta já gravada", async ({
    page,
  }) => {
    const { email } = await enterAsNewPerson(page);
    await giveItems(email, [{ card: "bolt", quantity: 1 }]);
    await createDeck(page, "World Shaper", "Commander");
    await button(page, deckPage.add).click();
    await addFromDeck(page, "raio", /Raio/);
    await expect(page.getByText(/Raio: agora há 1 cópia entre as principais/)).toBeVisible();
    await expect(page.getByText(/Faltam cópias/)).toHaveCount(0);
    await button(page, picker.close).click();

    await createDeck(page, "Burn", "Modern");
    await button(page, deckPage.add).click();
    const result = dialog(page).getByRole("listitem").filter({ hasText: "Raio" });
    await expect(result).toContainText("Nenhuma livre de 1");
    await addFromDeck(page, "raio", /Raio/);
    const warning = page.getByText(/Faltam cópias livres/);
    await expect(warning).toHaveText(
      "Faltam cópias livres: você tem 1 cópia desta carta, e 2 estão em decks. Ela também está em World Shaper (1 cópia).",
    );
    expect((await deckOf(email, "Burn")).cards).toMatchObject([{ quantity: 1 }]);
  });

  test("continua aberta, com o foco na busca e a carta já no deck", async ({ page }) => {
    const { email } = await enterDeck(page, { name: "Deck", format: "modern", cards: [] });
    await giveItems(email, [
      { card: "bolt", quantity: 4 },
      { card: "solRing", finish: "foil" },
    ]);
    await button(page, deckPage.add).click();
    const search = page.getByLabel(picker.search);
    await expect(search).toBeFocused();
    await search.fill("relamp");
    await expect(page.getByText(picker.none)).toBeVisible();
    await search.fill("raio");
    const found = dialog(page).getByRole("listitem");
    await expect(found).toHaveCount(1);
    await expect(found).toContainText("2X2 #117");
    await expect(found).toContainText("Normal");
    await expect(found).toContainText("4 livres de 4");
    await page.getByLabel(Collection.fields.quantity).fill("3");
    await found.getByRole("button").click();

    await expect(search).toBeFocused();
    await expect(found).toContainText("1 livre de 4");
    await expect(page.getByLabel(Collection.fields.quantity)).toHaveValue("1");
    await expect(page.getByRole("dialog")).toHaveCount(1);
    // A página por trás já mostra a carta.
    await expect(page.locator("main section").filter({ hasText: "Raio" })).toContainText("3");

    await button(page, Decks.boards.side).click();
    await addFromDeck(page, "anel", /Anel Solar/);
    await expect(page.getByText(/Anel Solar: agora há 1 cópia no sideboard/)).toBeVisible();
    expect((await deckOf(email, "Deck")).cards).toMatchObject([
      { name: "Lightning Bolt", quantity: 3, board: "main" },
      { name: "Sol Ring", quantity: 1, board: "side" },
    ]);
  });

  test("só pelo teclado, dá para adicionar duas seguidas", async ({ page, isMobile }) => {
    test.skip(isMobile, "o teclado é do PC");
    const { email } = await enterDeck(page, { name: "Deck", format: "modern", cards: [] });
    await giveItems(email, [{ card: "bolt" }, { card: "solRing" }]);
    await button(page, deckPage.add).focus();
    await page.keyboard.press("Enter");
    for (const name of ["raio", "anel"]) {
      await expect(page.getByLabel(picker.search)).toBeFocused();
      await expect(page.getByLabel(picker.search)).toBeEnabled();
      await page.keyboard.type(name);
      await expect(dialog(page).getByRole("listitem")).toHaveCount(1);
      await expect(dialog(page).getByRole("listitem").getByRole("button")).toBeEnabled();
      await page.keyboard.press("Tab");
      await page.keyboard.press("Enter");
      await expect(page.getByText(new RegExp(`${name}.*agora há 1 cópia`, "i"))).toBeVisible();
    }
    await expect.poll(async () => (await deckOf(email, "Deck")).cards.length).toBe(2);
  });

  test("dois toques seguidos gravam uma vez", async ({ page }) => {
    const { email } = await enterDeck(page, { name: "Deck", format: "modern", cards: [] });
    await giveItems(email, [{ card: "bolt", quantity: 4 }]);
    await page.route("**/cartas", async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 300));
      await route.continue();
    });
    await button(page, deckPage.add).click();
    await dialog(page).getByRole("listitem").getByRole("button").dblclick();
    await expect(page.getByText(/agora há 1 cópia/)).toBeVisible();
    expect((await deckOf(email, "Deck")).cards).toMatchObject([{ quantity: 1 }]);
  });

  test("com a coleção vazia, convida a cadastrar", async ({ page }) => {
    await enterDeck(page, { name: "Deck", cards: [] });
    await button(page, deckPage.add).click();
    await expect(page.getByText(picker.emptyHint)).toBeVisible();
    await page.getByRole("link", { name: picker.register }).click();
    await expect(page).toHaveURL("/buscar");
  });

  test("se o deck foi excluído em outra aba, avisa em vez de falhar calado", async ({ page }) => {
    const { email, id } = await enterDeck(page, { name: "Deck", cards: [] });
    await giveItems(email, [{ card: "bolt" }]);
    await button(page, deckPage.add).click();
    await deleteDeck(id);
    await dialog(page).getByRole("listitem").getByRole("button").click();
    await expect(heading(page)).toHaveText(NotFound.title);
  });
});

test.describe("ajustar uma carta do deck (REQ-DEC-02, 10 e 11)", () => {
  const { card } = Decks;

  test("CA-DEC-02: dois comandantes aparecem no alto, e o terceiro explica o limite", async ({
    page,
  }) => {
    const { email } = await enterDeck(page, {
      name: "Três",
      cards: [{ card: "omnath" }, { card: "delver" }, { card: "bolt" }],
    });
    for (const [index, name] of [/Omnath/, /Delver/].entries()) {
      await row(page, name).click();
      await button(page, card.makeCommander).click();
      await expect(button(page, card.dropCommander)).toBeVisible();
      await button(page, card.close).click();
      await expect(commanders(page).getByRole("listitem")).toHaveCount(index + 1);
      await expect(commanders(page).getByRole("img", { name })).toBeVisible();
    }

    await row(page, /Raio/).click();
    await button(page, card.makeCommander).click();
    await expect(page.getByText(Collection.errors.COMMANDER_LIMIT)).toBeVisible();
    expect((await deckOf(email, "Três")).cards.map((one) => one.commander)).toEqual([
      true,
      false,
      true,
    ]);
  });

  test("em Modern, não há opção de comandante", async ({ page }) => {
    await enterDeck(page, { name: "Burn", format: "modern", cards: [{ card: "bolt" }] });
    await row(page, /Raio/).click();
    await expect(button(page, card.remove)).toBeVisible();
    await expect(button(page, card.makeCommander)).toHaveCount(0);
  });

  test("mover para o sideboard muda as duas contagens", async ({ page }) => {
    const { email } = await enterDeck(page, {
      name: "Burn",
      format: "modern",
      cards: [{ card: "bolt", quantity: 4 }],
    });
    await row(page, /Raio/).click();
    await button(page, "Mover 1 para o sideboard").click();
    await expect(page.getByText("Raio: 1 cópia no sideboard.")).toBeVisible();
    await expect(page.getByLabel(Collection.fields.quantity)).toHaveValue("3");
    await button(page, card.close).click();
    await expect(section(page, "Mágicas instantâneas 3")).toBeVisible();
    await expect(section(page, "Sideboard 1")).toBeVisible();

    await section(page, "Mágicas instantâneas 3").getByRole("button").click();
    await button(page, "Mover todas para o sideboard").click();
    // A janela acompanha a carta para a outra parte.
    await expect(button(page, "Mover todas para as principais")).toBeVisible();
    await expect(page.getByLabel(Collection.fields.quantity)).toHaveValue("4");
    expect((await deckOf(email, "Burn")).cards).toMatchObject([{ board: "side", quantity: 4 }]);
  });

  test("aumentar além do possuído avisa e grava", async ({ page }) => {
    const { email } = await enterDeck(page, {
      name: "Burn",
      format: "modern",
      cards: [{ card: "bolt", quantity: 2 }],
    });
    await row(page, /Raio/).click();
    await button(page, Collection.fields.more).click();
    await button(page, card.save).click();
    await expect(
      page.getByText("Faltam cópias livres: você tem 2 cópias desta carta, e 3 estão em decks."),
    ).toBeVisible();
    expect((await deckOf(email, "Burn")).cards).toMatchObject([{ quantity: 3 }]);

    await page.getByLabel(Collection.fields.quantity).fill("0");
    await button(page, card.save).click();
    await expect(page.getByText(Collection.fields.quantityError)).toBeVisible();
    expect((await deckOf(email, "Burn")).cards).toMatchObject([{ quantity: 3 }]);
  });

  test("retirar tira do deck, avisa, e a coleção não muda", async ({ page }) => {
    const { email } = await enterDeck(page, {
      name: "Burn",
      format: "modern",
      cards: [{ card: "bolt", quantity: 2 }, { card: "solRing" }],
    });
    await row(page, /Raio/).click();
    await button(page, card.remove).click();
    await expect(page.getByText("Raio saiu do deck e continua na sua coleção.")).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(row(page, /Raio/)).toHaveCount(0);
    // O foco não se perde com a carta que saiu.
    await page.keyboard.press("Tab");
    await expect(row(page, /Anel Solar/)).toBeFocused();
    expect((await itemsOf(email)).map(({ quantity }) => quantity)).toEqual([2, 1]);
  });

  test("carta retirada em outra aba gera aviso e atualiza a página", async ({ page }) => {
    const { id } = await enterDeck(page, {
      name: "Burn",
      format: "modern",
      cards: [{ card: "bolt" }],
    });
    await row(page, /Raio/).click();
    await emptyDeck(id);
    await button(page, card.save).click();
    await expect(page.getByText(Collection.errors.CARD_NOT_IN_DECK)).toBeVisible();
    await expect(page.getByText(deckPage.noCards)).toBeVisible();
  });
});

test.describe("adicionar pelo detalhe da carta (REQ-DEC-06 e 13)", () => {
  const { addToDeck } = Decks;
  const openCard = async (page: Page, name: RegExp) => {
    await page.getByRole("button", { name }).first().click();
    await seeCard(page);
  };
  const where = (page: Page) =>
    cardDetail(page).getByRole("list", { name: Collection.detail.where }).getByRole("listitem");

  test("CA-DEC-03: com dois decks criados pela tela, mostra as quantidades em cada um", async ({
    page,
  }) => {
    const { email } = await enterAsNewPerson(page);
    await giveItems(email, [{ card: "bolt", quantity: 3 }]);
    await createDeck(page, "Burn", "Modern");
    await createDeck(page, "World Shaper", "Commander");
    await goToArea(page, Header.collection);
    await openCard(page, /Raio/);
    const add = async (deck: string, quantity: string) => {
      await button(page, Collection.detail.addToDeck).click();
      await cardDetail(page)
        .getByLabel(addToDeck.deck, { exact: true })
        .selectOption({ label: deck });
      await cardDetail(page).getByLabel(Collection.fields.quantity).fill(quantity);
      await button(page, addToDeck.submit).click();
      await expect(cardDetail(page).getByText(`Adicionada a ${deck}.`)).toBeVisible();
    };

    await add("Burn", "2");
    await expect(where(page)).toHaveText(["Burn: 2 cópias"]);
    await expect(cardDetail(page).getByText(/Faltam cópias/)).toHaveCount(0);
    await add("World Shaper", "3");
    await expect(where(page)).toHaveText(["Burn: 2 cópias", "World Shaper: 3 cópias"]);
    await expect(cardDetail(page).getByText(/Faltam cópias/)).toHaveText(
      "Faltam cópias livres: você tem 3 cópias desta carta, e 5 estão em decks. Ela também está em Burn (2 cópias).",
    );
  });

  test("sem decks, oferece criar o primeiro e continua na carta", async ({ page }) => {
    const { email } = await enterAsNewPerson(page);
    await giveItems(email, [{ card: "bolt" }]);
    await page.reload();
    await openCard(page, /Raio/);
    await button(page, Collection.detail.addToDeck).click();
    await expect(cardDetail(page).getByText(Decks.empty)).toBeVisible();
    await page.getByLabel(form.name).fill("Primeiro");
    await page.getByLabel(form.format).selectOption({ label: "Pauper" });
    await button(page, Decks.createFirst).click();
    await button(page, Decks.boards.side).click();
    await button(page, addToDeck.submit).click();

    await expect(where(page)).toHaveText(["Primeiro: 1 cópia"]);
    expect((await deckOf(email, "Primeiro")).cards).toMatchObject([{ board: "side" }]);
  });
});

test.describe("situação do deck no formato (REQ-DEC-14 e 15)", () => {
  /** Um Commander verde com 100 cartas, sem nada a apontar. */
  const legal = {
    name: "Verde",
    cards: [
      { card: "omnath", commander: true },
      { card: "forest", quantity: 98, owned: 200 },
      { card: "solRing", owned: 4 },
    ],
  } satisfies Parameters<typeof giveDeck>[1];

  test("adicionar uma repetida grava e muda a etiqueta na hora; retirá-la a desfaz", async ({
    page,
  }) => {
    const { email } = await enterDeck(page, legal);
    await expect(page.getByText("100/100")).toBeVisible();
    await expect(tag(page)).toHaveCount(0);
    await expect(
      page.getByText(`Conferido com os dados do Scryfall de ${CARDS_DATE.text}.`),
    ).toBeVisible();

    await row(page, /Anel Solar/).click();
    await button(page, Collection.fields.more).click();
    await button(page, Decks.card.save).click();
    await expect(page.getByText("Anel Solar: 2 cópias entre as principais.")).toBeVisible();
    await button(page, Decks.card.close).click();
    await expect(tag(page)).toHaveText(status.illegal);
    await expect(reasons(page).getByRole("listitem")).toHaveText([
      "101 cartas; o Commander pede 100.",
      "Repetida: Anel Solar (2).",
    ]);
    expect((await deckOf(email, "Verde")).cards).toContainEqual(
      expect.objectContaining({ name: "Sol Ring", quantity: 2 }),
    );

    await page.goto("/decks");
    await expect(tag(page)).toHaveText(status.illegal);
    await page.goBack();
    await row(page, /Anel Solar/).click();
    await button(page, Collection.fields.less).click();
    await button(page, Decks.card.save).click();
    await expect(page.getByText("Anel Solar: 1 cópia entre as principais.")).toBeVisible();
    await button(page, Decks.card.close).click();
    await expect(tag(page)).toHaveCount(0);
    await expect(reasons(page)).toHaveCount(0);
  });

  test("com 62 cartas, está incompleto e faltam 38", async ({ page }) => {
    await enterDeck(page, {
      name: "Em montagem",
      cards: [
        { card: "omnath", commander: true },
        { card: "forest", quantity: 61 },
      ],
    });
    await expect(tag(page)).toHaveText(status.incomplete);
    await expect(reasons(page).getByRole("listitem")).toHaveText(["Faltam 38 cartas para as 100."]);
  });

  test("banida, fora das cores e sem comandante têm motivos próprios", async ({ page }) => {
    await enterDeck(page, {
      name: "Vermelho",
      cards: [
        { card: "omnath", commander: true },
        { card: "bolt" },
        { card: "delver" },
        { card: "forest", quantity: 97 },
      ],
    });
    await expect(reasons(page).getByRole("listitem")).toHaveText([
      "Fora das cores do comandante: Delver of Secrets // Insectile Aberration e Raio.",
    ]);

    const { email } = await enterDeck(page, {
      name: "Antigo",
      format: "legacy",
      cards: [{ card: "solRing" }, { card: "forest", quantity: 59 }],
    });
    await expect(reasons(page).getByRole("listitem")).toHaveText(["Banida em Legacy: Anel Solar."]);
    const id = await giveDeck(email, { name: "Vazio", cards: [] });
    await page.goto(`/decks/${id}`);
    await expect(reasons(page).getByRole("listitem")).toHaveText([
      "Faltam 100 cartas para as 100.",
      problems.noCommander,
    ]);
  });

  test("a carta com problema é marcada na lista e na grade, com o motivo ainda no alto", async ({
    page,
  }) => {
    await enterDeck(page, {
      name: "Antigo",
      format: "legacy",
      cards: [{ card: "solRing" }, { card: "forest", quantity: 60, owned: 200 }],
    });
    const mark = page.locator("[data-card-problems]");
    for (const mode of [Collection.modes.list, Collection.modes.grid]) {
      await button(page, mode).click();
      await expect(mark).toHaveCount(1);
      await expect(row(page, /Anel Solar.*Banida/)).toBeVisible();
      await expect(reasons(page)).toHaveText("Banida em Legacy: Anel Solar.");
      expect(await sideScroll(page)).toBe(0);
    }

    await row(page, /Anel Solar/).click();
    await button(page, Decks.card.remove).click();
    await expect(tag(page)).toHaveCount(0);
    await expect(mark).toHaveCount(0);
  });

  test("a falta de cópias e o formato aparecem juntos, cada um no seu lugar", async ({ page }) => {
    await enterDeck(page, {
      name: "Burn",
      format: "modern",
      cards: [
        { card: "bolt", quantity: 4 },
        { card: "forest", quantity: 56 },
      ],
    });
    await button(page, deckPage.add).click();
    await addFromDeck(page, "raio", /Raio/);
    await expect(dialog(page).getByText(/Faltam cópias livres/)).toBeVisible();
    await expect(dialog(page).getByText(/Acima do limite/)).toHaveCount(0);
    await button(page, picker.close).click();
    await expect(tag(page)).toHaveText(status.illegal);
    await expect(reasons(page).getByRole("listitem")).toHaveText([
      "Acima do limite de cópias: Raio (5).",
    ]);
    await expect(page.getByText(/Faltam cópias livres/)).toHaveCount(0);
  });

  test("“Premodern” não tem etiqueta e diz que não é conferido", async ({ page }) => {
    await enterDeck(page, {
      name: "Anos 90",
      format: "Premodern",
      cards: [{ card: "solRing", quantity: 9 }],
    });
    await expect(page.getByText("O app não confere as regras de Premodern.")).toBeVisible();
    await expect(page.getByText("9 cartas", { exact: true }).first()).toBeVisible();
    await expect(tag(page)).toHaveCount(0);
    await page.goto("/decks");
    await expect(page.getByRole("link", { name: /Anos 90/ })).toBeVisible();
    await expect(tag(page)).toHaveCount(0);
  });

  test("sem os dados novos na base, diz o que ainda não foi conferido", async ({ page }) => {
    await enterDeck(page, {
      name: "Verde",
      cards: [
        { card: "omnath", commander: true },
        { card: "enigma" },
        { card: "forest", quantity: 98 },
      ],
    });
    await expect(page.getByText(status.missingCommander)).toBeVisible();
    await expect(tag(page)).toHaveCount(0);
  });

  test("em Commander, o sideboard é uma lista de reserva", async ({ page }) => {
    await enterDeck(page, {
      ...legal,
      cards: [...legal.cards, { card: "bolt", quantity: 20, board: "side" }],
    });
    await expect(tag(page)).toHaveCount(0);
    await expect(section(page, "Sideboard 20")).toContainText(
      "Este formato não usa sideboard: as cartas daqui não entram na conta das 100.",
    );
  });

  test("a etiqueta tem texto e contraste nos dois temas", async ({ page }) => {
    const luminance = (color: string) => {
      const [red, green, blue] = color
        .match(/[\d.]+/g)!
        .map(Number)
        .map((value) => value / 255)
        .map((value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
      return 0.2126 * red! + 0.7152 * green! + 0.0722 * blue!;
    };
    const { email } = await enterAsNewPerson(page);
    await giveDeck(email, { name: "Incompleto", cards: [] });
    await giveDeck(email, { name: "Irregular", cards: [{ card: "bolt", quantity: 2 }] });
    for (const { scheme } of APPEARANCES) {
      await page.emulateMedia({ colorScheme: scheme });
      await page.goto("/decks");
      for (const text of [status.incomplete, status.illegal]) {
        const [ink, paper] = await tag(page)
          .filter({ hasText: text })
          .evaluate((element) => {
            const { color, backgroundColor } = getComputedStyle(element);
            return [color, backgroundColor];
          });
        const [light, dark] = [luminance(ink!), luminance(paper!)].sort((a, b) => b - a);
        expect((light! + 0.05) / (dark! + 0.05), `${text}, ${scheme}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});

test.describe("cartas fora da coleção (REQ-DEC-16)", () => {
  const { both, outside } = Decks;
  const mark = (page: Page) => page.locator("[data-card-outside]");
  async function searchAll(page: Page) {
    await button(page, deckPage.add).click();
    await button(page, picker.all).click();
  }
  const pick = async (page: Page, search: string, name: RegExp) => {
    await page.getByLabel(picker.searchAll).fill(search);
    await dialog(page).getByRole("listitem").getByRole("button", { name }).click();
  };

  test("com a coleção vazia, adiciona terrenos básicos e outra carta, e só ela é marcada", async ({
    page,
  }) => {
    const { email } = await enterDeck(page, { name: "Verde", cards: [] });
    await searchAll(page);
    await page.getByLabel(Collection.fields.quantity).fill("30");
    await pick(page, "forest", /Forest/);
    await expect(page.getByText(/Forest: agora há 30 cópias/)).toBeVisible();
    await expect(page.getByLabel(picker.searchAll)).toBeFocused();
    await pick(page, "anel", /Anel Solar/);
    await expect(page.getByText(/Anel Solar: agora há 1 cópia/)).toBeVisible();
    await button(page, picker.close).click();

    await expect(page.getByText("1 carta fora da sua coleção")).toBeVisible();
    await expect(page.getByText("31/100")).toBeVisible();
    for (const mode of [Collection.modes.list, Collection.modes.grid]) {
      await button(page, mode).click();
      await expect(mark(page)).toHaveCount(1);
      await expect(row(page, /Sol Ring.*Fora da coleção/)).toBeVisible();
      expect(await sideScroll(page)).toBe(0);
    }
    expect(await itemsOf(email)).toEqual([]);
    expect((await deckOf(email, "Verde")).outside).toHaveLength(2);

    await row(page, /Sol Ring/).click();
    await expect(dialog(page).getByText(outside.mark)).toBeVisible();
    await expect(dialog(page).getByText(Collection.columns.condition)).toHaveCount(0);
    await button(page, Decks.card.remove).click();
    await expect(page.getByText("Sol Ring saiu do deck.")).toBeVisible();
    await expect(mark(page)).toHaveCount(0);
  });

  test("filtra sem nome, e os filtros continuam a cada carta e ao trocar de origem (REQ-DEC-13)", async ({
    page,
  }) => {
    const { email } = await enterDeck(page, { name: "Verde", cards: [] });
    await giveItems(email, [{ card: "mossBear" }, { card: "dragon" }, { card: "forest" }]);
    await searchAll(page);
    await button(page, "Filtros").click();
    const type = dialog(page).getByRole("combobox", { name: CardFilters.type, exact: true });
    await type.selectOption("creature");
    await dialog(page).getByLabel(CardFilters.maxCost).fill("2");
    const found = dialog(page).getByRole("list", { name: picker.resultsAll });
    await found.getByRole("button", { name: /Moss Bear.*Você tem 1/ }).click();
    await expect(page.getByText(/Moss Bear: agora há 1 cópia/)).toBeVisible();
    await expect(page.getByLabel(picker.searchAll)).toBeFocused();
    await found.getByRole("button", { name: /Delver/ }).click();
    await expect(page.getByText(/Delver.*: agora há 1 cópia/)).toBeVisible();

    await button(page, picker.collection).click();
    await expect(type).toHaveValue("creature");
    await expect(
      dialog(page).getByRole("list", { name: picker.results }).getByRole("listitem"),
    ).toHaveCount(1);
    const deck = await deckOf(email, "Verde");
    expect(deck.cards).toMatchObject([{ name: "Moss Bear", quantity: 1 }]);
    expect(deck.outside).toMatchObject([
      { name: "Delver of Secrets // Insectile Aberration", quantity: 1 },
    ]);
  });

  test("banida e fora da coleção mostra as duas marcas", async ({ page }) => {
    await enterDeck(page, {
      name: "Antigo",
      format: "legacy",
      cards: [{ card: "solRing", owned: 0 }],
    });
    await expect(row(page, /Banida.*Fora da coleção/)).toBeVisible();
  });

  test("adicionar também à coleção: os campos vêm em inglês, e a carta entra nos dois", async ({
    page,
  }) => {
    const { email } = await enterDeck(page, { name: "Burn", format: "modern", cards: [] });
    await searchAll(page);
    await page.getByLabel(Collection.fields.quantity).fill("2");
    await page.getByLabel(picker.alsoCollect).check();
    await pick(page, "raio", /Raio/);

    const language = page.getByLabel(Collection.fields.language);
    await expect(language).toHaveValue("en");
    await expect(page.getByLabel(Collection.fields.quantity)).toHaveValue("2");
    await page.getByLabel(Collection.fields.condition).selectOption("SP");

    // Em falha, nada é gravado, e o que foi preenchido continua.
    await page.route("**/cartas", (route) => route.abort());
    await button(page, both.submit).click();
    await expect(dialog(page).getByText(Collection.errors.SAVE_FAILED)).toBeVisible();
    await expect(page.getByLabel(Collection.fields.condition)).toHaveValue("SP");
    expect(await itemsOf(email)).toEqual([]);
    await page.unroute("**/cartas");

    await button(page, both.submit).click();
    await expect(page.getByText("Raio entrou na sua coleção e no deck.")).toBeVisible();
    await expect(page.getByLabel(picker.searchAll)).toBeFocused();
    await expect(page.getByLabel(picker.alsoCollect)).toBeChecked();
    expect(await itemsOf(email)).toMatchObject([
      { quantity: 2, condition: "SP", language: "en", allocations: [{ quantity: 2 }] },
    ]);
    await button(page, picker.close).click();
    await expect(mark(page)).toHaveCount(0);
    await expect(row(page, /Lightning Bolt/)).toBeVisible();
  });

  test("cadastrar a carta tira a marca, e removê-la da coleção a traz de volta", async ({
    page,
  }) => {
    const { email, id } = await enterDeck(page, {
      name: "Verde",
      cards: [{ card: "solRing", owned: 0 }],
    });
    await expect(mark(page)).toHaveCount(1);
    await page.goto("/buscar");
    await page.getByLabel(Search.name).fill("anel");
    await page.getByRole("button", { name: /Anel Solar/ }).click();
    await button(page, Search.card.add).click();
    await button(page, Collection.addCard.submit).click();
    await expect(page.getByText(/Anel Solar/).first()).toBeVisible();
    await expect
      .poll(async () => (await deckOf(email, "Verde")).cards)
      .toMatchObject([{ name: "Sol Ring", quantity: 1 }]);
    await page.goto(`/decks/${id}`);
    await expect(row(page, /Anel Solar/)).toBeVisible();
    await expect(mark(page)).toHaveCount(0);

    await page.goto("/colecao");
    await page
      .getByRole("button", { name: /Anel Solar/ })
      .first()
      .click();
    await seeCard(page);
    await cardDetail(page).getByRole("button", { name: Collection.detail.remove }).click();
    await expect(
      cardDetail(page).getByText(
        "Ela continua nestes decks, como carta de fora da coleção: Verde.",
      ),
    ).toBeVisible();
    await cardDetail(page).getByRole("button", { name: Collection.detail.confirmRemove }).click();
    await expect.poll(async () => itemsOf(email)).toEqual([]);
    await page.goto(`/decks/${id}`);
    await expect(mark(page)).toHaveCount(1);
  });
});

test.describe("avisos da coleção com decks criados pela tela", () => {
  test("CA-COL-01 e CA-COL-02: o deck é o local da carta, e reduzir avisa", async ({ page }) => {
    const { email } = await enterAsNewPerson(page);
    await giveItems(email, [{ card: "bolt", quantity: 2 }]);
    await createDeck(page, "World Shaper", "Commander");
    await button(page, deckPage.add).click();
    await page.getByLabel(Collection.fields.quantity).fill("2");
    await addFromDeck(page, "raio", /Raio/);
    await expect(page.getByText(/agora há 2 cópias/)).toBeVisible();
    await button(page, picker.close).click();

    await goToArea(page, Header.collection);
    await page.getByRole("button", { name: /Raio/ }).first().click();
    await seeCard(page);
    // CA-COL-02: sem pasta nem caixa, o local é o deck, e não "Sem local".
    await expect(
      cardDetail(page).getByRole("list", { name: Collection.detail.where }).getByRole("listitem"),
    ).toHaveText(["World Shaper: 2 cópias"]);

    await cardDetail(page).getByRole("button", { name: Collection.detail.edit }).click();
    await cardDetail(page).getByLabel(Collection.fields.quantity).fill("1");
    await cardDetail(page).getByRole("button", { name: Collection.detail.save }).click();
    await expect(
      cardDetail(page).getByText(/mais cópias em decks do que na coleção.*World Shaper: 2 cópias/),
    ).toBeVisible();
    expect(await itemsOf(email)).toMatchObject([{ quantity: 1 }]);
    expect((await deckOf(email, "World Shaper")).cards).toMatchObject([{ quantity: 2 }]);
  });
});

test("as telas de decks têm controles com nome e fáceis de tocar (REQ-IFC-04)", async ({
  page,
}) => {
  const expectTouchable = async (screen: string) => {
    const modal = page.locator("dialog:modal");
    const scope = (await modal.count()) > 0 ? modal.last() : page.locator("main");
    for (const control of await scope.locator("a, button, input, select").all()) {
      if (!(await control.isVisible())) continue;
      await expect(control, screen).toHaveAccessibleName(/\S/);
      const { width, height } = (await control.boundingBox())!;
      expect(
        Math.min(width, height),
        `${screen}: ${await control.innerText()}`,
      ).toBeGreaterThanOrEqual(43.5);
    }
  };
  const { id } = await enterDeck(page, {
    name: "Deck",
    cards: [
      { card: "omnath", commander: true },
      { card: "bolt", quantity: 2 },
    ],
  });
  await expectTouchable("deck em lista");
  await button(page, Collection.modes.grid).click();
  await expectTouchable("deck em grade");
  await row(page, /Raio/).click();
  await expect(button(page, Decks.card.remove)).toBeVisible();
  await expectTouchable("carta do deck");
  await button(page, Decks.card.close).click();
  await button(page, deckPage.add).click();
  await expect(dialog(page).getByRole("listitem").first()).toBeVisible();
  await expectTouchable("adicionar cartas");
  await button(page, picker.close).click();
  await button(page, deckPage.edit).click();
  await expectTouchable("editar deck");
  await dialog(page).getByRole("button", { name: Decks.cancel }).click();
  await button(page, deckPage.remove).click();
  await expectTouchable("excluir deck");
  await page.goto("/decks");
  await expectTouchable("lista de decks");
  expect(id).toBeTruthy();
});
