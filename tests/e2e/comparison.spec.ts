import { readFileSync } from "node:fs";

import type { Page } from "@playwright/test";

import messages from "../../src/messages/pt-BR.json" with { type: "json" };
import { CARDS, giveItems, IMAGE_HOST } from "../support/cards";

import {
  cardDetail,
  enterAsNewPerson,
  goToArea,
  heading,
  seeCard,
  sideScroll,
} from "./account-steps";
import { expect, test } from "./fixtures";

const { CardFilters, Collection, Comparison, Header, Mana, Offline, Search } = messages;
const { picker, rows } = Comparison;

// Sem service worker, `page.route` alcança as imagens.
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

type Key = "bolt" | "solRing" | "delver" | "outpost" | "omnath";

const compare = (page: Page, ...keys: Key[]) =>
  page.goto(`/comparar?cartas=${keys.map((key) => CARDS[key].id).join(",")}`);

const row = (page: Page, name: string) =>
  page.getByRole("row").filter({ has: page.getByRole("rowheader", { name, exact: true }) });
/** O que uma linha diz de cada carta, na ordem das colunas. */
const cells = (page: Page, name: string) => row(page, name).getByRole("cell");
const names = (page: Page) => page.getByRole("columnheader");

test.describe("ver as cartas lado a lado", () => {
  test("duas no celular e quatro no PC cabem sem rolar para o lado (REQ-CMP-01)", async ({
    page,
    isMobile,
  }) => {
    await enterAsNewPerson(page);
    const keys: Key[] = isMobile ? ["bolt", "solRing"] : ["bolt", "solRing", "delver", "outpost"];
    // As larguras extremas: o celular mais estreito e o PC em que o topo aparece.
    for (const width of isMobile ? [360, 412] : [1024, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      await compare(page, ...keys);
      await expect(names(page)).toHaveCount(keys.length);
      expect(await sideScroll(page)).toBe(0);
      const boxes = await Promise.all(
        (await names(page).all()).map(async (name) => (await name.boundingBox())!),
      );
      for (const [index, box] of boxes.entries()) {
        expect(box.x).toBeGreaterThanOrEqual(index === 0 ? 0 : boxes[index - 1]!.x + 150);
        expect(box.x + box.width).toBeLessThanOrEqual(width);
      }
    }
  });

  test("cada informação fica em uma linha, com o título à esquerda no PC e acima no celular", async ({
    page,
    isMobile,
  }) => {
    await enterAsNewPerson(page);
    await compare(page, "solRing", "delver");

    for (const name of [rows.cost, rows.text]) {
      await expect(cells(page, name)).toHaveCount(2);
      const title = (await row(page, name).getByRole("rowheader").boundingBox())!;
      const [first, second] = [
        (await cells(page, name).nth(0).boundingBox())!,
        (await cells(page, name).nth(1).boundingBox())!,
      ];
      expect(first.y).toBeCloseTo(second.y, 0);
      expect(first.x + first.width).toBeLessThanOrEqual(second.x);
      if (isMobile) {
        expect(title.y + title.height).toBeLessThanOrEqual(first.y + 1);
        expect(title.x).toBeCloseTo(first.x, 0);
      } else expect(title.x + title.width).toBeLessThanOrEqual(first.x);
    }
    // Os símbolos têm nome para leitores de tela.
    await expect(cells(page, rows.text).nth(0).getByRole("img")).toHaveCount(3);
    await expect(
      cells(page, rows.text).nth(0).getByRole("img", { name: Mana.T, exact: true }),
    ).toBeVisible();
    await expect(
      cells(page, rows.cost).nth(1).getByRole("img", { name: Mana.U, exact: true }),
    ).toBeVisible();
  });

  test("no celular, as cartas que não cabem são alcançadas rolando só a tabela", async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, "no PC as quatro cabem");
    await enterAsNewPerson(page);
    await compare(page, "bolt", "solRing", "delver", "outpost");
    await expect(names(page)).toHaveCount(4);
    expect(await sideScroll(page)).toBe(0);
    await expect(page.getByText("Role para o lado para ver as 4 cartas.")).toBeVisible();

    await expect(names(page).nth(3)).not.toBeInViewport();
    await names(page).nth(3).scrollIntoViewIfNeeded();
    await expect(names(page).nth(3)).toBeInViewport({ ratio: 0.9 });
    // O título da linha acompanha a rolagem.
    await expect(row(page, rows.cost).getByRole("rowheader")).toBeInViewport({ ratio: 0.9 });
  });

  test("carta de duas faces mostra os dados das duas e a imagem do verso (REQ-CMP-03)", async ({
    page,
  }) => {
    await enterAsNewPerson(page);
    await compare(page, "delver", "bolt");

    for (const text of [
      "Delver of Secrets",
      "At the beginning",
      "Insectile Aberration",
      "Flying",
    ]) {
      await expect(cells(page, rows.text).nth(0)).toContainText(text);
    }
    await expect(cells(page, rows.type).nth(0)).toContainText("Human Wizard");
    await expect(cells(page, rows.type).nth(0)).toContainText("Human Insect");
    await expect(cells(page, rows.attributes).nth(0)).toContainText("1/1");
    await expect(cells(page, rows.attributes).nth(0)).toContainText("3/2");
    await expect(cells(page, rows.attributes).nth(1)).toHaveText(Comparison.none);

    const front = page.getByRole("img", { name: /^Delver/ });
    await expect(front).toHaveAttribute("src", /investigador/);
    // Só a carta de duas faces tem verso.
    await page.getByRole("button", { name: Collection.detail.showBack }).click();
    await expect(page.getByRole("img", { name: /^Verso de Delver/ })).toHaveAttribute(
      "src",
      /aberracao/,
    );
    await page.getByRole("button", { name: Collection.detail.enlarge }).first().click();
    await expect(page.getByRole("dialog", { name: Collection.detail.enlarged })).toBeVisible();
  });

  test("só a carta sem português avisa, e Ver em inglês muda todas (REQ-CMP-04)", async ({
    page,
  }) => {
    await enterAsNewPerson(page);
    await compare(page, "solRing", "delver");

    await expect(names(page).nth(0)).toHaveText("Anel Solar");
    await expect(cells(page, rows.type).nth(0)).toHaveText("Artefato");
    await expect(cells(page, rows.text).nth(0)).toContainText("Adicione");
    await expect(names(page).nth(1)).toContainText(Comparison.onlyEnglish);
    await expect(page.getByText(Comparison.onlyEnglish)).toHaveCount(1);

    await page.getByRole("button", { name: Comparison.seeEnglish }).click();
    await expect(names(page).nth(0)).toHaveText("Sol Ring");
    await expect(cells(page, rows.type).nth(0)).toHaveText("Artifact");
    await expect(cells(page, rows.text).nth(0)).toContainText("Add");
    await expect(cells(page, rows.text).nth(1)).toContainText("Flying");
    await expect(page.getByRole("img", { name: "Sol Ring" })).toHaveAttribute("src", /anel\.jpg/);
    // Em inglês não falta nada a avisar.
    await expect(page.getByText(Comparison.onlyEnglish)).toHaveCount(0);

    await page.getByRole("button", { name: Comparison.seePortuguese }).click();
    await expect(names(page).nth(0)).toHaveText("Anel Solar");
  });

  test("soma as cópias entre edições e só fala de decks se houver algum (REQ-CMP-03)", async ({
    page,
  }) => {
    const { email } = await enterAsNewPerson(page);
    await giveItems(email, [{ card: "bolt" }, { card: "boltClue", quantity: 2, language: "en" }]);
    await compare(page, "bolt", "solRing");
    await expect(cells(page, rows.owned)).toHaveText(["3 cópias", "Nenhuma cópia"]);
    await expect(row(page, rows.decks)).toHaveCount(0);

    await giveItems(email, [{ card: "solRing", decks: { "World Shaper": 1 } }]);
    await page.reload();
    await expect(cells(page, rows.owned)).toHaveText(["3 cópias", "1 cópia"]);
    await expect(cells(page, rows.decks)).toHaveText([Comparison.noDeck, "World Shaper: 1 cópia"]);
  });

  test("linha vazia em todas as cartas não aparece", async ({ page }) => {
    await enterAsNewPerson(page);
    await compare(page, "bolt", "outpost");
    await expect(row(page, rows.cost)).toBeVisible();
    await expect(row(page, rows.text)).toHaveCount(0);
    await expect(row(page, rows.attributes)).toHaveCount(0);
  });

  test("não oferece adicionar a um deck nem alterar a coleção (REQ-CMP-05)", async ({ page }) => {
    const { email } = await enterAsNewPerson(page);
    await giveItems(email, [{ card: "bolt", decks: { Vermelho: 1 } }]);
    await compare(page, "bolt", "delver");
    await expect(row(page, rows.decks)).toBeVisible();
    for (const name of [/deck/i, Collection.detail.edit, Collection.detail.remove]) {
      await expect(page.getByRole("main").getByRole("button", { name })).toHaveCount(0);
    }
  });

  test("endereço com carta que não existe mostra as outras e avisa", async ({ page }) => {
    await enterAsNewPerson(page);
    await page.goto(`/comparar?cartas=qualquer,${CARDS.bolt.id}`);
    await expect(heading(page)).toHaveText(Comparison.title);
    await expect(names(page)).toHaveText(["Raio"]);
    await expect(page.getByRole("status").filter({ hasText: "ficou de fora" })).toBeVisible();
  });
});

test.describe("montar a comparação (REQ-CMP-02)", () => {
  const add = (page: Page) => page.getByRole("button", { name: Comparison.add, exact: true });
  const dialog = (page: Page) => page.getByRole("dialog", { name: picker.title });
  const results = (page: Page) => dialog(page).getByRole("listitem");
  const search = (page: Page) => dialog(page).getByLabel(picker.search);
  const remove = (page: Page, name: string) =>
    page.getByRole("button", { name: `Retirar ${name}`, exact: true });
  const addressOf = (...keys: Key[]) =>
    `/comparar?cartas=${keys.map((key) => CARDS[key].id).join(",")}`;

  test("começa pelo detalhe da carta e acrescenta outra pelo nome em português", async ({
    page,
  }) => {
    const { email } = await enterAsNewPerson(page);
    await giveItems(email, [
      { card: "delver", language: "en" },
      { card: "solRing", language: "en" },
      { card: "bolt" },
      { card: "boltClue", language: "en" },
    ]);
    await page.reload();
    await page.getByRole("button", { name: /Delver/ }).click();
    await seeCard(page);
    await cardDetail(page).getByRole("button", { name: Collection.detail.compare }).click();
    await expect(page).toHaveURL(addressOf("delver"));
    await expect(names(page)).toHaveCount(1);

    await add(page).click();
    // Uma linha por carta, mesmo com duas edições do Raio na coleção.
    await expect(results(page)).toHaveCount(3);
    await expect(results(page).filter({ hasText: "Delver" }).getByRole("button")).toBeDisabled();
    await expect(results(page).filter({ hasText: "Delver" })).toContainText(picker.present);
    await search(page).fill("nada com este nome");
    await expect(dialog(page).getByText(picker.none)).toBeVisible();
    await search(page).fill("raio");
    await expect(results(page)).toHaveCount(1);
    await results(page).getByRole("button").click();

    await expect(dialog(page)).toHaveCount(0);
    await expect(names(page)).toHaveCount(2);
    await expect(names(page).nth(1)).toHaveText("Raio");
    await expect(names(page).nth(0)).toContainText("Delver");
  });

  test("retirar mantém as outras, recarregar mantém todas, e Voltar desfaz", async ({ page }) => {
    const { email } = await enterAsNewPerson(page);
    await giveItems(email, [{ card: "bolt" }, { card: "solRing" }, { card: "outpost" }]);
    await compare(page, "bolt", "solRing");
    await remove(page, "Raio").click();
    await expect(names(page)).toHaveText(["Anel Solar"]);
    await expect(page).toHaveURL(addressOf("solRing"));
    // O botão usado saiu da tela, e o foco não pode se perder.
    await expect(page.getByRole("main").locator(":focus")).toHaveCount(1);

    await add(page).click();
    await results(page).filter({ hasText: "Abandoned Outpost" }).getByRole("button").click();
    await expect(names(page)).toHaveCount(2);
    await expect(page).toHaveURL(addressOf("solRing", "outpost"));
    await page.reload();
    await expect(names(page).nth(0)).toHaveText("Anel Solar");
    await expect(names(page).nth(1)).toContainText("Abandoned Outpost");

    await page.goBack();
    await expect(names(page)).toHaveText(["Anel Solar"]);
    await page.goBack();
    await expect(names(page)).toHaveText(["Raio", "Anel Solar"]);
  });

  test("no máximo, não deixa adicionar, diz por quê e permite trocar", async ({
    page,
    isMobile,
  }) => {
    const { email } = await enterAsNewPerson(page);
    await giveItems(email, [{ card: "bolt" }, { card: "solRing" }, { card: "outpost" }]);
    const keys: Key[] = isMobile ? ["bolt", "delver"] : ["bolt", "delver", "solRing", "outpost"];
    const reason = isMobile ? Comparison.maxMobile : Comparison.maxDesktop;
    await compare(page, ...keys);
    await expect(names(page)).toHaveCount(keys.length);
    await expect(add(page)).toBeHidden();
    await expect(page.getByText(reason)).toBeVisible();

    await remove(page, "Delver of Secrets // Insectile Aberration").click();
    await expect(names(page)).toHaveCount(keys.length - 1);
    await expect(page.getByText(reason)).toBeHidden();
    await expect(add(page)).toBeVisible();
    if (isMobile) {
      await add(page).click();
      await results(page).filter({ hasText: "Anel Solar" }).getByRole("button").click();
      await expect(names(page)).toHaveText(["Raio", "Anel Solar"]);
      await expect(add(page)).toBeHidden();
    }
  });

  const source = (page: Page, name: string) =>
    dialog(page)
      .getByRole("group", { name: picker.source })
      .getByRole("button", { name, exact: true });

  test("em todas as cartas, acha e compara uma que não está na coleção (REQ-CMP-06)", async ({
    page,
  }) => {
    const { email } = await enterAsNewPerson(page);
    await giveItems(email, [{ card: "bolt" }]);
    await compare(page, "bolt");
    await add(page).click();
    await expect(source(page, picker.collection)).toHaveAttribute("aria-pressed", "true");
    await search(page).fill("anel solar");
    await expect(dialog(page).getByText(picker.none)).toBeVisible();

    // Trocar a origem mantém o que foi digitado.
    await source(page, picker.all).click();
    await expect(source(page, picker.all)).toHaveAttribute("aria-pressed", "true");
    await expect(search(page)).toHaveValue("anel solar");
    await expect(results(page)).toHaveCount(1);
    await search(page).fill("raio");
    await expect(results(page).filter({ hasText: "Raio" }).getByRole("button")).toBeDisabled();
    await search(page).fill("an");
    await expect(dialog(page).getByText(Search.hint)).toBeVisible();
    await expect(results(page)).toHaveCount(0);
    await search(page).fill("sol ring");
    await results(page).filter({ hasText: "Anel Solar" }).getByRole("button").click();

    await expect(names(page)).toHaveText(["Raio", "Anel Solar"]);
    await expect(cells(page, rows.owned)).toHaveText(["1 cópia", "Nenhuma cópia"]);

    // A origem escolhida vale para a próxima carta.
    await remove(page, "Anel Solar").click();
    await expect(names(page)).toHaveCount(1);
    await add(page).click();
    await expect(source(page, picker.all)).toHaveAttribute("aria-pressed", "true");
    await source(page, picker.collection).click();
    await expect(results(page)).toHaveCount(1);
  });

  test("com a coleção vazia, ainda dá para comparar qualquer carta (REQ-CMP-06)", async ({
    page,
  }) => {
    await enterAsNewPerson(page);
    await page.goto("/comparar");
    await add(page).click();
    await expect(dialog(page).getByText(Collection.empty)).toBeVisible();
    await source(page, picker.all).click();
    await expect(dialog(page).getByText(Collection.empty)).toHaveCount(0);
    await search(page).fill("delver");
    await results(page).getByRole("button").click();
    await expect(names(page).nth(0)).toContainText("Delver of Secrets");
    await expect(cells(page, rows.owned)).toHaveText(["Nenhuma cópia"]);
  });

  test("a busca em todas as cartas que falha diz o motivo", async ({ page }) => {
    await enterAsNewPerson(page);
    await page.goto("/comparar");
    await page.route("**/api/cartas?*", (route) =>
      route.fulfill({ status: 503, json: { code: "CARDS_NOT_READY" } }),
    );
    await add(page).click();
    await source(page, picker.all).click();
    await search(page).fill("raio");
    await expect(dialog(page).getByText(Collection.errors.CARDS_NOT_READY)).toBeVisible();
  });

  test("a comparação aberta pelo menu começa vazia, e a coleção vazia convida a cadastrar", async ({
    page,
  }) => {
    await enterAsNewPerson(page);
    await goToArea(page, Header.compare);
    await expect(heading(page)).toHaveText(Comparison.title);
    await expect(page.getByText(Comparison.empty)).toBeVisible();
    await expect(page.getByRole("table")).toHaveCount(0);

    await add(page).click();
    await expect(dialog(page).getByText(Collection.empty)).toBeVisible();
    await dialog(page).getByRole("link", { name: picker.register }).click();
    await expect(page).toHaveURL("/buscar");
  });

  test("filtra nas duas origens e compara com uma criatura que não possui (REQ-CMP-06)", async ({
    page,
  }) => {
    const { email } = await enterAsNewPerson(page);
    await giveItems(email, [{ card: "omnath" }, { card: "forest" }]);
    await compare(page, "omnath");
    await add(page).click();
    await expect(results(page)).toHaveCount(2);
    await dialog(page).getByRole("button", { name: "Filtros", exact: true }).click();
    const field = (name: string) => dialog(page).getByRole("combobox", { name, exact: true });
    await field(CardFilters.type).selectOption("creature");
    // Também em "Minha coleção"; a que já está na comparação não pode se repetir.
    await expect(results(page)).toHaveCount(1);
    await expect(results(page).getByRole("button")).toBeDisabled();

    await dialog(page).getByRole("button", { name: picker.all }).click();
    await expect(field(CardFilters.type)).toHaveValue("creature");
    await dialog(page).getByLabel(CardFilters.minCost).fill("3");
    await dialog(page).getByLabel(CardFilters.maxCost).fill("4");
    await expect(results(page).filter({ hasText: "Omnath" }).getByRole("button")).toBeDisabled();
    await results(page).filter({ hasText: "Twin-Hued Drake" }).getByRole("button").click();
    await expect(names(page)).toHaveCount(2);
    await expect(names(page).nth(1)).toContainText("Twin-Hued Drake");
    await expect(cells(page, rows.owned)).toHaveText(["1 cópia", "Nenhuma cópia"]);
  });

  test("se a coleção não vier, a busca avisa e deixa tentar de novo", async ({ page }) => {
    const { email } = await enterAsNewPerson(page);
    await giveItems(email, [{ card: "bolt" }]);
    await page.goto("/comparar");
    await page.route("**/api/colecao", (route) => route.fulfill({ status: 500, body: "{}" }));
    await add(page).click();
    await expect(dialog(page).getByText(Collection.errors.SEARCH_FAILED)).toBeVisible();
    await page.unroute("**/api/colecao");
    await dialog(page).getByRole("button", { name: Offline.retry }).click();
    await expect(results(page)).toHaveCount(1);

    // Fechar sem escolher volta ao botão que abriu a busca.
    await page.keyboard.press("Escape");
    await expect(dialog(page)).toHaveCount(0);
    await expect(add(page)).toBeFocused();
  });

  test("sem conexão, não deixa comparar nem trocar as cartas (P4)", async ({ page, context }) => {
    const { email } = await enterAsNewPerson(page);
    await giveItems(email, [{ card: "bolt" }]);
    await page.reload();
    await page.getByRole("button", { name: /Raio/ }).click();
    await seeCard(page);
    const button = cardDetail(page).getByRole("button", { name: Collection.detail.compare });
    await context.setOffline(true);
    await expect(button).toBeDisabled();
    await context.setOffline(false);
    await button.click();
    await expect(names(page)).toHaveText(["Raio"]);

    await context.setOffline(true);
    await expect(add(page)).toBeDisabled();
    await expect(remove(page, "Raio")).toBeDisabled();
    await expect(page.getByRole("main").getByText(Offline.requiresConnection)).toBeVisible();
  });
});
