import { readFileSync } from "node:fs";

import type { Locator, Page } from "@playwright/test";

import messages from "../../src/messages/pt-BR.json" with { type: "json" };
import {
  allocate,
  CARDS,
  deleteItem,
  deleteLocation,
  giveItems,
  giveManyItems,
  IMAGE_HOST,
  itemsOf,
} from "../support/cards";

import {
  cardDetail,
  closeCard,
  enterAsNewPerson,
  expectCardClosed,
  goToArea,
  heading,
  seeCard,
  sideScroll,
} from "./account-steps";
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

const tab = (page: Page, name: string) => page.getByRole("tab", { name, exact: true });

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
    await seeCard(page);
    await expectWhole(cardDetail(page));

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
    await tab(page, Collection.noLocation).click();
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
    const editions = cardDetail(page).getByRole("list", { name: "Edições de Raio" });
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
    await expect(cardDetail(page)).toContainText("CLU #141");
    await cardDetail(page).getByRole("button", { name: Collection.detail.backToGroup }).click();
    await expect(editions.getByRole("listitem")).toHaveCount(2);
    await cardDetail(page).getByRole("button", { name: Collection.detail.close }).click();
    await expectCardClosed(page);

    // Um item só: não passa pelas edições.
    await names.last().click();
    await seeCard(page);
    await closeCard(page);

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
    const editions = cardDetail(page).getByRole("list", { name: "Edições de Raio" });
    await editions.getByRole("button", { name: "Ravnica: Clue Edition" }).click();
    await cardDetail(page).getByRole("button", { name: detail.remove }).click();
    await cardDetail(page).getByRole("button", { name: detail.confirmRemove }).click();

    await expect(editions.getByRole("listitem")).toHaveCount(1);
    await expect(editions).toContainText("4 cópias");
    await expect(cardDetail(page).getByRole("status")).toContainText("Lightning Bolt");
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
    await seeCard(page);
    expect(await sideScroll(page), "detalhe").toBe(0);
    await closeCard(page);
    await page.getByRole("button", { name: modes.list }).click();
    await expect(rows(page)).toHaveCount(3);
    expect(await sideScroll(page), "lista").toBe(0);

    const width = async (locator: Locator) => (await locator.boundingBox())!.width;
    await page.setViewportSize({ width: 1440, height: 900 });
    const [table, side] = [await width(page.getByRole("table")), await width(cardDetail(page))];
    expect(table + side).toBeGreaterThan(1200);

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

test.describe("folha da coleção", () => {
  test("cada linha da lista traz a carta inteira e os dois nomes (REQ-COL-09)", async ({
    page,
  }) => {
    await enterWithItems(page, [{ card: "bolt" }, { card: "outpost", language: "en" }]);
    const row = rows(page).filter({ hasText: "Raio" });
    await expect(row).toContainText("Lightning Bolt");
    const thumbnail = row.locator("img");
    await expect(thumbnail).toHaveAttribute("src", `${IMAGE_HOST}/normal/raio.jpg`);
    const [image, line] = [(await thumbnail.boundingBox())!, (await row.boundingBox())!];
    expect(image.width / image.height).toBeCloseTo(488 / 680, 1);
    expect(image.y).toBeGreaterThanOrEqual(line.y);
    expect(image.y + image.height).toBeLessThanOrEqual(line.y + line.height);
    // O nome já está escrito na linha: a miniatura não o repete para o leitor de tela.
    await expect(row.getByRole("img")).toHaveCount(0);
    // Sem imagem, a linha continua alinhada com as outras.
    const names = await rows(page)
      .getByRole("button")
      .evaluateAll((buttons) => buttons.map((button) => button.getBoundingClientRect().x));
    expect(new Set(names).size).toBe(1);
  });

  test("com 642 itens, rola até a última carta e só pede as imagens próximas (REQ-COL-09)", async ({
    page,
  }) => {
    const { email } = await enterAsNewPerson(page);
    await giveManyItems(email, 642);
    await page.reload();
    const requested = new Set<string>();
    page.on("request", (request) => {
      // Só as da tela: a cópia para uso sem internet baixa todas, em segundo plano, com `fetch`.
      const onScreen = request.resourceType() === "image";
      if (onScreen && request.url().startsWith(IMAGE_HOST)) requested.add(request.url());
    });
    for (const mode of [Collection.modes.grid, Collection.modes.list]) {
      await page.getByRole("button", { name: mode }).click();
      // Recarregar volta à rolagem de antes, que na volta anterior terminou no fim.
      await page.evaluate(() => window.scrollTo(0, 0));
      requested.clear();
      await page.reload();
      const cards =
        mode === Collection.modes.grid
          ? gridItems(page)
          : page.getByRole("table").getByRole("row").filter({ hasText: "Página" });
      await expect(cards).toHaveCount(642);
      await expect(cards.first().locator("img")).toBeVisible();
      await page.waitForTimeout(500);
      expect(requested.size, mode).toBeGreaterThan(0);
      expect(requested.size, mode).toBeLessThan(120);

      // Sem páginas: só as cartas são botões dentro da folha.
      await expect(page.getByRole("tabpanel").getByRole("button")).toHaveCount(642);
      const last = `${IMAGE_HOST}/normal/pagina-642.jpg`;
      expect(requested.has(last), mode).toBe(false);
      await cards.last().scrollIntoViewIfNeeded();
      await expect(cards.last()).toBeInViewport();
      await expect(cards.last()).toContainText("Página 642");
      await expect.poll(() => requested.has(last)).toBe(true);
    }
  });

  test("com seis colunas, as argolas dividem a folha em dois lados de três", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "as argolas só aparecem em telas largas");
    const { email } = await enterAsNewPerson(page);
    await giveManyItems(email, 14);
    await page.reload();
    const boxes = () =>
      gridItems(page).evaluateAll((items) =>
        items.map((item) => {
          const { x, y, right } = item.getBoundingClientRect();
          return { x, y, right };
        }),
      );
    const rings = (selector: string) =>
      page
        .locator(selector)
        .evaluate((element) => getComputedStyle(element, "::before").backgroundImage);

    await page.setViewportSize({ width: 1440, height: 900 });
    const wide = await boxes();
    // Da esquerda para a direita, passando pelos dois lados.
    expect(new Set(wide.slice(0, 6).map(({ y }) => y)).size).toBe(1);
    expect(wide[6]!.y).toBeGreaterThan(wide[5]!.y);
    expect(wide[6]!.x).toBe(wide[0]!.x);
    const gaps = wide.slice(1, 6).map(({ x }, index) => x - wide[index]!.right);
    expect(gaps[2]).toBeGreaterThan(gaps[0]! * 2);
    for (const index of [1, 3, 4]) expect(gaps[index]).toBeCloseTo(gaps[0]!, 0);
    expect(await rings('[role="tabpanel"] ul')).not.toBe("none");
    // Decoração: a folha só anuncia a lista de cartas.
    await expect(page.getByRole("tabpanel")).toMatchAriaSnapshot(`
      - tabpanel "${Collection.tabs.all}":
        - /children: equal
        - list "${Collection.title}"
    `);

    await page.setViewportSize({ width: 1200, height: 900 });
    const narrow = await boxes();
    expect(narrow.filter(({ y }) => y === narrow[0]!.y).length).toBeLessThan(6);
    const even = narrow[1]!.x - narrow[0]!.right;
    expect(narrow[3]!.x - narrow[2]!.right).toBeCloseTo(even, 0);
    expect(await rings('[role="tabpanel"] ul')).toBe("none");
  });
});

test.describe("locais como abas (REQ-COL-16)", () => {
  const tabs = (page: Page) => page.getByRole("tab");

  test("a aba mostra só as cartas do local e mantém os outros filtros", async ({ page }) => {
    await enterWithItems(page, [
      { card: "bolt", location: "Caixa azul" },
      { card: "solRing", location: "Caixa azul", language: "en" },
      { card: "delver", location: "Caixa verde" },
      { card: "outpost" },
    ]);
    await expect(tabs(page)).toHaveText([
      Collection.tabs.all,
      "Caixa azul",
      "Caixa verde",
      Collection.noLocation,
    ]);
    await expect(tab(page, Collection.tabs.all)).toHaveAttribute("aria-selected", "true");
    await openFilters(page);
    await page.getByLabel(filters.language).selectOption({ label: Collection.languages.pt });
    await expect(rows(page)).toHaveCount(3);

    await tab(page, "Caixa azul").click();
    await expect(rows(page)).toHaveCount(1);
    await expect(rows(page)).toContainText("Raio");
    await expect(page.getByLabel(filters.language)).toHaveValue("pt");
    await expect(page.getByRole("tabpanel", { name: "Caixa azul" })).toBeVisible();
    await tab(page, Collection.noLocation).click();
    await expect(rows(page)).toContainText("Abandoned Outpost");

    // Na grade, a mesma aba.
    await page.getByRole("button", { name: Collection.modes.grid }).click();
    await expect(gridItems(page)).toHaveCount(1);
    await expect(tab(page, Collection.noLocation)).toHaveAttribute("aria-selected", "true");
  });

  test("um endereço com o local abre na aba dele, e local vazio não tem aba", async ({ page }) => {
    const { email } = await enterWithItems(page, [
      { card: "bolt", location: "Caixa azul" },
      { card: "solRing", location: "Caixa verde" },
    ]);
    const items = await itemsOf(email);
    await page.goto(`/colecao?local=${items[1]!.location!.id}`);
    await expect(tab(page, "Caixa verde")).toHaveAttribute("aria-selected", "true");
    await expect(rows(page)).toHaveCount(1);
    await expect(rows(page)).toContainText("Anel Solar");

    // A caixa azul continua em Locais, agora sem nada guardado.
    await deleteItem(items[0]!.id);
    await page.goto("/colecao");
    await expect(tabs(page)).toHaveText([
      Collection.tabs.all,
      "Caixa verde",
      Collection.noLocation,
    ]);
  });

  const manyPlaces = Array.from({ length: 15 }, (_, index) => ({
    card: "bolt" as const,
    condition: ["M", "NM", "SP"][index % 3],
    language: ["pt", "en", "es", "fr", "de"][index % 5],
    location: `Caixa ${String(index + 1).padStart(2, "0")}`,
  }));

  test("com 15 locais, o teclado chega à última aba, e Tudo continua à vista", async ({ page }) => {
    await enterWithItems(page, manyPlaces);
    const last = tab(page, Collection.noLocation);
    await expect(tabs(page)).toHaveCount(17);
    await expect(last).not.toBeInViewport();
    expect(await sideScroll(page)).toBe(0);

    await tab(page, Collection.tabs.all).focus();
    await page.keyboard.press("ArrowRight");
    await expect(tab(page, "Caixa 01")).toBeFocused();
    // Andar pelas abas não muda o que está à mostra; quem escolhe é Enter ou espaço.
    await expect(rows(page)).toHaveCount(15);
    await page.keyboard.press("End");
    await expect(last).toBeFocused();
    await expect(last).toBeInViewport({ ratio: 1 });
    await expect(last).toHaveCSS("outline-width", "3px");
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("Enter");
    await expect(tab(page, "Caixa 15")).toHaveAttribute("aria-selected", "true");
    await expect(rows(page)).toHaveCount(1);
    await expect(tab(page, Collection.tabs.all)).toBeInViewport({ ratio: 1 });
    expect(await sideScroll(page)).toBe(0);

    // Ao abrir pelo endereço, a aba escolhida já vem à vista.
    await expect(page).toHaveURL(/local=/);
    await page.reload();
    await expect(tab(page, "Caixa 15")).toBeInViewport({ ratio: 1 });
  });

  test("com 15 locais, a última aba é alcançada por toque e por mouse", async ({
    page,
    context,
    isMobile,
  }) => {
    await enterWithItems(page, manyPlaces);
    const last = tab(page, Collection.noLocation);
    await expect(last).not.toBeInViewport();
    const next = page.locator('[data-scroll-tabs="next"]');
    await expect(next).toBeVisible({ visible: !isMobile });
    const cdp = await context.newCDPSession(page);
    await expect(async () => {
      if (isMobile) {
        const { y, height } = (await tab(page, Collection.tabs.all).boundingBox())!;
        const touch = (type: "touchStart" | "touchMove" | "touchEnd", x?: number) =>
          cdp.send("Input.dispatchTouchEvent", {
            type,
            touchPoints: x === undefined ? [] : [{ x, y: y + height / 2 }],
          });
        await touch("touchStart", 370);
        for (let x = 355; x >= 130; x -= 15) {
          await touch("touchMove", x);
          await page.waitForTimeout(16);
        }
        await touch("touchEnd");
      } else {
        await next.click({ timeout: 1000 });
      }
      await expect(last).toBeInViewport({ ratio: 0.9, timeout: 400 });
    }).toPass();
    await expect(tab(page, Collection.tabs.all)).toBeInViewport({ ratio: 1 });
    expect(await sideScroll(page)).toBe(0);
    await last.click();
    await expect(page.getByText(filters.none)).toBeVisible();
  });

  test("poucas abas não mostram os botões de rolar", async ({ page }) => {
    await enterWithItems(page, [...sample]);
    await expect(tabs(page)).toHaveCount(3);
    await expect(page.locator("[data-scroll-tabs]").locator("visible=true")).toHaveCount(0);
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
  const press = (page: Page, name: string) =>
    cardDetail(page).getByRole("button", { name, exact: true }).click();
  const open = async (page: Page, name: string) => {
    await rows(page).getByRole("button", { name, exact: true }).click();
    await seeCard(page);
  };

  test("CA-COL-02: mostra o deck como local e, sem alocação, a pasta ou caixa", async ({
    page,
  }) => {
    await enterWithItems(page, [
      { card: "bolt", quantity: 3, location: "Caixa", decks: { "World Shaper": 2 } },
      { card: "solRing", location: "Pasta azul" },
      { card: "delver", language: "en" },
    ]);

    await open(page, "Raio");
    const places = cardDetail(page).getByRole("list", { name: detail.where }).getByRole("listitem");
    await expect(places).toHaveText([/World Shaper/, /Caixa/]);
    await closeCard(page);
    await open(page, "Anel Solar");
    await expect(places).toHaveText([/Pasta azul/]);
    await closeCard(page);
    await open(page, "Delver of Secrets // Insectile Aberration");
    await expect(places).toHaveText([Collection.noLocation]);
  });

  test("CA-COL-01: reduzir abaixo do alocado salva e avisa quais decks", async ({ page }) => {
    const person = await enterWithItems(page, [
      { card: "bolt", quantity: 3, decks: { "World Shaper": 2 } },
    ]);
    await open(page, "Raio");
    await press(page, detail.edit);
    await cardDetail(page).getByLabel(fields.quantity).fill("1");
    await press(page, detail.save);

    await expect(cardDetail(page).getByRole("status")).toContainText("World Shaper");
    expect(await itemsOf(person.email)).toMatchObject([
      { quantity: 1, allocations: [{ quantity: 2 }] },
    ]);
    await closeCard(page);
    await expect(rows(page).getByRole("cell").last()).toHaveText("1");
  });

  test("falha ao salvar diz o que falhou e mantém o que foi digitado (REQ-IFC-03)", async ({
    page,
  }) => {
    const person = await enterWithItems(page, [{ card: "bolt", quantity: 3 }]);
    await open(page, "Raio");
    await press(page, detail.edit);
    await cardDetail(page).getByLabel(fields.quantity).fill("2");
    await cardDetail(page).getByLabel(fields.condition).selectOption("SP");
    let release = () => {};
    const waiting = new Promise<void>((resolve) => (release = resolve));
    await page.route("**/api/colecao/itens/*", async (route) => {
      await waiting;
      await route.fulfill({ status: 500, body: "{}" });
    });
    await press(page, detail.save);

    // Enquanto espera, o botão diz isso e não aceita outro toque.
    await expect(cardDetail(page).getByRole("button", { name: detail.saving })).toBeDisabled();
    release();
    await expect(cardDetail(page).getByRole("alert").filter({ hasText: /./ })).toHaveText(
      Collection.errors.SAVE_FAILED,
    );
    await expect(cardDetail(page).getByLabel(fields.quantity)).toHaveValue("2");
    await expect(cardDetail(page).getByLabel(fields.condition)).toHaveValue("SP");
    expect(await itemsOf(person.email)).toMatchObject([{ quantity: 3, condition: "NM" }]);

    await page.unroute("**/api/colecao/itens/*");
    await press(page, detail.save);
    await expect(cardDetail(page).getByRole("button", { name: detail.edit })).toBeVisible();
    expect(await itemsOf(person.email)).toMatchObject([{ quantity: 2, condition: "SP" }]);
  });

  test("de 1 para 0 pergunta antes; cancelar mantém 1 e confirmar remove", async ({ page }) => {
    const person = await enterWithItems(page, [{ card: "bolt" }]);
    await open(page, "Raio");
    const reduceToZero = async () => {
      await press(page, detail.edit);
      await press(page, fields.less);
      await press(page, detail.save);
      await expect(
        cardDetail(page).getByRole("heading", { name: detail.removeTitle }),
      ).toBeVisible();
    };

    await reduceToZero();
    await press(page, detail.cancel);
    expect(await itemsOf(person.email)).toMatchObject([{ quantity: 1 }]);

    await reduceToZero();
    await press(page, detail.confirmRemove);
    await expect(page.getByRole("dialog")).toHaveCount(0);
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
    await expect(cardDetail(page)).toContainText("Burn e World Shaper");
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

    await expect(cardDetail(page)).toContainText("World Shaper");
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
    await seeCard(page);
    await press(page, detail.edit);
    await cardDetail(page).getByLabel(fields.condition).selectOption("SP");
    await press(page, detail.save);

    await expect(cardDetail(page).getByRole("status")).toContainText(detail.merged);
    await closeCard(page);
    await expect(rows(page)).toHaveCount(1);
    expect(sent).toEqual([{ condition: "SP" }]);
    expect(await itemsOf(person.email)).toMatchObject([{ quantity: 12002, condition: "SP" }]);
  });

  test("edita acabamento, idioma e um local criado na hora", async ({ page }) => {
    const person = await enterWithItems(page, [{ card: "solRing" }]);
    await open(page, "Anel Solar");
    await press(page, detail.edit);
    await cardDetail(page).getByLabel(fields.finish).selectOption("etched");
    await cardDetail(page).getByLabel(fields.language).selectOption("en");
    await cardDetail(page).getByLabel(fields.location).selectOption({ label: fields.newLocation });
    await cardDetail(page).getByLabel(fields.newLocationName).fill("Caixa");
    await cardDetail(page).getByLabel(fields.newLocationName).press("Enter");
    await expect(cardDetail(page).getByLabel(fields.newLocationName)).toBeHidden();
    await press(page, detail.save);

    await expect(cardDetail(page).getByRole("heading", { name: "Sol Ring" })).toBeVisible();
    await expect(cardDetail(page)).toContainText("Caixa");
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
    // A edição atual já está no título do detalhe; não se repete no formulário.
    await expect(
      cardDetail(page).getByRole("button", { name: Collection.addCard.otherPrinting }),
    ).toBeVisible();
    await expect(cardDetail(page).getByText("2X2 #117")).toHaveCount(1);
    await press(page, Collection.addCard.otherPrinting);
    await expect(cardDetail(page).locator(":focus")).toHaveCount(1);
    await press(page, detail.cancel);
    await expect(cardDetail(page).getByLabel(fields.finish)).toHaveValue("foil");

    await press(page, Collection.addCard.otherPrinting);
    await cardDetail(page).getByRole("button", { name: "Ravnica: Clue Edition" }).click();
    await expect(cardDetail(page)).toContainText("CLU #141");
    await expect(cardDetail(page).getByLabel(fields.finish).getByRole("option")).toHaveText([
      Collection.finishes.nonfoil,
    ]);
    await press(page, detail.save);

    await expect(cardDetail(page).getByRole("button", { name: detail.edit })).toBeVisible();
    await expect(cardDetail(page)).toContainText("Ravnica: Clue Edition");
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
    await expect(cardDetail(page).getByLabel(fields.finish).getByRole("option")).toHaveCount(3);

    await expect(
      cardDetail(page).getByRole("button", { name: Collection.addCard.otherPrinting }),
    ).toHaveCount(0);
  });

  test("mostra o texto da carta em inglês, por face (REQ-COL-14)", async ({ page }) => {
    await enterWithItems(page, [
      { card: "solRing" },
      { card: "delver", language: "en" },
      { card: "bolt" },
    ]);
    const title = cardDetail(page).getByRole("heading", { name: detail.englishText });

    // Cópia em português: o texto vem em inglês.
    await open(page, "Anel Solar");
    await expect(title).toBeVisible();
    await expect(cardDetail(page).getByText("{T}: Add {C}{C}.", { exact: true })).toBeVisible();
    await expect(cardDetail(page)).not.toContainText("Adicione");
    await closeCard(page);

    await open(page, "Delver of Secrets // Insectile Aberration");
    for (const text of ["Delver of Secrets", "Insectile Aberration", "Flying"]) {
      await expect(cardDetail(page).getByText(text, { exact: true })).toBeVisible();
    }
    await closeCard(page);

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
    await closeCard(page);

    // Sem imagem, não há o que ampliar.
    await open(page, "Abandoned Outpost");
    await expect(enlarge).toHaveCount(0);
  });

  test("o botão de fechar é pequeno e continua visível ao rolar o detalhe", async ({ page }) => {
    await enterWithItems(page, [{ card: "delver", language: "en" }]);
    await page.setViewportSize({ width: Math.min(page.viewportSize()!.width, 1000), height: 420 });
    await open(page, "Delver of Secrets // Insectile Aberration");
    const close = cardDetail(page).getByRole("button", { name: detail.backToCollection });
    const atTop = (await close.boundingBox())!;
    expect(Math.max(atTop.width, atTop.height)).toBeLessThanOrEqual(44);

    await cardDetail(page).evaluate((element) => element.scrollTo(0, element.scrollHeight));
    await expect(cardDetail(page).getByRole("button", { name: detail.remove })).toBeInViewport();
    await expect(close).toBeInViewport({ ratio: 1 });
    // Continua por cima do conteúdo: o clique chega nele.
    await close.click();
    await expectCardClosed(page);
  });

  test("com o detalhe aberto, a lista de trás não rola", async ({ page, context, isMobile }) => {
    const conditions = ["M", "NM", "SP", "MP", "HP", "D"];
    if (!isMobile) await page.setViewportSize({ width: 1100, height: 720 });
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
    await seeCard(page);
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

    await closeCard(page);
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
    const image = cardDetail(page).getByRole("img");
    await expect(image).toHaveAttribute("src", `${IMAGE_HOST}/large/raio.jpg`);
    await expect(cardDetail(page).getByRole("button", { name: detail.showBack })).toHaveCount(0);
    await closeCard(page);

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
    await cardDetail(page).getByLabel(fields.quantity).fill("2");
    await press(page, detail.save);

    await expect(page.getByText(Collection.errors.ITEM_NOT_FOUND)).toBeVisible();
    await expectCardClosed(page);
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
    await cardDetail(page).getByLabel(fields.quantity).fill("1");
    await press(page, detail.save);
    await press(page, detail.edit);
    await expect(cardDetail(page).getByLabel(fields.quantity)).toHaveValue("1");
    await page.waitForTimeout(900);
    await cardDetail(page).getByLabel(fields.language).selectOption("en");
    await press(page, detail.save);

    await expect(cardDetail(page).getByRole("heading", { name: "Lightning Bolt" })).toBeVisible();
    expect(sent).toEqual([{ quantity: 1 }, { language: "en" }]);
    expect(await itemsOf(person.email)).toMatchObject([{ quantity: 1, language: "en" }]);
  });

  test("fechar durante o salvamento não esconde o aviso dos decks", async ({ page, isMobile }) => {
    await enterWithItems(page, [{ card: "bolt", quantity: 3, decks: { "World Shaper": 2 } }]);
    await slow(page, "**/api/colecao/itens/*");
    await open(page, "Raio");
    await press(page, detail.edit);
    await cardDetail(page).getByLabel(fields.quantity).fill("1");
    await press(page, detail.save);
    const close = isMobile ? detail.backToCollection : detail.close;
    await expect(cardDetail(page).getByRole("button", { name: close })).toBeDisabled();
    // Na segunda vez, o navegador fecha a janela mesmo sem a página deixar.
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");

    await expect(page.getByText(/mais cópias em decks.*World Shaper/).last()).toBeVisible();
  });

  test("local criado na edição continua na lista depois de cancelar", async ({ page }) => {
    await enterWithItems(page, [{ card: "bolt" }]);
    await open(page, "Raio");
    await press(page, detail.edit);
    await cardDetail(page).getByLabel(fields.location).selectOption({ label: fields.newLocation });
    await cardDetail(page).getByLabel(fields.newLocationName).fill("Caixa");
    await press(page, fields.createLocation);
    await expect(cardDetail(page).getByLabel(fields.newLocationName)).toBeHidden();
    await press(page, detail.cancel);
    await press(page, detail.edit);

    await cardDetail(page).getByLabel(fields.location).selectOption({ label: "Caixa" });
  });

  test("o foco continua na janela ao trocar de passo", async ({ page }) => {
    await enterWithItems(page, [{ card: "bolt" }]);
    await open(page, "Raio");
    for (const step of [detail.edit, detail.cancel, detail.remove, detail.cancel]) {
      await press(page, step);
      await expect(cardDetail(page).locator(":focus")).toHaveCount(1);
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

    await expect(cardDetail(page)).toContainText("Burn e World Shaper");
    expect(await itemsOf(person.email)).toHaveLength(1);
  });

  test("mover a única carta do local filtrado mantém a aba dele (REQ-COL-16)", async ({ page }) => {
    await enterWithItems(page, [{ card: "bolt", location: "Caixa" }, { card: "solRing" }]);
    await tab(page, "Caixa").click();
    await open(page, "Raio");
    await press(page, detail.edit);
    await cardDetail(page)
      .getByLabel(fields.location)
      .selectOption({ label: Collection.noLocation });
    await press(page, detail.save);
    await closeCard(page);

    await expect(page.getByText(filters.none)).toBeVisible();
    await expect(tab(page, "Caixa")).toHaveAttribute("aria-selected", "true");
    await tab(page, Collection.tabs.all).click();
    await expect(rows(page)).toHaveCount(2);
    await expect(tab(page, "Caixa")).toHaveCount(0);
  });

  test("sem conexão, mostra a carta, mas não deixa salvar nem remover", async ({
    page,
    context,
  }) => {
    await enterWithItems(page, [{ card: "bolt" }]);
    await context.setOffline(true);
    await open(page, "Raio");

    await expect(cardDetail(page).getByRole("button", { name: detail.edit })).toBeDisabled();
    await expect(cardDetail(page).getByRole("button", { name: detail.remove })).toBeDisabled();
    await expect(cardDetail(page).getByText(messages.Offline.requiresConnection)).toBeVisible();
  });
});

test.describe("detalhe ao lado da coleção (REQ-COL-11)", () => {
  const { detail, fields } = Collection;
  test.skip(({ isMobile }) => isMobile, "a partir de 1.200 px de largura");
  const press = (page: Page, name: string) =>
    cardDetail(page).getByRole("button", { name, exact: true }).click();
  const title = (page: Page, name: string) =>
    cardDetail(page).getByRole("heading", { name, exact: true, level: 2 });

  test("escolher um item o abre ao lado e mantém a coleção à vista", async ({ page }) => {
    await enterWithItems(page, [...sample], { list: false });
    await page.setViewportSize({ width: 1200, height: 800 });
    await expect(cardDetail(page)).toContainText(detail.choose);
    const before = await gridItems(page).first().boundingBox();

    for (const mode of [Collection.modes.grid, Collection.modes.list]) {
      await page.getByRole("button", { name: mode }).click();
      const collection = page.getByRole("tabpanel");
      await collection.getByRole("button", { name: /Raio/ }).click();
      await expect(title(page, "Raio")).toBeVisible();
      await expect(page.getByRole("dialog")).toHaveCount(0);
      const [left, right] = [
        (await collection.boundingBox())!,
        (await cardDetail(page).boundingBox())!,
      ];
      expect(right.x).toBeGreaterThanOrEqual(left.x + left.width);
      // O escolhido se distingue por um contorno, e não só pela cor.
      const current = collection.locator('[aria-current="true"]');
      await expect(current).toHaveCount(1);
      await expect(current).toHaveAccessibleName(/Raio/);
      if (mode === Collection.modes.grid) {
        expect(await gridItems(page).first().boundingBox()).toEqual(before);
      }
      await collection.getByRole("button", { name: /Sol Ring/ }).click();
      await expect(title(page, "Sol Ring")).toBeVisible();
      await closeCard(page);
    }
    expect(await sideScroll(page)).toBe(0);
  });

  test("continua à vista ao rolar a coleção", async ({ page }) => {
    const { email } = await enterAsNewPerson(page);
    await giveManyItems(email, 60);
    await page.reload();
    await gridItems(page).first().getByRole("button").click();
    await page.mouse.move(300, 500);
    await page.mouse.wheel(0, 1500);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(1000);
    await expect(title(page, "Página 001")).toBeInViewport();
  });

  test("uma carta agrupada mostra as edições, abre uma e volta a elas", async ({ page }) => {
    await enterWithItems(page, [
      { card: "bolt", quantity: 4 },
      { card: "boltClue", quantity: 2, language: "en" },
    ]);
    await page.getByRole("button", { name: Collection.modes.group }).click();
    await rows(page).or(page.getByRole("table").getByRole("row")).getByRole("button").click();
    const editions = cardDetail(page).getByRole("list", { name: "Edições de Raio" });
    await expect(editions.getByRole("listitem")).toHaveCount(2);
    await editions.getByRole("button", { name: "Double Masters 2022" }).click();
    await expect(title(page, "Raio")).toBeVisible();
    await expect(cardDetail(page)).toContainText("2X2 #117");
    await press(page, detail.backToGroup);
    await expect(editions.getByRole("listitem")).toHaveCount(2);
    await expect(page.getByRole("table")).toBeVisible();
  });

  test("um filtro que esconde a carta aberta não a tira do painel", async ({ page }) => {
    await enterWithItems(page, [...sample]);
    await rows(page).getByRole("button", { name: "Raio" }).click();
    await page.getByLabel(filters.name).fill("sol ring");
    await expect(rows(page)).toHaveCount(1);
    await expect(title(page, "Raio")).toBeVisible();
    await rows(page).getByRole("button").click();
    await expect(title(page, "Sol Ring")).toBeVisible();
  });

  test("escolher outra carta com uma edição não salva pergunta antes (P4)", async ({ page }) => {
    const { email } = await enterWithItems(page, [
      { card: "bolt", quantity: 3 },
      { card: "solRing" },
    ]);
    const ask = page.getByRole("dialog", { name: detail.discardTitle });
    const other = rows(page).getByRole("button", { name: "Anel Solar" });
    await rows(page).getByRole("button", { name: "Raio" }).click();

    // Sem nenhuma mudança, não há o que perguntar.
    await press(page, detail.edit);
    await other.click();
    await expect(title(page, "Anel Solar")).toBeVisible();
    await expect(cardDetail(page).getByLabel(fields.quantity)).toHaveCount(0);

    await rows(page).getByRole("button", { name: "Raio" }).click();
    await press(page, detail.edit);
    await cardDetail(page).getByLabel(fields.quantity).fill("7");
    await other.click();
    await expect(ask).toContainText("Raio");
    await ask.getByRole("button", { name: detail.keepEditing }).click();
    await expect(ask).toHaveCount(0);
    await expect(title(page, "Raio")).toBeVisible();
    await expect(cardDetail(page).getByLabel(fields.quantity)).toHaveValue("7");

    // Fechar também perderia o que foi digitado.
    await press(page, detail.close);
    await page.keyboard.press("Escape");
    await expect(cardDetail(page).getByLabel(fields.quantity)).toHaveValue("7");

    await other.click();
    await ask.getByRole("button", { name: detail.discard }).click();
    await expect(ask).toHaveCount(0);
    await expect(title(page, "Anel Solar")).toBeVisible();
    expect(await itemsOf(email)).toMatchObject([{ quantity: 3 }, { quantity: 1 }]);
  });

  test("durante a gravação, tocar em outra carta não troca o painel", async ({ page }) => {
    await enterWithItems(page, [
      { card: "bolt", quantity: 3, decks: { "World Shaper": 2 } },
      { card: "solRing" },
    ]);
    await slow(page, "**/api/colecao/itens/*");
    await rows(page).getByRole("button", { name: "Raio" }).click();
    await press(page, detail.edit);
    await cardDetail(page).getByLabel(fields.quantity).fill("1");
    await press(page, detail.save);
    await rows(page).getByRole("button", { name: "Anel Solar" }).click();

    // O aviso da gravação aparece no painel, uma vez só na página.
    await expect(cardDetail(page).getByRole("status")).toContainText("World Shaper");
    await expect(title(page, "Raio")).toBeVisible();
    await expect(page.getByText(/mais cópias em decks/)).toHaveCount(1);
    await expect(rows(page).first().getByRole("cell").last()).toHaveText("1");
  });

  test("encolher a tela durante uma edição não perde o que foi digitado", async ({ page }) => {
    await enterWithItems(page, [{ card: "bolt", quantity: 3 }]);
    await rows(page).getByRole("button", { name: "Raio" }).click();
    await press(page, detail.edit);
    const quantity = page.getByLabel(fields.quantity);
    await quantity.fill("7");
    await page.setViewportSize({ width: 800, height: 900 });
    await expect(quantity).toBeVisible();
    await expect(quantity).toHaveValue("7");
    expect(await sideScroll(page)).toBe(0);
    await page.setViewportSize({ width: 1300, height: 900 });
    await expect(quantity).toHaveValue("7");
  });

  test("a aba do local, no detalhe, leva às cartas guardadas nele", async ({ page }) => {
    await enterWithItems(page, [
      { card: "bolt", location: "Caixa azul", decks: { "World Shaper": 1 } },
      { card: "solRing" },
    ]);
    await rows(page).getByRole("button", { name: "Raio" }).click();
    await cardDetail(page)
      .getByRole("button", { name: /^Caixa azul/ })
      .click();
    await expect(tab(page, "Caixa azul")).toHaveAttribute("aria-selected", "true");
    await expect(tab(page, "Caixa azul")).toBeFocused();
    await expect(rows(page)).toHaveCount(1);
    await expect(title(page, "Raio")).toBeVisible();
  });
});

for (const size of ["no aparelho", "com 1.199 px"] as const) {
  test.describe(`detalhe completo com um toque, ${size} (REQ-COL-12)`, () => {
    const { detail, fields } = Collection;
    test.skip(({ isMobile }) => isMobile !== (size === "no aparelho"), "uma largura por projeto");
    test.beforeEach(async ({ page, isMobile }) => {
      if (!isMobile) await page.setViewportSize({ width: 1199, height: 800 });
    });
    const panel = (page: Page) => page.getByRole("dialog").last();

    test("tocar em uma carta abre direto todos os dados dela", async ({ page }) => {
      await enterWithItems(
        page,
        [
          {
            card: "bolt",
            quantity: 3,
            finish: "foil",
            condition: "SP",
            location: "Caixa azul",
            decks: { "World Shaper": 2 },
          },
          { card: "solRing" },
        ],
        { list: false },
      );
      await expect(page.getByRole("complementary")).toHaveCount(0);
      const card = gridItems(page).getByRole("button", { name: /Raio/ });
      await card.click();
      await expect(page.getByRole("dialog")).toHaveCount(1);
      await expect(panel(page).getByRole("img", { name: "Raio" })).toBeInViewport({ ratio: 1 });
      for (const text of [
        "Raio",
        "Lightning Bolt",
        "Double Masters 2022",
        "2X2 #117",
        Collection.finishes.foil,
        Collection.conditions.SP,
        Collection.languages.pt,
        "Guardada em Caixa azul",
      ]) {
        await expect(panel(page)).toContainText(text);
      }
      // O deck vem antes do local (REQ-COL-06), e não há preço nem um lugar vazio para ele.
      await expect(
        panel(page).getByRole("list", { name: detail.where }).getByRole("listitem"),
      ).toHaveText([/World Shaper/, /Caixa azul/]);
      await expect(panel(page)).not.toContainText(/pre[çc]o|R\$/i);

      await closeCard(page);
      await expect(card).toBeFocused();
    });

    test("fechar o painel das edições volta à carta", async ({ page }) => {
      await enterWithItems(page, [{ card: "bolt" }, { card: "boltClue", language: "en" }]);
      await page.getByRole("button", { name: Collection.modes.group }).click();
      const card = page.getByRole("table").getByRole("button");
      await card.click();
      // Encostado no rodapé, com a coleção ainda à vista por cima.
      const { height } = page.viewportSize()!;
      const box = async () => (await panel(page).boundingBox())!;
      await expect.poll(async () => (await box()).y + (await box()).height).toBeCloseTo(height, 0);
      expect((await box()).y).toBeGreaterThan(height / 3);
      await panel(page).getByRole("button", { name: detail.close }).click();
      await expectCardClosed(page);
      await expect(card).toBeFocused();
      // Um toque na coleção, atrás do painel, também o fecha.
      await card.click();
      await expect(panel(page)).toBeVisible();
      await page.mouse.click(20, 20);
      await expectCardClosed(page);
    });

    test("a aba do local fecha o detalhe e mostra as cartas de lá", async ({ page }) => {
      await enterWithItems(page, [{ card: "bolt", location: "Caixa azul" }, { card: "solRing" }]);
      await rows(page).getByRole("button", { name: "Raio" }).click();
      await panel(page)
        .getByRole("button", { name: /^Caixa azul/ })
        .click();
      await expectCardClosed(page);
      await expect(tab(page, "Caixa azul")).toHaveAttribute("aria-selected", "true");
      await expect(tab(page, "Caixa azul")).toBeFocused();
      await expect(rows(page)).toHaveCount(1);
    });

    test("carta agrupada: o painel lista as edições, e tocar em uma abre o detalhe (P5)", async ({
      page,
    }) => {
      await enterWithItems(page, [
        { card: "bolt", quantity: 4 },
        { card: "boltClue", quantity: 2, language: "en" },
      ]);
      await page.getByRole("button", { name: Collection.modes.group }).click();
      await page.getByRole("table").getByRole("button").click();
      await expect(panel(page).getByRole("listitem")).toHaveCount(2);
      const edition = panel(page).getByRole("button", { name: /Ravnica: Clue Edition/ });
      await edition.click();
      await expect(panel(page).getByRole("list", { name: detail.where })).toBeVisible();
      await expect(panel(page)).toContainText("CLU #141");
      await panel(page).getByRole("button", { name: detail.backToGroup }).click();
      await expect(edition).toBeFocused();
      await expect(panel(page).getByRole("listitem")).toHaveCount(2);
    });

    test("sair do detalhe com uma edição não salva também pergunta", async ({ page, context }) => {
      await enterWithItems(page, [{ card: "bolt", quantity: 3 }]);
      await rows(page).getByRole("button", { name: "Raio" }).click();
      await panel(page).getByRole("button", { name: detail.edit }).click();
      const ask = page.getByRole("dialog", { name: detail.discardTitle });
      // Em um aparelho lento, sair logo depois de digitar também precisa perguntar.
      const cdp = await context.newCDPSession(page);
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: 12 });
      await panel(page).getByLabel(fields.quantity).fill("7");
      await page.keyboard.press("Escape");
      await expect(ask).toBeVisible();
      await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
      await ask.getByRole("button", { name: detail.keepEditing }).click();
      await expect(panel(page).getByLabel(fields.quantity)).toHaveValue("7");
      await panel(page).getByRole("button", { name: detail.backToCollection }).click();
      await ask.getByRole("button", { name: detail.discard }).click();
      await expectCardClosed(page);
      await expect(rows(page).getByRole("cell").last()).toHaveText("3");
    });

    test("a arte só é pedida no detalhe completo e acompanha a face", async ({ page }) => {
      const arts: string[] = [];
      page.on("request", (request) => {
        if (request.url().includes("/art_crop/")) arts.push(request.url());
      });
      await enterWithItems(page, [{ card: "delver", language: "en" }], { list: false });
      await expect(gridItems(page).locator("img")).toBeVisible();
      await page.getByRole("button", { name: Collection.modes.list }).click();
      await expect(rows(page).locator("img")).toBeVisible();
      expect(arts).toEqual([]);
      await rows(page).getByRole("button").click();

      const art = panel(page).locator('img[src*="/art_crop/"]');
      await expect(art).toHaveAttribute("src", `${IMAGE_HOST}/art_crop/investigador.jpg`);
      await expect(art).toHaveCSS("opacity", "1");
      // Decoração: o leitor de tela só encontra a carta, inteira e por cima da arte.
      const card = panel(page).getByRole("img");
      await expect(card).toHaveCount(1);
      await expect(card).toHaveAccessibleName(/Delver/);
      const covered = await card.evaluate((image) => {
        const { x, y, width, height } = image.getBoundingClientRect();
        const spots = [0.1, 0.5, 0.9].flatMap((h) => [0.1, 0.5, 0.9].map((v) => [h, v] as const));
        return spots.filter(([h, v]) => {
          const [top] = document.elementsFromPoint(x + width * h, y + height * v);
          return !top?.closest("[data-card-pocket], [data-card-pocket] ~ *");
        }).length;
      });
      expect(covered).toBe(0);

      await panel(page).getByRole("button", { name: detail.showBack }).click();
      await expect(art).toHaveAttribute("src", `${IMAGE_HOST}/art_crop/aberracao.jpg`);
      await expect(card).toHaveAccessibleName(/^Verso de Delver/);
    });

    test("sem arte, o alto fica em cor lisa", async ({ page }) => {
      await page.route(`${IMAGE_HOST}/art_crop/**`, (route) => route.abort());
      await enterWithItems(page, [{ card: "bolt" }, { card: "outpost", language: "en" }]);
      for (const name of ["Raio", "Abandoned Outpost"]) {
        await rows(page).getByRole("button", { name }).click();
        await expect(panel(page).locator('img[src*="/art_crop/"]')).toHaveCount(0);
        const [plain, pocket] = await panel(page).evaluate((dialog) => [
          getComputedStyle(dialog.querySelector("[data-card-art]")!).backgroundColor,
          getComputedStyle(dialog.querySelector("[data-card-pocket]")!).backgroundColor,
        ]);
        expect(plain).toBe(pocket);
        await closeCard(page);
      }
    });
  });
}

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
