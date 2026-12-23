import { readFileSync } from "node:fs";

import type { Locator, Page } from "@playwright/test";

import messages from "../../src/messages/pt-BR.json" with { type: "json" };
import {
  allocate,
  CARDS,
  deleteItem,
  deleteLocation,
  giveItems,
  IMAGE_HOST,
  itemsOf,
} from "../support/cards";

import { enterAsNewPerson, goToArea, heading, sideScroll } from "./account-steps";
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

/** Entra com uma conta nova que já tem estes itens, na tabela, que a maioria dos testes usa. */
async function enterWithItems(
  page: Page,
  items: Parameters<typeof giveItems>[1],
  { list = true } = {},
) {
  const person = await enterAsNewPerson(page);
  await giveItems(person.email, items);
  if (list) await page.evaluate(() => localStorage.setItem("colecao-visao", "list"));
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

/** Atrasa as respostas de uma rota, como em uma rede lenta. */
const slow = (page: Page, url: string | RegExp) =>
  page.route(url, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 700));
    await route.continue();
  });

const sample = [
  { card: "bolt", quantity: 4, location: "Pasta azul" },
  { card: "solRing", finish: "etched", language: "en" },
  { card: "outpost", language: "en", condition: "HP" },
] as const satisfies Parameters<typeof giveItems>[1];

test.describe("ver a coleção", () => {
  test("abre em grade e lembra a lista escolhida no aparelho (REQ-COL-09)", async ({ page }) => {
    await enterWithItems(page, [...sample], { list: false });
    await expect(gridItems(page)).toHaveCount(3);

    await page.getByRole("button", { name: Collection.modes.list }).click();
    await expect(rows(page)).toHaveCount(3);
    await page.reload();
    await expect(rows(page)).toHaveCount(3);
    await expect(gridItems(page)).toHaveCount(0);
  });

  test("a carta aparece inteira dentro do bolso, na proporção oficial", async ({ page }) => {
    await enterWithItems(page, [{ card: "bolt" }], { list: false });
    /** `alone`: sem nada escrito no bolso, ele acompanha a carta dos quatro lados. */
    const expectWhole = async (scope: Locator, { alone = true } = {}) => {
      const image = scope.getByRole("img", { name: "Raio" });
      const pocket = scope
        .locator("[data-card-pocket]")
        .filter({ has: page.getByRole("img", { name: "Raio" }) });
      await expect(image).toBeVisible();
      const [inner, outer] = [(await image.boundingBox())!, (await pocket.boundingBox())!];
      expect(inner.width / inner.height).toBeCloseTo(488 / 680, 2);
      expect(inner.x - outer.x).toBeGreaterThanOrEqual(7);
      expect(inner.y - outer.y).toBeGreaterThanOrEqual(7);
      expect(outer.x + outer.width - inner.x - inner.width).toBeGreaterThanOrEqual(7);
      const below = outer.y + outer.height - inner.y - inner.height;
      expect(below).toBeGreaterThanOrEqual(7);
      if (alone) expect(below).toBeLessThanOrEqual(10);
    };

    await expectWhole(gridItems(page), { alone: false });
    await gridItems(page).getByRole("button").click();
    await expectWhole(page.getByRole("dialog"));

    await page.goto("/colecao/adicionar");
    await page.getByLabel(Collection.addCard.search).fill("raio");
    await page.getByRole("button", { name: "Raio" }).click();
    await page.getByRole("button", { name: "Double Masters 2022" }).click();
    await expectWhole(page.locator("form"));
  });

  test("tabela no PC e lista no celular, sem rolar para o lado", async ({ page, isMobile }) => {
    await enterWithItems(page, [...sample]);

    await expect(rows(page)).toHaveCount(3);
    await expect(rows(page).nth(1)).toContainText("Raio");
    await expect(rows(page).nth(1)).toContainText("Lightning Bolt");
    await expect(rows(page).nth(1)).toContainText("Pasta azul");
    await expect(page.getByRole("columnheader", { name: columns.condition })).toBeVisible({
      visible: !isMobile,
    });
    expect(await sideScroll(page)).toBe(0);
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

  test("filtro sem resultado oferece limpar os filtros (REQ-IFC-03)", async ({ page }) => {
    await enterWithItems(page, [...sample], { list: false });
    await page.getByLabel(filters.name).fill("nada com este nome");
    await expect(page.getByText(filters.none)).toBeVisible();
    // No celular, os filtros continuam recolhidos: a saída tem de estar à vista.
    await page.getByRole("button", { name: filters.clear }).click();
    await expect(gridItems(page)).toHaveCount(3);
    await expect(page.getByLabel(filters.name)).toHaveValue("");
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

  test("o menu volta à coleção sem filtros", async ({ page }) => {
    await enterWithItems(page, [...sample]);
    await page.getByLabel(filters.name).fill("lightning");
    await expect(page).toHaveURL("/colecao?nome=lightning");
    await goToArea(page, messages.Header.collection);

    await expect(page).toHaveURL("/colecao");
    await expect(rows(page)).toHaveCount(3);
    await expect(page.getByLabel(filters.name)).toHaveValue("");
  });

  test("na grade, o nome em inglês aparece abaixo da carta", async ({ page }) => {
    await enterWithItems(page, [{ card: "bolt", quantity: 4 }]);
    await page.getByRole("button", { name: Collection.modes.grid }).click();

    const image = gridItems(page).getByRole("img", { name: "Raio" });
    const name = gridItems(page).getByText("Lightning Bolt", { exact: true });
    await expect(name).toBeVisible();
    const [imageBox, nameBox] = [await image.boundingBox(), await name.boundingBox()];
    expect(nameBox!.y).toBeGreaterThanOrEqual(imageBox!.y + imageBox!.height);
  });

  test("agrupa as edições da mesma carta, na lista e na grade (REQ-COL-15)", async ({ page }) => {
    await enterWithItems(page, [
      { card: "bolt", quantity: 4 },
      { card: "boltClue", quantity: 2, language: "en" },
      { card: "solRing" },
    ]);
    const table = page.getByRole("table");
    const names = table.getByRole("button");
    const toggle = page.getByRole("button", { name: Collection.modes.group });
    const editions = page.getByRole("dialog", { name: "Edições de Raio" });
    await expect(names).toHaveCount(3);

    await toggle.click();
    await expect(names).toHaveText(["Raio", "Anel Solar"]);
    const bolt = table.getByRole("row").filter({ hasText: "Raio" });
    await expect(bolt).toContainText("2 edições");
    await expect(bolt.getByRole("cell").last()).toHaveText("6");
    await expect(page.getByText("2 cartas, 7 cópias")).toBeVisible();

    // Abre as edições, uma delas, e volta.
    await names.first().click();
    await expect(editions.getByRole("listitem")).toHaveCount(2);
    await editions.getByRole("button", { name: "Ravnica: Clue Edition" }).click();
    const item = page.getByRole("dialog", { name: "Lightning Bolt", exact: true });
    await expect(item).toContainText("CLU #141");
    await item.getByRole("button", { name: Collection.detail.close }).click();
    await expect(item).toHaveCount(0);
    await editions.getByRole("button", { name: Collection.detail.close }).click();
    await expect(editions).toHaveCount(0);

    // Um item só: vai direto ao detalhe.
    await names.last().click();
    await expect(page.getByRole("dialog")).toContainText(Collection.detail.where);
    await page.getByRole("dialog").getByRole("button", { name: Collection.detail.close }).click();

    await page.getByRole("button", { name: Collection.modes.grid }).click();
    await page.reload();
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await expect(gridItems(page)).toHaveCount(2);
    await expect(gridItems(page).first()).toContainText("2 edições, 6 cópias");
    await toggle.click();
    await expect(gridItems(page)).toHaveCount(3);
  });

  test("remover um item da carta agrupada atualiza as edições", async ({ page }) => {
    await enterWithItems(page, [
      { card: "bolt", quantity: 4 },
      { card: "boltClue", quantity: 2, language: "en" },
    ]);
    const { detail } = Collection;
    await page.getByRole("button", { name: Collection.modes.group }).click();
    await page.getByRole("table").getByRole("button").click();
    const editions = page.getByRole("dialog", { name: "Edições de Raio" });
    await editions.getByRole("button", { name: "Ravnica: Clue Edition" }).click();
    const item = page.getByRole("dialog", { name: "Lightning Bolt", exact: true });
    await item.getByRole("button", { name: detail.remove }).click();
    await item.getByRole("button", { name: detail.confirmRemove }).click();

    await expect(item).toHaveCount(0);
    await expect(editions.getByRole("listitem")).toHaveCount(1);
    await expect(editions).toContainText("4 cópias");
  });

  test("carta sem imagem mostra nome e edição na grade", async ({ page }) => {
    await enterWithItems(page, [{ card: "outpost", language: "en" }]);
    await page.getByRole("button", { name: Collection.modes.grid }).click();

    // A edição no quadro da imagem, e o nome abaixo dele, uma vez só.
    await expect(gridItems(page).getByRole("button")).toHaveAccessibleName(
      "Odyssey Abandoned Outpost 1 cópia",
    );
    await expect(gridItems(page).locator("img")).toHaveCount(0);
  });

  test("cabe em 360 px e usa a largura de uma tela de 1.440 px (REQ-IFC-02)", async ({ page }) => {
    await enterWithItems(page, [...sample], { list: false });
    const { addCard, fields, modes } = Collection;
    await page.setViewportSize({ width: 360, height: 740 });
    expect(await sideScroll(page), "grade").toBe(0);
    await gridItems(page).getByRole("button").first().click();
    await expect(page.getByRole("dialog")).toBeVisible();
    expect(await sideScroll(page), "detalhe").toBe(0);
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: modes.list }).click();
    await expect(rows(page)).toHaveCount(3);
    expect(await sideScroll(page), "lista").toBe(0);

    const width = async (locator: Locator) => (await locator.boundingBox())!.width;
    await page.setViewportSize({ width: 1440, height: 900 });
    expect(await width(page.getByRole("table"))).toBeGreaterThan(1200);

    for (const size of [360, 1440]) {
      await page.setViewportSize({ width: size, height: 900 });
      await page.goto("/locais");
      await expect(heading(page)).toHaveText(messages.Locations.title);
      expect(await sideScroll(page), "locais").toBe(0);
      expect(await width(page.getByRole("main").getByRole("list"))).toBeLessThanOrEqual(672);
      await page.goto("/colecao/adicionar");
      await page.getByLabel(addCard.search).fill("anel");
      await page.getByRole("button", { name: "Anel Solar" }).click();
      await expect(page.getByLabel(fields.quantity)).toBeVisible();
      expect(await sideScroll(page), "adicionar").toBe(0);
      expect(await width(page.locator("form"))).toBeLessThanOrEqual(672);
    }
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
    await page.getByRole("button", { name: Collection.modes.list }).click();
    await expect(rows(page)).toHaveCount(2);
    // A ordem é a do nome em inglês: Lightning Bolt antes de Sol Ring.
    await expect(rows(page).first()).toContainText("Raio");
    await expect(rows(page).first()).toContainText("Pasta azul");
    expect(await itemsOf(person.email)).toMatchObject([
      { quantity: 3, finish: "foil", condition: "SP", language: "pt" },
      { quantity: 1, finish: "nonfoil", condition: "SP", language: "pt" },
    ]);
  });

  test("a busca continua na tela para trocar de carta a qualquer momento", async ({ page }) => {
    await enterAsNewPerson(page);
    await page.goto("/colecao/adicionar");
    const results = page.getByRole("list", { name: addCard.results });
    const search = page.getByLabel(addCard.search);
    await choose(page, "raio", "Raio", "Double Masters 2022");
    await page.getByLabel(fields.quantity).fill("3");
    await page.getByLabel(fields.condition).selectOption("SP");
    await expect(results).toBeHidden();

    // Tocar na busca reabre os resultados; tocar fora ou usar Esc volta ao formulário sem perder nada.
    await search.click();
    await expect(results).toBeVisible();
    await heading(page).click();
    await expect(results).toBeHidden();
    await search.click();
    await expect(results).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(results).toBeHidden();
    await expect(page.getByLabel(fields.quantity)).toHaveValue("3");

    // O texto anterior fica selecionado: digitar já o substitui.
    await search.click();
    await page.keyboard.type("anel");
    await expect(search).toHaveValue("anel");
    await results.getByRole("button", { name: "Anel Solar" }).click();
    await expect(page.getByRole("heading", { name: "Anel Solar" })).toBeVisible();
    await expect(results).toBeHidden();
    await expect(page.getByLabel(fields.quantity)).toHaveValue("1");
    await expect(page.getByLabel(fields.condition)).toHaveValue("SP");

    await submit(page).click();
    await expect(page.getByRole("status").filter({ hasText: "Anel Solar" })).toBeVisible();
    await expect(search).toBeFocused();
    await expect(search).toHaveValue("");
  });

  test("o erro ao trocar de carta some depois de salvar a atual", async ({ page }) => {
    await enterAsNewPerson(page);
    await page.goto("/colecao/adicionar");
    await choose(page, "anel", "Anel Solar");
    await expect(submit(page)).toBeEnabled();
    await page.route("**/impressoes", (route) => route.fulfill({ status: 500, body: "{}" }));
    await page.getByLabel(addCard.search).fill("raio");
    await page.getByRole("button", { name: "Raio" }).click();
    const alert = page.getByRole("main").getByRole("alert").filter({ hasText: /./ });
    await expect(alert).toHaveCount(1);

    await submit(page).click();
    await expect(page.getByRole("status").filter({ hasText: "Anel Solar" })).toBeVisible();
    await expect(alert).toHaveCount(0);
  });

  test("os resultados da busca mostram a foto de cada carta", async ({ page }) => {
    await enterAsNewPerson(page);
    await page.goto("/colecao/adicionar");
    const results = page.getByRole("list", { name: addCard.results }).getByRole("listitem");

    await page.getByLabel(addCard.search).fill("anel");
    const photo = results.filter({ hasText: "Anel Solar" }).locator("img");
    await expect(photo).toHaveAttribute("src", `${IMAGE_HOST}/small/anel-pt.jpg`);
    await expect
      .poll(() => photo.evaluate((element: HTMLImageElement) => element.naturalWidth))
      .toBeGreaterThan(0);

    // Sem imagem, a carta continua no resultado, com o nome.
    await page.getByLabel(addCard.search).fill("outpost");
    await expect(results).toHaveText(["Abandoned Outpost"]);
    await expect(results.locator("img")).toHaveCount(0);
  });

  test("passar o mouse na foto do resultado mostra a carta ampliada", async ({ page }) => {
    await enterAsNewPerson(page);
    await page.goto("/colecao/adicionar");
    // Janela baixa: a ampliação do último resultado não caberia abaixo dele.
    await page.setViewportSize({ width: 1000, height: 480 });
    await page.getByLabel(addCard.search).fill("ing");
    const list = page.getByRole("list", { name: addCard.results });
    const enlarged = list.locator('img[src*="/normal/"]');

    for (const name of ["Raio", "Anel Solar"]) {
      const result = list.getByRole("listitem").filter({ hasText: name });
      const photo = result.locator('img[src*="/small/"]');
      await photo.hover();
      await expect(enlarged).toHaveCount(1);
      await expect(enlarged).toBeInViewport({ ratio: 1 });
      const [small, large, text] = await Promise.all(
        [photo, enlarged, result.getByText(name, { exact: true })].map((it) => it.boundingBox()),
      );
      expect(large!.width).toBeGreaterThan(small!.width * 3);
      expect(large!.x).toBeGreaterThan(text!.x + text!.width);
    }
    await page.mouse.move(0, 0);
    await expect(enlarged).toHaveCount(0);

    // No toque, a foto faz parte do botão que escolhe a carta.
    const photo = list.locator('img[src*="/small/"]').first();
    await photo.dispatchEvent("pointerover", { pointerType: "touch" });
    await expect(enlarged).toHaveCount(0);
  });

  test("nome em outro idioma acha a carta, mostrada só em inglês (P12)", async ({ page }) => {
    await enterAsNewPerson(page);
    await page.goto("/colecao/adicionar");
    const results = page.getByRole("list", { name: addCard.results }).getByRole("listitem");

    await page.getByLabel(addCard.search).fill("rayo");
    await expect(results).toHaveText(["Lightning Bolt"]);
    await page.getByLabel(addCard.search).fill("raio");
    await expect(results).toHaveText(["RaioLightning Bolt"]);
  });

  test("dois toques seguidos em Adicionar gravam uma vez", async ({ page }) => {
    const person = await enterAsNewPerson(page);
    await page.goto("/colecao/adicionar");
    await slow(page, "**/api/colecao/itens");
    let sent = 0;
    page.on("request", (request) => {
      if (request.url().endsWith("/api/colecao/itens")) sent++;
    });
    await choose(page, "anel", "Anel Solar");

    await submit(page).dblclick();

    await expect(page.getByRole("status").filter({ hasText: "Anel Solar" })).toBeVisible();
    expect(sent).toBe(1);
    expect(await itemsOf(person.email)).toMatchObject([{ quantity: 1 }]);
  });

  test("enquanto abre uma carta, não deixa escolher outra", async ({ page }) => {
    await enterAsNewPerson(page);
    await page.goto("/colecao/adicionar");
    await slow(page, "**/impressoes");
    await page.getByLabel(addCard.search).fill("anel");
    const match = page.getByRole("button", { name: "Anel Solar" });
    await match.click();

    await expect(match).toBeDisabled();
    await expect(page.getByLabel(fields.quantity)).toBeVisible();
  });

  test("edição que só existe em idioma raro já vem com ele escolhido", async ({ page }) => {
    const person = await enterAsNewPerson(page);
    await page.goto("/colecao/adicionar");
    await choose(page, "elesh", "Elesh Norn");
    await expect(page.getByLabel(fields.language).locator("option:checked")).toHaveText(
      Collection.languages.ph,
    );
    await submit(page).click();
    await expect(page.getByRole("status").filter({ hasText: "Elesh Norn" })).toBeVisible();
    expect(await itemsOf(person.email)).toMatchObject([{ language: "ph" }]);

    await choose(page, "anel", "Anel Solar");
    await expect(page.getByLabel(fields.language)).toHaveValue("pt");
  });

  test("criar o local não desfaz o que mudou durante a espera", async ({ page }) => {
    await enterAsNewPerson(page);
    await page.goto("/colecao/adicionar");
    await slow(page, "**/api/locais");
    await choose(page, "anel", "Anel Solar");
    await page.getByLabel(fields.location).selectOption({ label: fields.newLocation });
    await page.getByLabel(fields.newLocationName).fill("Caixa");
    await page.getByRole("button", { name: fields.createLocation }).click();
    await page.getByLabel(fields.condition).selectOption("SP");

    await expect(page.getByLabel(fields.location).locator("option:checked")).toHaveText("Caixa");
    await expect(page.getByLabel(fields.condition)).toHaveValue("SP");
  });

  test("local digitado e não criado impede salvar e diz o que fazer", async ({ page }) => {
    const person = await enterAsNewPerson(page);
    await page.goto("/colecao/adicionar");
    await choose(page, "anel", "Anel Solar");
    await page.getByLabel(fields.location).selectOption({ label: fields.newLocation });
    const name = page.getByLabel(fields.newLocationName);
    await name.fill("Caixa");
    await submit(page).click();

    await expect(name).toHaveAccessibleDescription(fields.pendingLocation);
    expect(await itemsOf(person.email)).toEqual([]);
    await page.getByRole("button", { name: fields.cancelLocation }).click();
    await submit(page).click();
    await expect(page.getByRole("status").filter({ hasText: "Anel Solar" })).toBeVisible();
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

test.describe("detalhe da carta", () => {
  const { detail, fields } = Collection;
  const dialog = (page: Page) => page.getByRole("dialog");
  const press = (page: Page, name: string) =>
    dialog(page).getByRole("button", { name, exact: true }).click();
  const open = (page: Page, name: string) =>
    rows(page).getByRole("button", { name, exact: true }).click();

  test("CA-COL-02: mostra o deck como local e, sem alocação, a pasta ou caixa", async ({
    page,
  }) => {
    await enterWithItems(page, [
      { card: "bolt", quantity: 3, location: "Caixa", decks: { "World Shaper": 2 } },
      { card: "solRing", location: "Pasta azul" },
      { card: "delver", language: "en" },
    ]);

    await open(page, "Raio");
    const places = dialog(page).getByRole("list", { name: detail.where }).getByRole("listitem");
    await expect(places).toHaveText([/World Shaper/, /Caixa/]);
    await press(page, detail.close);
    await open(page, "Anel Solar");
    await expect(places).toHaveText([/Pasta azul/]);
    await press(page, detail.close);
    await open(page, "Delver of Secrets // Insectile Aberration");
    await expect(places).toHaveText([Collection.noLocation]);
  });

  test("CA-COL-01: reduzir abaixo do alocado salva e avisa quais decks", async ({ page }) => {
    const person = await enterWithItems(page, [
      { card: "bolt", quantity: 3, decks: { "World Shaper": 2 } },
    ]);
    await open(page, "Raio");
    await press(page, detail.edit);
    await dialog(page).getByLabel(fields.quantity).fill("1");
    await press(page, detail.save);

    await expect(dialog(page).getByRole("status")).toContainText("World Shaper");
    expect(await itemsOf(person.email)).toMatchObject([
      { quantity: 1, allocations: [{ quantity: 2 }] },
    ]);
    await press(page, detail.close);
    await expect(rows(page).getByRole("cell").last()).toHaveText("1");
  });

  test("falha ao salvar diz o que falhou e mantém o que foi digitado (REQ-IFC-03)", async ({
    page,
  }) => {
    const person = await enterWithItems(page, [{ card: "bolt", quantity: 3 }]);
    await open(page, "Raio");
    await press(page, detail.edit);
    await dialog(page).getByLabel(fields.quantity).fill("2");
    await dialog(page).getByLabel(fields.condition).selectOption("SP");
    let release = () => {};
    const waiting = new Promise<void>((resolve) => (release = resolve));
    await page.route("**/api/colecao/itens/*", async (route) => {
      await waiting;
      await route.fulfill({ status: 500, body: "{}" });
    });
    await press(page, detail.save);

    // Enquanto espera, o botão diz isso e não aceita outro toque.
    await expect(dialog(page).getByRole("button", { name: detail.saving })).toBeDisabled();
    release();
    await expect(dialog(page).getByRole("alert").filter({ hasText: /./ })).toHaveText(
      Collection.errors.SAVE_FAILED,
    );
    await expect(dialog(page).getByLabel(fields.quantity)).toHaveValue("2");
    await expect(dialog(page).getByLabel(fields.condition)).toHaveValue("SP");
    expect(await itemsOf(person.email)).toMatchObject([{ quantity: 3, condition: "NM" }]);

    await page.unroute("**/api/colecao/itens/*");
    await press(page, detail.save);
    await expect(dialog(page).getByRole("button", { name: detail.edit })).toBeVisible();
    expect(await itemsOf(person.email)).toMatchObject([{ quantity: 2, condition: "SP" }]);
  });

  test("de 1 para 0 pergunta antes; cancelar mantém 1 e confirmar remove", async ({ page }) => {
    const person = await enterWithItems(page, [{ card: "bolt" }]);
    await open(page, "Raio");
    const reduceToZero = async () => {
      await press(page, detail.edit);
      await press(page, fields.less);
      await press(page, detail.save);
      await expect(dialog(page).getByRole("heading", { name: detail.removeTitle })).toBeVisible();
    };

    await reduceToZero();
    await press(page, detail.cancel);
    expect(await itemsOf(person.email)).toMatchObject([{ quantity: 1 }]);

    await reduceToZero();
    await press(page, detail.confirmRemove);
    await expect(dialog(page)).toBeHidden();
    await expect(page.getByText(Collection.empty)).toBeVisible();
    expect(await itemsOf(person.email)).toEqual([]);
  });

  test("remover carta alocada cita os decks antes de confirmar", async ({ page }) => {
    const person = await enterWithItems(page, [
      { card: "bolt", quantity: 4, decks: { "World Shaper": 2, Burn: 1 } },
      { card: "solRing" },
    ]);
    await open(page, "Raio");
    await press(page, detail.remove);
    await expect(dialog(page)).toContainText("Burn e World Shaper");
    expect(await itemsOf(person.email)).toHaveLength(2);

    await press(page, detail.confirmRemove);
    await expect(rows(page)).toHaveCount(1);
    await expect(page.getByRole("status").filter({ hasText: "Raio" })).toBeVisible();
    expect(await itemsOf(person.email)).toHaveLength(1);
  });

  test("carta alocada em outra aba depois de abrir também cita o deck", async ({ page }) => {
    const person = await enterWithItems(page, [{ card: "bolt" }]);
    await open(page, "Raio");
    await allocate((await itemsOf(person.email))[0]!.id, "World Shaper");
    await press(page, detail.remove);
    await press(page, detail.confirmRemove);

    await expect(dialog(page)).toContainText("World Shaper");
    expect(await itemsOf(person.email)).toHaveLength(1);
    await press(page, detail.confirmRemove);
    await expect(page.getByText(Collection.empty)).toBeVisible();
  });

  test("editar manda só o que mudou, e ficar igual a outra carta junta as duas", async ({
    page,
  }) => {
    const person = await enterWithItems(page, [
      { card: "bolt", quantity: 12000, condition: "NM" },
      { card: "bolt", quantity: 2, condition: "SP" },
    ]);
    const sent: unknown[] = [];
    page.on("request", (request) => {
      if (request.method() === "PATCH") sent.push(request.postDataJSON());
    });

    await rows(page).filter({ hasText: "12000" }).getByRole("button").click();
    await press(page, detail.edit);
    await dialog(page).getByLabel(fields.condition).selectOption("SP");
    await press(page, detail.save);

    await expect(dialog(page).getByRole("status")).toContainText(detail.merged);
    await press(page, detail.close);
    await expect(rows(page)).toHaveCount(1);
    expect(sent).toEqual([{ condition: "SP" }]);
    expect(await itemsOf(person.email)).toMatchObject([{ quantity: 12002, condition: "SP" }]);
  });

  test("edita acabamento, idioma e um local criado na hora", async ({ page }) => {
    const person = await enterWithItems(page, [{ card: "solRing" }]);
    await open(page, "Anel Solar");
    await press(page, detail.edit);
    await dialog(page).getByLabel(fields.finish).selectOption("etched");
    await dialog(page).getByLabel(fields.language).selectOption("en");
    await dialog(page).getByLabel(fields.location).selectOption({ label: fields.newLocation });
    await dialog(page).getByLabel(fields.newLocationName).fill("Caixa");
    await dialog(page).getByLabel(fields.newLocationName).press("Enter");
    await expect(dialog(page).getByLabel(fields.newLocationName)).toBeHidden();
    await press(page, detail.save);

    await expect(dialog(page).getByRole("heading", { name: "Sol Ring" })).toBeVisible();
    await expect(dialog(page)).toContainText("Caixa");
    expect(await itemsOf(person.email)).toMatchObject([
      { finish: "etched", language: "en", location: { name: "Caixa" } },
    ]);
  });

  test("troca a edição e ajusta o acabamento que ela não tem (REQ-COL-10)", async ({ page }) => {
    const person = await enterWithItems(page, [{ card: "bolt", finish: "foil", quantity: 2 }]);
    const sent: unknown[] = [];
    page.on("request", (request) => {
      if (request.method() === "PATCH") sent.push(request.postDataJSON());
    });
    await open(page, "Raio");
    await press(page, detail.edit);
    // A edição atual já está no título da janela; não se repete no formulário.
    await expect(
      dialog(page).getByRole("button", { name: Collection.addCard.otherPrinting }),
    ).toBeVisible();
    await expect(dialog(page).getByText("2X2 #117")).toHaveCount(1);
    await press(page, Collection.addCard.otherPrinting);
    await expect(dialog(page).locator(":focus")).toHaveCount(1);
    await press(page, detail.cancel);
    await expect(dialog(page).getByLabel(fields.finish)).toHaveValue("foil");

    await press(page, Collection.addCard.otherPrinting);
    await dialog(page).getByRole("button", { name: "Ravnica: Clue Edition" }).click();
    await expect(dialog(page)).toContainText("CLU #141");
    await expect(dialog(page).getByLabel(fields.finish).getByRole("option")).toHaveText([
      Collection.finishes.nonfoil,
    ]);
    await press(page, detail.save);

    await expect(dialog(page).getByRole("button", { name: detail.edit })).toBeVisible();
    await expect(dialog(page)).toContainText("Ravnica: Clue Edition");
    expect(sent).toEqual([{ finish: "nonfoil", cardId: CARDS.boltClue.id }]);
    expect(await itemsOf(person.email)).toMatchObject([
      { cardId: CARDS.boltClue.id, finish: "nonfoil", quantity: 2 },
    ]);
  });

  test("carta de uma só edição não oferece trocar", async ({ page }) => {
    await enterWithItems(page, [{ card: "solRing" }]);
    await open(page, "Anel Solar");
    await press(page, detail.edit);
    // Os três acabamentos só aparecem depois que as edições chegam.
    await expect(dialog(page).getByLabel(fields.finish).getByRole("option")).toHaveCount(3);

    await expect(
      dialog(page).getByRole("button", { name: Collection.addCard.otherPrinting }),
    ).toHaveCount(0);
  });

  test("mostra o texto da carta em inglês, por face (REQ-COL-14)", async ({ page }) => {
    await enterWithItems(page, [
      { card: "solRing" },
      { card: "delver", language: "en" },
      { card: "bolt" },
    ]);
    const title = dialog(page).getByRole("heading", { name: detail.englishText });

    // Cópia em português: o texto vem em inglês.
    await open(page, "Anel Solar");
    await expect(title).toBeVisible();
    await expect(dialog(page).getByText("{T}: Add {C}{C}.", { exact: true })).toBeVisible();
    await expect(dialog(page)).not.toContainText("Adicione");
    await press(page, detail.close);

    await open(page, "Delver of Secrets // Insectile Aberration");
    for (const text of ["Delver of Secrets", "Insectile Aberration", "Flying"]) {
      await expect(dialog(page).getByText(text, { exact: true })).toBeVisible();
    }
    await press(page, detail.close);

    // Sem texto na base, a parte não aparece.
    await open(page, "Raio");
    await expect(title).toHaveCount(0);
  });

  test("tocar na foto abre a imagem maior, e fechar volta ao detalhe", async ({ page }) => {
    await enterWithItems(page, [{ card: "delver", language: "en" }, { card: "outpost" }]);
    const name = "Delver of Secrets // Insectile Aberration";
    const enlarged = page.getByRole("dialog", { name: detail.enlarged });
    const enlarge = page.getByRole("button", { name: detail.enlarge });
    await open(page, name);
    const small = (await page.getByRole("img", { name, exact: true }).boundingBox())!;
    await enlarge.click();

    const image = enlarged.getByRole("img");
    await expect(image).toHaveAttribute("src", `${IMAGE_HOST}/large/investigador.jpg`);
    await expect(image).toBeInViewport({ ratio: 0.99 });
    expect((await image.boundingBox())!.width).toBeGreaterThan(small.width * 1.4);

    // Fecha só a imagem, e não o detalhe.
    await page.keyboard.press("Escape");
    await expect(enlarged).toHaveCount(0);
    await expect(enlarge).toBeFocused();
    await press(page, detail.showBack);
    await enlarge.click();
    await expect(image).toHaveAttribute("src", `${IMAGE_HOST}/large/aberracao.jpg`);
    await image.click();
    await expect(enlarged).toHaveCount(0);
    await enlarge.click();
    await enlarged.getByRole("button", { name: detail.close }).click();
    await expect(enlarged).toHaveCount(0);
    await press(page, detail.close);

    // Sem imagem, não há o que ampliar.
    await open(page, "Abandoned Outpost");
    await expect(dialog(page)).toBeVisible();
    await expect(enlarge).toHaveCount(0);
  });

  test("o botão de fechar é pequeno e continua visível ao rolar o detalhe", async ({ page }) => {
    await enterWithItems(page, [{ card: "delver", language: "en" }]);
    const { width } = page.viewportSize()!;
    await page.setViewportSize({ width, height: 420 });
    await open(page, "Delver of Secrets // Insectile Aberration");
    const close = dialog(page).getByRole("button", { name: detail.close });
    const atTop = (await close.boundingBox())!;
    expect(Math.max(atTop.width, atTop.height)).toBeLessThanOrEqual(44);

    await dialog(page).evaluate((element) => element.scrollTo(0, element.scrollHeight));
    await expect(dialog(page).getByRole("button", { name: detail.remove })).toBeInViewport();
    await expect(close).toBeInViewport({ ratio: 1 });
    // Continua por cima do conteúdo: o clique chega nele.
    await close.click();
    await expect(dialog(page)).toHaveCount(0);
  });

  test("com o detalhe aberto, a lista de trás não rola", async ({ page, context, isMobile }) => {
    const conditions = ["M", "NM", "SP", "MP", "HP", "D"];
    await enterWithItems(
      page,
      conditions.flatMap((condition) =>
        ["pt", "en", "es", "fr"].map((language) => ({
          card: "bolt" as const,
          condition,
          language,
        })),
      ),
    );
    const scrolled = () => page.evaluate(() => Math.round(window.scrollY));
    // Um gesto de verdade: rolar por código funcionaria mesmo com o fundo travado.
    const cdp = await context.newCDPSession(page);
    const swipe = async (x: number, y: number) => {
      const touch = (type: "touchStart" | "touchMove" | "touchEnd", ...touchPoints: object[]) =>
        cdp.send("Input.dispatchTouchEvent", { type, touchPoints: touchPoints as never });
      if (isMobile) {
        await touch("touchStart", { x, y });
        for (let moved = 30; moved <= 300; moved += 30) {
          await touch("touchMove", { x, y: y - moved });
          await page.waitForTimeout(16);
        }
        await touch("touchEnd");
      } else {
        await page.mouse.move(x, y);
        await page.mouse.wheel(0, 300);
      }
      // A rolagem continua um pouco depois do gesto.
      await page.waitForTimeout(400);
    };
    const { width, height } = page.viewportSize()!;
    await expect(rows(page)).toHaveCount(24);
    await swipe(width / 2, height / 2);
    await expect.poll(scrolled).toBeGreaterThan(0);

    await rows(page).nth(12).getByRole("button").first().click();
    await expect(dialog(page)).toBeVisible();
    const opened = await scrolled();
    // Sobre a janela, mais de uma vez para passar do fim dela, e sobre o fundo.
    for (const [x, y] of [
      [width / 2, height / 2],
      [width / 2, height / 2],
      [width / 2, height / 2],
      [4, height / 2],
    ] as const) {
      await swipe(x, y);
    }
    expect(await scrolled()).toBe(opened);

    await dialog(page).getByRole("button", { name: detail.close }).click();
    expect(await scrolled()).toBe(opened);
    await swipe(width / 2, height / 2);
    await expect.poll(scrolled).toBeGreaterThan(opened);
  });

  test("mostra a imagem grande, volta à normal se ela falhar e vira a de duas faces", async ({
    page,
  }) => {
    await enterWithItems(page, [{ card: "bolt" }, { card: "delver", language: "en" }]);
    // Sem imagem em português, vale a em inglês, com o nome em português (REQ-COL-07).
    await open(page, "Raio");
    const image = dialog(page).getByRole("img");
    await expect(image).toHaveAttribute("src", `${IMAGE_HOST}/large/raio.jpg`);
    await expect(dialog(page).getByRole("button", { name: detail.showBack })).toHaveCount(0);
    await press(page, detail.close);

    await page.route(`${IMAGE_HOST}/large/**`, (route) => route.abort());
    await open(page, "Delver of Secrets // Insectile Aberration");
    await expect(image).toHaveAttribute("src", `${IMAGE_HOST}/normal/investigador.jpg`);
    await press(page, detail.showBack);
    await expect(image).toHaveAttribute("src", `${IMAGE_HOST}/normal/aberracao.jpg`);
    await press(page, detail.showFront);
    await expect(image).toHaveAttribute("src", `${IMAGE_HOST}/normal/investigador.jpg`);
  });

  test("carta removida em outra aba gera aviso e atualiza a lista", async ({ page }) => {
    const person = await enterWithItems(page, [{ card: "bolt" }, { card: "solRing" }]);
    await open(page, "Raio");
    await deleteItem((await itemsOf(person.email))[0]!.id);
    await press(page, detail.edit);
    await dialog(page).getByLabel(fields.quantity).fill("2");
    await press(page, detail.save);

    await expect(page.getByText(Collection.errors.ITEM_NOT_FOUND)).toBeVisible();
    await expect(dialog(page)).toBeHidden();
    await expect(rows(page)).toHaveCount(1);
  });

  test("editar de novo logo após salvar não regrava a quantidade antiga", async ({ page }) => {
    const person = await enterWithItems(page, [{ card: "bolt", quantity: 3 }]);
    const sent: unknown[] = [];
    page.on("request", (request) => {
      if (request.method() === "PATCH") sent.push(request.postDataJSON());
    });
    await slow(page, /_rsc=/);
    await open(page, "Raio");
    await press(page, detail.edit);
    await dialog(page).getByLabel(fields.quantity).fill("1");
    await press(page, detail.save);
    await press(page, detail.edit);
    await expect(dialog(page).getByLabel(fields.quantity)).toHaveValue("1");
    await page.waitForTimeout(900);
    await dialog(page).getByLabel(fields.language).selectOption("en");
    await press(page, detail.save);

    await expect(dialog(page).getByRole("heading", { name: "Lightning Bolt" })).toBeVisible();
    expect(sent).toEqual([{ quantity: 1 }, { language: "en" }]);
    expect(await itemsOf(person.email)).toMatchObject([{ quantity: 1, language: "en" }]);
  });

  test("fechar durante o salvamento não esconde o aviso dos decks", async ({ page }) => {
    await enterWithItems(page, [{ card: "bolt", quantity: 3, decks: { "World Shaper": 2 } }]);
    await slow(page, "**/api/colecao/itens/*");
    await open(page, "Raio");
    await press(page, detail.edit);
    await dialog(page).getByLabel(fields.quantity).fill("1");
    await press(page, detail.save);
    await expect(dialog(page).getByRole("button", { name: detail.close })).toBeDisabled();
    // Na segunda vez, o navegador fecha a janela mesmo sem a página deixar.
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");

    await expect(page.getByText(/mais cópias em decks.*World Shaper/).last()).toBeVisible();
  });

  test("local criado na edição continua na lista depois de cancelar", async ({ page }) => {
    await enterWithItems(page, [{ card: "bolt" }]);
    await open(page, "Raio");
    await press(page, detail.edit);
    await dialog(page).getByLabel(fields.location).selectOption({ label: fields.newLocation });
    await dialog(page).getByLabel(fields.newLocationName).fill("Caixa");
    await press(page, fields.createLocation);
    await expect(dialog(page).getByLabel(fields.newLocationName)).toBeHidden();
    await press(page, detail.cancel);
    await press(page, detail.edit);

    await dialog(page).getByLabel(fields.location).selectOption({ label: "Caixa" });
  });

  test("o foco continua na janela ao trocar de passo", async ({ page }) => {
    await enterWithItems(page, [{ card: "bolt" }]);
    await open(page, "Raio");
    for (const step of [detail.edit, detail.cancel, detail.remove, detail.cancel]) {
      await press(page, step);
      await expect(dialog(page).locator(":focus")).toHaveCount(1);
    }
  });

  test("um segundo deck, alocado em outra aba, também é citado antes de remover", async ({
    page,
  }) => {
    const person = await enterWithItems(page, [
      { card: "bolt", quantity: 4, decks: { "World Shaper": 2 } },
    ]);
    await open(page, "Raio");
    await allocate((await itemsOf(person.email))[0]!.id, "Burn");
    await press(page, detail.remove);
    await press(page, detail.confirmRemove);

    await expect(dialog(page)).toContainText("Burn e World Shaper");
    expect(await itemsOf(person.email)).toHaveLength(1);
  });

  test("mover a única carta do local filtrado mantém o nome dele no filtro", async ({ page }) => {
    await enterWithItems(page, [{ card: "bolt", location: "Caixa" }, { card: "solRing" }]);
    await openFilters(page);
    await page.getByLabel(filters.location).selectOption({ label: "Caixa" });
    await open(page, "Raio");
    await press(page, detail.edit);
    await dialog(page).getByLabel(fields.location).selectOption({ label: Collection.noLocation });
    await press(page, detail.save);
    await press(page, detail.close);

    await expect(page.getByText(filters.none)).toBeVisible();
    await expect(page.getByLabel(filters.location).locator("option:checked")).toHaveText("Caixa");
  });

  test("sem conexão, mostra a carta, mas não deixa salvar nem remover", async ({
    page,
    context,
  }) => {
    await enterWithItems(page, [{ card: "bolt" }]);
    await context.setOffline(true);
    await open(page, "Raio");

    await expect(dialog(page).getByRole("button", { name: detail.edit })).toBeDisabled();
    await expect(dialog(page).getByRole("button", { name: detail.remove })).toBeDisabled();
    await expect(dialog(page).getByText(messages.Offline.requiresConnection)).toBeVisible();
  });
});

test.describe("locais de guarda", () => {
  const { Header, Locations } = messages;
  const place = (page: Page, name: string) =>
    page.getByRole("main").getByRole("listitem").filter({ hasText: name });

  test("sem nenhum local, oferece adicionar uma carta (REQ-IFC-03)", async ({ page }) => {
    await enterAsNewPerson(page);
    await page.goto("/locais");
    await expect(page.getByText(Locations.empty)).toBeVisible();
    await page.getByRole("link", { name: Collection.add }).click();
    await expect(heading(page)).toHaveText(Collection.addCard.title);
  });

  test("renomear um local aparece na coleção", async ({ page }) => {
    await enterWithItems(page, [{ card: "bolt", location: "Pasta azul" }]);
    await goToArea(page, Header.locations);
    await expect(heading(page)).toHaveText(Locations.title);

    await place(page, "Pasta azul").getByRole("button", { name: Locations.rename }).click();
    await page.getByLabel(Locations.name).fill("Pasta verde");
    await page.getByRole("button", { name: Locations.save }).click();
    await expect(place(page, "Pasta verde")).toBeVisible();

    await goToArea(page, Header.collection);
    await expect(rows(page)).toContainText("Pasta verde");
  });

  test("excluir diz quantos itens ficam sem local e os mantém na coleção", async ({ page }) => {
    const person = await enterWithItems(page, [
      { card: "bolt", location: "Caixa" },
      { card: "solRing", location: "Caixa" },
    ]);
    await page.goto("/locais");
    await place(page, "Caixa").getByRole("button", { name: Locations.remove }).click();
    await expect(place(page, "Caixa")).toContainText("2 itens");
    await page.getByRole("button", { name: Locations.cancel }).click();
    await expect(place(page, "Caixa")).toBeVisible();

    await place(page, "Caixa").getByRole("button", { name: Locations.remove }).click();
    await page.getByRole("button", { name: Locations.confirmRemove }).click();
    await expect(page.getByText(Locations.empty)).toBeVisible();
    expect(await itemsOf(person.email)).toMatchObject([
      { location: null, quantity: 1 },
      { location: null, quantity: 1 },
    ]);
  });

  test("local excluído em outra aba gera aviso e sai da lista", async ({ page }) => {
    const person = await enterWithItems(page, [{ card: "bolt", location: "Caixa" }]);
    await page.goto("/locais");
    await deleteLocation(person.email, "Caixa");
    await place(page, "Caixa").getByRole("button", { name: Locations.remove }).click();
    await page.getByRole("button", { name: Locations.confirmRemove }).click();

    await expect(page.getByText(Collection.errors.LOCATION_NOT_FOUND)).toBeVisible();
    await expect(page.getByText(Locations.empty)).toBeVisible();
  });

  test("dois toques em Excluir não mostram erro, e o foco fica na lista", async ({ page }) => {
    await enterWithItems(page, [
      { card: "bolt", location: "Caixa" },
      { card: "solRing", location: "Pasta" },
    ]);
    await page.goto("/locais");
    await slow(page, /_rsc=/);
    await place(page, "Caixa").getByRole("button", { name: Locations.remove }).click();
    const confirm = page.getByRole("button", { name: Locations.confirmRemove });
    await Promise.all([
      page.waitForResponse((response) => response.request().method() === "DELETE"),
      confirm.click(),
    ]);
    await confirm.click({ force: true, timeout: 300 }).catch(() => undefined);

    await expect(place(page, "Caixa")).toHaveCount(0);
    await expect(page.getByText(Collection.errors.LOCATION_NOT_FOUND)).toHaveCount(0);
    await expect(page.getByRole("main").locator(":focus")).toHaveCount(1);
  });

  test("nome repetido ou vazio mostra o erro no campo", async ({ page }) => {
    await enterWithItems(page, [
      { card: "bolt", location: "Caixa" },
      { card: "solRing", location: "Pasta" },
    ]);
    await page.goto("/locais");
    await place(page, "Pasta").getByRole("button", { name: Locations.rename }).click();
    const name = page.getByLabel(Locations.name);

    await name.fill("CAIXA");
    await name.press("Enter");
    await expect(name).toHaveAccessibleDescription(Collection.errors.LOCATION_EXISTS);
    await name.fill(" ");
    await name.press("Enter");
    await expect(name).toHaveAccessibleDescription(Collection.errors.LOCATION_NAME);
  });
});
