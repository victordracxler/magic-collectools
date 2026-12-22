import { readFileSync } from "node:fs";

import type { Page } from "@playwright/test";

import messages from "../../src/messages/pt-BR.json" with { type: "json" };
import { giveItems, IMAGE_HOST } from "../support/cards";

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
