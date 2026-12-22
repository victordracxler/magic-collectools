import { readFileSync } from "node:fs";

import type { Page } from "@playwright/test";

import messages from "../../src/messages/pt-BR.json" with { type: "json" };
import { giveItems, IMAGE_HOST, itemsOf } from "../support/cards";

import { enterAsNewPerson, heading } from "./account-steps";
import { expect, test } from "./fixtures";

const { Collection } = messages;
const { filters, columns } = Collection;

// Sem service worker, `page.route` alcança as imagens; o offline tem testes próprios.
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

/** Entra com uma conta nova que já tem estes itens. */
async function enterWithItems(page: Page, items: Parameters<typeof giveItems>[1]) {
  const person = await enterAsNewPerson(page);
  await giveItems(person.email, items);
  await page.reload();
  return person;
}

const rows = (page: Page) => page.getByRole("table").getByRole("row").filter({ hasText: "#" });
const gridItems = (page: Page) =>
  page.getByRole("list", { name: Collection.title }).getByRole("listitem");

/** No celular os filtros ficam recolhidos. */
async function openFilters(page: Page) {
  const toggle = page.getByRole("button", { name: filters.toggle });
  if (await toggle.isVisible()) await toggle.click();
}

const sample = [
  { card: "bolt", quantity: 4, location: "Pasta azul" },
  { card: "solRing", finish: "etched", language: "en" },
  { card: "outpost", language: "en", condition: "HP" },
] as const satisfies Parameters<typeof giveItems>[1];

test.describe("ver a coleção", () => {
  test("abre em tabela no PC e em lista no celular, sem rolar para o lado", async ({
    page,
    isMobile,
  }) => {
    await enterWithItems(page, [...sample]);

    await expect(rows(page)).toHaveCount(3);
    await expect(rows(page).nth(1)).toContainText("Raio");
    await expect(rows(page).nth(1)).toContainText("Lightning Bolt");
    await expect(rows(page).nth(1)).toContainText("Pasta azul");
    await expect(page.getByRole("columnheader", { name: columns.condition })).toBeVisible({
      visible: !isMobile,
    });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBe(0);
  });

  test("a grade mantém o filtro, e recarregar mantém os dois", async ({ page }) => {
    await enterWithItems(page, [...sample]);

    await page.getByLabel(filters.name).fill("RELAMP");
    await expect(page.getByText(filters.none)).toBeVisible();
    await page.getByLabel(filters.name).fill("lightning");
    await expect(rows(page)).toHaveCount(1);

    await page.getByRole("button", { name: Collection.modes.grid }).click();
    await expect(gridItems(page)).toHaveCount(1);
    await expect(gridItems(page).getByRole("img", { name: "Raio" })).toBeVisible();
    await expect(page).toHaveURL("/colecao?nome=lightning");

    await page.reload();
    await expect(gridItems(page)).toHaveCount(1);
    await expect(page.getByLabel(filters.name)).toHaveValue("lightning");
  });

  test("sair logo depois de filtrar não perde o clique, e voltar mantém o filtro", async ({
    page,
  }) => {
    await enterWithItems(page, [...sample]);
    await page.getByLabel(filters.name).fill("sol");
    await expect(rows(page)).toHaveCount(1);
    await page.getByLabel(filters.name).fill("lightning");
    // Dispara o clique já, sem a espera do Playwright, antes de o endereço se atualizar.
    await page.getByRole("link", { name: Collection.add }).evaluate((link: HTMLElement) => {
      link.click();
    });
    await page.waitForTimeout(500);
    await expect(heading(page)).toHaveText(Collection.addCard.title);

    await page.goBack();
    await expect(page.getByLabel(filters.name)).toHaveValue("lightning");
    await expect(rows(page)).toHaveCount(1);
  });

  test("combina filtros, ordena e limpa", async ({ page }) => {
    await enterWithItems(page, [...sample, { card: "delver", language: "en", location: "Caixa" }]);
    await openFilters(page);

    await page.getByLabel(filters.language).selectOption({ label: Collection.languages.en });
    await expect(rows(page)).toHaveCount(3);
    await page.getByLabel(filters.location).selectOption({ label: Collection.noLocation });
    await expect(rows(page)).toHaveCount(2);
    await page.getByLabel(filters.finish).selectOption({ label: Collection.finishes.etched });
    await expect(rows(page)).toHaveCount(1);
    await expect(rows(page)).toContainText("Sol Ring");

    await page.getByRole("button", { name: filters.clear }).click();
    await expect(rows(page)).toHaveCount(4);
    await page.getByLabel(filters.sort).selectOption({ label: Collection.sorts.quantidade });
    await page.getByLabel(filters.direction).selectOption({ label: filters.desc });
    await expect(rows(page).first()).toContainText("Raio");
    await expect(page).toHaveURL("/colecao?ordem=quantidade&direcao=desc");
  });

  test("carta sem imagem mostra nome e edição na grade", async ({ page }) => {
    await enterWithItems(page, [{ card: "outpost", language: "en" }]);
    await page.getByRole("button", { name: Collection.modes.grid }).click();

    await expect(gridItems(page)).toContainText("Abandoned Outpost");
    await expect(gridItems(page)).toContainText("Odyssey");
    await expect(gridItems(page).getByRole("img")).toHaveCount(0);
  });

  test("coleção vazia convida a adicionar", async ({ page }) => {
    await enterAsNewPerson(page);

    await expect(heading(page)).toHaveText(Collection.title);
    await expect(page.getByText(Collection.empty)).toBeVisible();
    await expect(page.getByRole("link", { name: Collection.add })).toHaveAttribute(
      "href",
      "/colecao/adicionar",
    );
  });
});

test.describe("adicionar cartas", () => {
  const { addCard, fields } = Collection;

  async function choose(page: Page, search: string, name: string, edition?: string) {
    await page.getByLabel(addCard.search).fill(search);
    await page.getByRole("button", { name }).click();
    if (edition) await page.getByRole("button", { name: edition }).click();
  }
  const submit = (page: Page) => page.getByRole("button", { name: addCard.submit, exact: true });

  test("busca em português, escolhe a edição, cria um local e mantém os dados para a próxima", async ({
    page,
  }) => {
    const person = await enterAsNewPerson(page);
    await page.getByRole("link", { name: Collection.add }).click();
    await expect(heading(page)).toHaveText(addCard.title);

    await choose(page, "rai", "Raio", "Double Masters 2022");
    await expect(page.getByLabel(fields.finish).getByRole("option")).toHaveText([
      Collection.finishes.nonfoil,
      Collection.finishes.foil,
    ]);
    await expect(page.getByLabel(fields.condition)).toHaveValue("NM");
    await expect(page.getByLabel(fields.language)).toHaveValue("pt");

    await page.getByLabel(fields.quantity).fill("3");
    await page.getByLabel(fields.finish).selectOption("foil");
    await page.getByLabel(fields.condition).selectOption("SP");
    await page.getByLabel(fields.location).selectOption({ label: fields.newLocation });
    await page.getByLabel(fields.newLocationName).fill("Pasta azul");
    await page.getByRole("button", { name: fields.createLocation }).click();
    await expect(page.getByLabel(fields.location).locator("option:checked")).toHaveText(
      "Pasta azul",
    );
    await submit(page).click();
    await expect(page.getByRole("status").filter({ hasText: "Raio" })).toBeVisible();

    // Uma só edição: vai direto aos dados da cópia.
    await choose(page, "SOL r", "Anel Solar");
    await expect(page.getByLabel(fields.quantity)).toHaveValue("1");
    await expect(page.getByLabel(fields.finish)).toHaveValue("nonfoil");
    await expect(page.getByLabel(fields.condition)).toHaveValue("SP");
    await expect(page.getByLabel(fields.language)).toHaveValue("pt");
    await expect(page.getByLabel(fields.location).locator("option:checked")).toHaveText(
      "Pasta azul",
    );
    await submit(page).click();
    await expect(page.getByRole("status").filter({ hasText: "Anel Solar" })).toBeVisible();

    await page.getByRole("link", { name: addCard.back }).click();
    await expect(rows(page)).toHaveCount(2);
    await expect(rows(page).last()).toContainText("Raio");
    await expect(rows(page).last()).toContainText("Pasta azul");
    expect(await itemsOf(person.email)).toMatchObject([
      { quantity: 3, finish: "foil", condition: "SP", language: "pt" },
      { quantity: 1, finish: "nonfoil", condition: "SP", language: "pt" },
    ]);
  });

  test("dois toques seguidos em Adicionar gravam uma vez", async ({ page }) => {
    const person = await enterAsNewPerson(page);
    await page.goto("/colecao/adicionar");
    await page.route("**/api/colecao/itens", async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 300));
      await route.continue();
    });
    await choose(page, "anel", "Anel Solar");

    await submit(page).dblclick();

    await expect(page.getByRole("status").filter({ hasText: "Anel Solar" })).toBeVisible();
    expect(await itemsOf(person.email)).toMatchObject([{ quantity: 1 }]);
  });

  test("recusa quantidade inválida e não busca com menos de 3 letras", async ({ page }) => {
    await enterAsNewPerson(page);
    await page.goto("/colecao/adicionar");
    let searches = 0;
    page.on("request", (request) => {
      if (request.url().includes("/api/cartas?")) searches++;
    });

    await page.getByLabel(addCard.search).fill("ra");
    await expect(page.getByText(addCard.hint)).toBeVisible();
    await page.waitForTimeout(600);
    expect(searches).toBe(0);

    await choose(page, "anel", "Anel Solar");
    for (const quantity of ["0", "", "10000"]) {
      await page.getByLabel(fields.quantity).fill(quantity);
      await submit(page).click();
      await expect(page.getByText(fields.quantityError)).toBeVisible();
    }
  });

  test("avisa que a base de cartas está sendo preparada", async ({ page }) => {
    await enterAsNewPerson(page);
    await page.route("**/api/cartas?*", (route) =>
      route.fulfill({ status: 503, json: { code: "CARDS_NOT_READY" } }),
    );
    await page.goto("/colecao/adicionar");
    await page.getByLabel(addCard.search).fill("raio");

    await expect(page.getByText(Collection.errors.CARDS_NOT_READY)).toBeVisible();
  });

  test("sem conexão, não deixa adicionar e diz o motivo", async ({ page, context }) => {
    await enterAsNewPerson(page);
    await page.goto("/colecao/adicionar");
    await choose(page, "anel", "Anel Solar");
    await expect(submit(page)).toBeEnabled();

    await context.setOffline(true);

    await expect(submit(page)).toBeDisabled();
    await expect(
      page.getByRole("main").getByText(messages.Offline.requiresConnection),
    ).toBeVisible();
  });
});
