import { readFileSync } from "node:fs";

import type { Locator, Page } from "@playwright/test";

import messages from "../../src/messages/pt-BR.json" with { type: "json" };
import {
  CARDS,
  deckOf,
  giveDeck,
  giveItems,
  IMAGE_HOST,
  itemsOf,
  SHOWCASE,
} from "../support/cards";

import { enterAsNewPerson, goToArea, heading, sideScroll } from "./account-steps";
import { APPEARANCES, expect, test } from "./fixtures";

const { CardFilters, Collection, Decks, Header, Mana, Offline, Search } = messages;
const { addCard, fields } = Collection;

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

const button = (scope: Page | Locator, name: string) =>
  scope.getByRole("button", { name, exact: true });
const nameField = (page: Page) => page.getByLabel(Search.name, { exact: true });
const results = (page: Page) =>
  page.getByRole("list", { name: Search.results }).getByRole("listitem");
const result = (page: Page, name: RegExp) => results(page).getByRole("button", { name });
const dialog = (page: Page) => page.getByRole("dialog").last();
const status = (page: Page, text: string | RegExp) =>
  page.getByRole("status").filter({ hasText: text });
/** Edição, tipo ou subtipo. */
const choice = (page: Page, name: string) => page.getByRole("combobox", { name, exact: true });
const suggestions = (page: Page) => page.getByRole("listbox").getByRole("option");

/** Entra com uma conta nova e abre Buscar. */
async function enterSearch(page: Page, items: Parameters<typeof giveItems>[1] = [], query = "") {
  const person = await enterAsNewPerson(page);
  await giveItems(person.email, items);
  await page.goto(`/buscar${query}`);
  await expect(heading(page)).toHaveText(Search.title);
  return person;
}

/** No celular os filtros ficam recolhidos. */
async function openFilters(page: Page) {
  const toggle = page.getByRole("button", { name: /^Filtros/ });
  if (await toggle.isVisible()) await toggle.click();
  await expect(button(page, CardFilters.clear)).toBeVisible();
}

async function open(page: Page, search: string, name: RegExp) {
  await nameField(page).fill(search);
  await result(page, name).click();
  await expect(dialog(page)).toBeVisible();
}

/** Abre uma carta e vai ao cadastro dela. */
async function choose(page: Page, search: string, name: RegExp, edition?: string) {
  await open(page, search, name);
  await button(dialog(page), Search.card.add).click();
  if (edition) await dialog(page).getByRole("button", { name: edition }).click();
  await expect(page.getByLabel(fields.quantity)).toBeVisible();
}
const submit = (page: Page) => button(page, addCard.submit);
const chosenLocation = (page: Page) =>
  page.getByLabel(fields.location, { exact: true }).locator("option:checked");

/** Atrasa as respostas de uma rota, como em uma rede lenta. */
const slow = (page: Page, url: string | RegExp) =>
  page.route(url, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 700));
    await route.continue();
  });

test.describe("buscar pelo nome em todas as cartas (REQ-BUS-01 e 06)", () => {
  test("cada carta aparece uma vez, com o que a pessoa tem dela (CA-BUS-04)", async ({ page }) => {
    await enterSearch(page, [{ card: "bolt", quantity: 2, decks: { Krenko: 1 } }]);
    await expect(nameField(page)).toBeFocused();
    await expect(page.getByText(Search.hint)).toBeVisible();

    // Duas edições da mesma carta, e um só resultado.
    await nameField(page).fill("lightning");
    await expect(results(page)).toHaveCount(1);
    await expect(results(page)).toContainText("Lightning Bolt");
    await expect(results(page)).toContainText("2 na coleção · 1 em Krenko");
    await expect(status(page, "1 carta")).toBeVisible();

    await nameField(page).fill("anel");
    await expect(result(page, /Anel Solar/)).toBeVisible();
    await expect(results(page)).not.toContainText("na coleção");
  });

  test("nome em outro idioma acha a carta, mostrada só em inglês (P12)", async ({ page }) => {
    await enterSearch(page);
    await nameField(page).fill("rayo");
    await expect(results(page).getByRole("button")).toHaveAccessibleName("Lightning Bolt");
    await nameField(page).fill("raio");
    await expect(results(page).getByRole("button")).toHaveAccessibleName("Raio Lightning Bolt");
  });

  test("com menos de 3 letras e sem filtro, pede um dos dois e não busca", async ({ page }) => {
    await enterSearch(page);
    let searches = 0;
    page.on("request", (request) => {
      if (request.url().includes("/api/cartas?")) searches++;
    });
    await nameField(page).fill("ra");
    await expect(page.getByText(Search.hint)).toBeVisible();
    await page.waitForTimeout(600);
    expect(searches).toBe(0);
    await nameField(page).fill("nada com este nome");
    await expect(status(page, "Nenhuma carta atende a essa busca.")).toBeVisible();
  });

  test("com um filtro, um nome com menos de 3 letras não busca e diz o que fazer", async ({
    page,
  }) => {
    await enterSearch(page);
    await page.goto("/buscar?edicao=flt&tipo=creature");
    await expect(results(page).first()).toBeVisible();
    const found = await results(page).count();
    let searches = 0;
    page.on("request", (request) => {
      if (request.url().includes("/api/cartas?")) searches++;
    });

    await nameField(page).fill("mo");
    await expect(status(page, Search.shortName)).toBeVisible();
    await expect(results(page)).toHaveCount(0);
    await page.waitForTimeout(600);
    expect(searches).toBe(0);

    await nameField(page).fill("mos");
    await expect(results(page)).toHaveCount(1);
    await nameField(page).fill("");
    await expect(results(page)).toHaveCount(found);
  });

  test("mostrar mais acrescenta cartas e mantém o foco; recarregar e voltar mantêm a busca", async ({
    page,
  }) => {
    await enterSearch(page);
    await nameField(page).fill("vitrine");
    await expect(status(page, `${SHOWCASE} cartas`)).toBeVisible();
    await expect(results(page)).toHaveCount(60);
    const more = button(page, Search.more);

    // Se a página seguinte falhar, as cartas continuam, e o botão tenta de novo.
    await page.route("**/api/cartas?*pagina=2*", (route) => route.abort());
    await more.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByText(Collection.errors.SEARCH_FAILED)).toBeVisible();
    await expect(more).toBeFocused();
    await page.unroute("**/api/cartas?*pagina=2*");
    await page.keyboard.press("Enter");

    await expect(results(page)).toHaveCount(SHOWCASE);
    await expect(more).toHaveCount(0);
    // O botão saiu da tela: o foco segue na primeira das cartas novas.
    await expect(result(page, /Vitrine 61/)).toBeFocused();
    await expect(results(page).last()).toContainText("Vitrine 70");

    await expect(page).toHaveURL("/buscar?nome=vitrine");
    await page.reload();
    await expect(results(page)).toHaveCount(60);
    await goToArea(page, Header.decks);
    await page.goBack();
    await expect(nameField(page)).toHaveValue("vitrine");
    await expect(results(page)).toHaveCount(60);
  });

  test("os resultados mostram a foto e, sem imagem, continuam com o nome", async ({ page }) => {
    await enterSearch(page);
    await nameField(page).fill("anel");
    const photo = results(page).locator("img");
    await expect(photo).toHaveAttribute("src", `${IMAGE_HOST}/normal/anel-pt.jpg`);
    await expect
      .poll(() => photo.evaluate((element: HTMLImageElement) => element.naturalWidth))
      .toBeGreaterThan(0);

    await nameField(page).fill("outpost");
    await expect(results(page)).toContainText("Abandoned Outpost");
    await expect(results(page).locator("img")).toHaveCount(0);
  });

  test("passar o mouse na foto a amplia ao lado, sem cobrir o nome (REQ-COL-01)", async ({
    page,
  }) => {
    await enterSearch(page, [{ card: "bolt" }, { card: "solRing" }]);
    const enlarged = page.locator("[data-enlarged]");
    for (const width of [1024, 1440]) {
      // Janela baixa: a ampliação não caberia abaixo da foto.
      await page.setViewportSize({ width, height: 520 });
      for (const query of ["?nome=vitrine", "?origem=colecao"]) {
        await page.goto(`/buscar${query}`);
        // As duas pontas de uma fileira: de um lado só cabe à esquerda, do outro, à direita.
        for (const item of [results(page).first(), results(page).nth(1), results(page).last()]) {
          await item.scrollIntoViewIfNeeded();
          await item.locator("img").hover();
          await expect(enlarged).toHaveCount(1);
          await expect(enlarged).toBeInViewport({ ratio: 0.99 });
          const [pocket, large] = [(await item.boundingBox())!, (await enlarged.boundingBox())!];
          expect(large.width).toBeGreaterThan(pocket.width);
          expect(large.x >= pocket.x + pocket.width || large.x + large.width <= pocket.x).toBe(
            true,
          );
          await page.mouse.move(0, 0);
          await expect(enlarged).toHaveCount(0);
        }
      }
    }
    // No toque, a foto faz parte do botão que abre a carta.
    await results(page)
      .first()
      .locator("img")
      .dispatchEvent("pointerover", { pointerType: "touch" });
    await expect(enlarged).toHaveCount(0);
  });

  test("avisa que a base de cartas está sendo preparada", async ({ page }) => {
    await enterSearch(page);
    await page.route("**/api/cartas?*", (route) =>
      route.fulfill({ status: 503, json: { code: "CARDS_NOT_READY" } }),
    );
    await nameField(page).fill("raio");
    await expect(page.getByText(Collection.errors.CARDS_NOT_READY)).toBeVisible();
  });

  test("cabe em 360 px e em 1.440 px, nos dois temas", async ({ page }) => {
    await enterSearch(page, [{ card: "bolt", decks: { "Um deck de nome comprido": 1 } }]);
    for (const { scheme, background } of APPEARANCES) {
      await page.emulateMedia({ colorScheme: scheme });
      for (const width of [360, 1440]) {
        await page.setViewportSize({ width, height: 800 });
        for (const query of ["?nome=raio", "?origem=colecao", "?nome=vitrine&tipo=land"]) {
          await page.goto(`/buscar${query}`);
          await expect(page.locator("body")).toHaveCSS("background-color", background);
          await expect(status(page, /carta/).first()).toBeVisible();
          await openFilters(page);
          expect(await sideScroll(page), `${query}, ${width}`).toBe(0);
        }
      }
      await page.setViewportSize({ width: 360, height: 800 });
      await page.goto("/buscar");
      await open(page, "raio", /Raio/);
      expect(await sideScroll(page), "carta").toBe(0);
    }
  });
});

test.describe("filtros (REQ-BUS-02)", () => {
  test("no PC ficam ao lado e à vista ao rolar; no celular, atrás de um botão que os conta", async ({
    page,
    isMobile,
  }) => {
    await enterSearch(page, [], "?nome=vitrine");
    await expect(results(page)).toHaveCount(60);
    const toggle = page.getByRole("button", { name: /^Filtros/ });
    const type = choice(page, CardFilters.type);
    if (isMobile) {
      await expect(type).toBeHidden();
      await expect(toggle).toHaveText("Filtros");
      await toggle.click();
      await type.selectOption("creature");
      await expect(toggle).toHaveText("Filtros: 1 ativo");
      await button(page, CardFilters.rarities.rare).click();
      await expect(toggle).toHaveText("Filtros: 2 ativos");
      await toggle.click();
      await expect(type).toBeHidden();
      return;
    }
    await expect(toggle).toBeHidden();
    const [side, list] = [
      (await type.boundingBox())!,
      (await results(page).first().boundingBox())!,
    ];
    expect(side.x + side.width).toBeLessThan(list.x);
    await results(page).last().scrollIntoViewIfNeeded();
    await expect(type).toBeInViewport();
  });

  test("edição, cor e raridade juntas trazem só o que atende às três (CA-BUS-01)", async ({
    page,
  }) => {
    await enterSearch(page);
    await openFilters(page);
    await choice(page, CardFilters.set).click();
    await choice(page, CardFilters.set).fill("dos filtros");
    await suggestions(page).filter({ hasText: "Edição dos filtros" }).click();
    await expect(results(page)).toHaveCount(4);
    await button(page, Mana.R).click();
    await expect(results(page)).toHaveCount(2);
    await button(page, CardFilters.rarities.rare).click();
    await expect(results(page)).toHaveCount(1);
    await expect(results(page)).toContainText("Dragonete da Brasa");
    await expect(page).toHaveURL("/buscar?edicao=flt&cores=R&raridade=rare");

    // Raridade e edição valem para a mesma impressão: o Raio só é raro na outra.
    await page.goto("/buscar?edicao=2x2&raridade=rare");
    await expect(status(page, "Nenhuma carta atende a essa busca.")).toBeVisible();
    await page.goto("/buscar?edicao=clu&raridade=rare");
    await expect(results(page)).toHaveCount(1);
    await openFilters(page);
    // O endereço só traz o código; a tela mostra o nome.
    await expect(choice(page, CardFilters.set)).toHaveValue("Ravnica: Clue Edition");
  });

  test("cor da carta e identidade dão resultados diferentes, e Incolor não combina", async ({
    page,
  }) => {
    await enterSearch(page, [], "?edicao=flt");
    await openFilters(page);
    await expect(results(page)).toHaveCount(4);
    const [red, green, colorless] = [Mana.R, Mana.G, Mana.C].map((name) => button(page, name));

    await red!.click();
    await expect(results(page)).toHaveCount(2);
    await expect(results(page).filter({ hasText: "Furnace Golem" })).toHaveCount(0);
    await button(page, CardFilters.modes.identity).click();
    await expect(results(page)).toHaveCount(2);
    await expect(result(page, /Furnace Golem/)).toBeVisible();
    await green!.click();
    await expect(results(page)).toHaveCount(4);
    await expect(page.getByText(/um deck com vermelho e verde/)).toBeVisible();
    await button(page, CardFilters.modes.color).click();
    await expect(results(page)).toHaveCount(1);
    await expect(results(page)).toContainText("Twin-Hued Drake");

    await colorless!.click();
    await expect(red!).toHaveAttribute("aria-pressed", "false");
    await expect(green!).toHaveAttribute("aria-pressed", "false");
    await expect(results(page)).toHaveCount(1);
    await expect(results(page)).toContainText("Furnace Golem");
    await red!.click();
    await expect(colorless!).toHaveAttribute("aria-pressed", "false");
  });

  test("o subtipo se escolhe em português ou em inglês, só com o teclado", async ({ page }) => {
    await enterSearch(page);
    await openFilters(page);
    const subtype = choice(page, CardFilters.subtype);
    const drakes = async () => {
      // Uma delas nunca foi impressa em português.
      await expect(results(page)).toHaveCount(2);
      await expect(result(page, /Twin-Hued Drake/)).toBeVisible();
      await expect(subtype).toHaveValue("Dragão");
    };
    await subtype.focus();
    await page.keyboard.type("dragao");
    await expect(status(page, "1 sugestão")).toHaveCount(1);
    await expect(suggestions(page).and(page.locator("[aria-selected=true]"))).toHaveText(/Dragão/);
    await page.keyboard.press("Enter");
    await drakes();
    await expect(subtype).toBeFocused();
    await expect(page).toHaveURL("/buscar?subtipo=Dragon");

    await button(page, CardFilters.clear).click();
    await expect(subtype).toHaveValue("");
    // Sair do campo com o nome inteiro também escolhe.
    await subtype.fill("Dragon");
    await page.keyboard.press("Tab");
    await drakes();

    // Um texto fora da lista não vira filtro: volta o que estava escolhido.
    await subtype.fill("Dragonete");
    await expect(page.getByText(messages.Suggestions.none)).toBeVisible();
    await page.keyboard.press("Tab");
    await drakes();
    // Esc fecha a lista sem mudar nada, e apagar tira o filtro.
    await subtype.click();
    await expect(suggestions(page).first()).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(suggestions(page).locator("visible=true")).toHaveCount(0);
    await subtype.fill("");
    await expect(page.getByText(Search.hint)).toBeVisible();
  });

  test("custo com mínimo e máximo, e o erro quando se invertem", async ({ page }) => {
    await enterSearch(page, [], "?edicao=flt");
    await openFilters(page);
    const [min, max] = [CardFilters.minCost, CardFilters.maxCost].map((name) =>
      page.getByLabel(name),
    );
    await min!.fill("4");
    await expect(results(page)).toHaveCount(3);
    await max!.fill("6");
    await expect(results(page)).toHaveCount(2);
    await max!.fill("2");
    await expect(max!).toHaveAccessibleDescription(CardFilters.costError);
    await expect(status(page, Search.fixCost)).toBeVisible();
    await expect(results(page)).toHaveCount(0);
    await min!.fill("");
    await expect(max!).toHaveAccessibleDescription("");
    await expect(results(page)).toHaveCount(1);
    await expect(results(page)).toContainText("Moss Bear");
  });

  test("Limpar tira todos os filtros, mantém o nome e não perde o foco", async ({ page }) => {
    await enterSearch(page, [], "?nome=drake&tipo=creature&raridade=mythic&custo-max=5");
    await openFilters(page);
    await expect(results(page)).toHaveCount(1);
    const clear = button(page, CardFilters.clear);
    await clear.click();
    await expect(results(page)).toHaveCount(2);
    await expect(nameField(page)).toHaveValue("drake");
    await expect(clear).toBeFocused();
    await expect(clear).toHaveAttribute("aria-disabled", "true");
    await expect(page).toHaveURL("/buscar?nome=drake");
  });

  test("filtro em preparação é avisado, e a busca pelo nome continua", async ({ page }) => {
    await enterSearch(page);
    await page.route("**/api/cartas?*custo-max*", (route) =>
      route.fulfill({ status: 503, json: { code: "FILTERS_NOT_READY" } }),
    );
    await openFilters(page);
    await page.getByLabel(CardFilters.maxCost).fill("2");
    await expect(page.getByText(Collection.errors.FILTERS_NOT_READY)).toBeVisible();
    await page.getByLabel(CardFilters.maxCost).fill("");
    await nameField(page).fill("raio");
    await expect(results(page)).toHaveCount(1);
  });

  test("se a lista de edições não vier, avisa, e voltar ao campo tenta de novo", async ({
    page,
  }) => {
    await enterSearch(page);
    await openFilters(page);
    await page.route("**/api/cartas/filtros", (route) => route.abort());
    const set = choice(page, CardFilters.set);
    await set.click();
    await expect(set).toHaveAccessibleDescription(Collection.errors.SEARCH_FAILED);
    await page.unroute("**/api/cartas/filtros");
    await nameField(page).click();
    await set.click();
    await expect(suggestions(page).first()).toBeVisible();
    await expect(set).toHaveAccessibleDescription("");
  });
});

test.describe("só na minha coleção (REQ-BUS-04, CA-BUS-03)", () => {
  const items = [
    { card: "mossBear", quantity: 2, finish: "foil", location: "Caixa azul", decks: { Verde: 1 } },
    { card: "mossBear", condition: "SP", decks: { Verde: 1 } },
    { card: "dragon" },
    { card: "forest" },
  ] as const satisfies Parameters<typeof giveItems>[1];

  test("traz só as cartas que a pessoa tem, com os dados das cópias, e trocar mantém a busca", async ({
    page,
  }) => {
    await enterSearch(page, [...items], "?edicao=flt&tipo=creature");
    await openFilters(page);
    await expect(results(page)).toHaveCount(4);
    await button(page, Search.collection).click();
    await expect(results(page)).toHaveCount(2);
    await expect(choice(page, CardFilters.set)).toHaveValue("Edição dos filtros");
    await button(page, Mana.G).click();
    await expect(results(page)).toHaveCount(1);
    await expect(status(page, "1 carta, 3 cópias")).toBeVisible();
    for (const text of ["Moss Bear", "3 cópias, Normal e Foil", "Caixa azul", "2 em Verde"]) {
      await expect(results(page)).toContainText(text);
    }
    await expect(page).toHaveURL("/buscar?origem=colecao&edicao=flt&tipo=creature&cores=G");

    await nameField(page).fill("bear");
    await button(page, Search.all).click();
    await expect(results(page)).toHaveCount(1);
    await expect(nameField(page)).toHaveValue("bear");
    await expect(results(page)).toContainText("3 na coleção · 2 em Verde");

    // Sem filtro, a coleção inteira, e uma carta que a pessoa não tem não aparece.
    await page.goto("/buscar?origem=colecao");
    await expect(results(page)).toHaveCount(3);
    await nameField(page).fill("anel");
    await expect(status(page, "Nenhuma carta da sua coleção atende a essa busca.")).toBeVisible();
  });

  test("os filtros oferecem só o que há na coleção", async ({ page }) => {
    await enterSearch(page, [...items], "?origem=colecao");
    await openFilters(page);
    await choice(page, CardFilters.subtype).click();
    await expect(suggestions(page).locator("visible=true")).toHaveText([
      "Bear",
      /^Dragão\s*Dragon$/,
      "Forest",
    ]);
    await suggestions(page).filter({ hasText: "Dragão" }).click();
    await expect(results(page)).toHaveCount(1);
    await expect(results(page)).toContainText("Ember Drake");
  });

  test("tocar abre o detalhe, em que se edita, e fechar volta à busca", async ({ page }) => {
    const { email } = await enterSearch(page, [...items], "?origem=colecao");
    await result(page, /Ember Drake/).click();
    const { detail } = Collection;
    for (const name of [detail.addToDeck, detail.compare]) {
      await expect(button(dialog(page), name)).toBeVisible();
    }
    await button(dialog(page), detail.edit).click();
    await page.getByLabel(fields.quantity).fill("4");
    // Sair com uma mudança não salva pergunta antes.
    await page.keyboard.press("Escape");
    await button(dialog(page), detail.keepEditing).click();
    await button(dialog(page), detail.save).click();
    await expect(button(dialog(page), detail.edit)).toBeVisible();
    await button(dialog(page), Search.back).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(result(page, /Ember Drake/)).toBeFocused();
    await expect(result(page, /Ember Drake/)).toContainText("4 cópias");
    expect((await itemsOf(email)).map(({ quantity }) => quantity)).toContain(4);

    // Com vários itens, a pessoa escolhe qual, e a aba leva ao local dele.
    await result(page, /Moss Bear/).click();
    await dialog(page)
      .getByRole("button", { name: /Caixa azul/ })
      .click();
    await dialog(page)
      .getByRole("button", { name: "Caixa azul: ver as cartas deste local" })
      .click();
    await expect(page).toHaveURL(/\/colecao\?local=/);
    await expect(page.getByRole("tab", { name: "Caixa azul", selected: true })).toBeVisible();
  });

  test("a coleção vazia convida a buscar em todas", async ({ page }) => {
    await enterSearch(page, [], "?origem=colecao");
    await expect(page.getByText(Collection.empty)).toBeVisible();
    await button(page, Search.searchAll).click();
    await expect(button(page, Search.all)).toHaveAttribute("aria-pressed", "true");
    await expect(nameField(page)).toBeFocused();
  });
});

test.describe("cadastrar pela busca (REQ-BUS-03 e REQ-COL-01)", () => {
  test("a janela mostra a carta e o que a pessoa tem, e Comparar leva à comparação", async ({
    page,
  }) => {
    await enterSearch(page, [{ card: "solRing", quantity: 2, decks: { Krenko: 1 } }]);
    await open(page, "anel", /Anel Solar/);
    const card = dialog(page);
    await expect(card.getByRole("img", { name: "Anel Solar" })).toBeVisible();
    await expect(card.getByRole("heading", { name: "Anel Solar" })).toBeVisible();
    for (const text of ["Artefato", /Adicione/, "Você tem 2", "Krenko: 1 cópia"]) {
      await expect(card.getByText(text)).toBeVisible();
    }
    await expect(card.getByRole("img", { name: "1", exact: true })).toBeVisible();
    await expect(button(card, Search.card.add)).toBeFocused();
    await expect(button(card, Search.card.addToDeck)).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(result(page, /Anel Solar/)).toBeFocused();
    await result(page, /Anel Solar/).click();
    await button(card, Search.card.compare).click();
    await expect(page).toHaveURL(/\/comparar\?cartas=/);
    await expect(page.getByRole("columnheader")).toHaveText(["Anel Solar"]);
  });

  test("uma carta de dupla face mostra o texto de cada face e o verso", async ({ page }) => {
    await enterSearch(page);
    await open(page, "delver", /Delver/);
    const card = dialog(page);
    await expect(card.getByText("Você não tem")).toBeVisible();
    await expect(card.getByRole("heading", { name: "Insectile Aberration" })).toHaveCount(2);
    await button(card, Collection.detail.showBack).click();
    await expect(card.getByRole("img", { name: /^Verso de/ })).toBeVisible();
  });

  test("em sequência: cria um local, volta ao nome e mantém os dados para a próxima", async ({
    page,
  }) => {
    const person = await enterAsNewPerson(page);
    await page.getByRole("link", { name: Collection.add }).click();
    await expect(page).toHaveURL("/buscar");
    await expect(nameField(page)).toBeFocused();

    await choose(page, "rai", /Raio/, "Double Masters 2022");
    await expect(page.getByLabel(fields.finish).getByRole("option")).toHaveText([
      Collection.finishes.nonfoil,
      Collection.finishes.foil,
    ]);
    await expect(page.getByLabel(fields.condition)).toHaveValue("NM");
    await expect(page.getByLabel(fields.language)).toHaveValue("pt");
    await page.getByLabel(fields.quantity).fill("3");
    await page.getByLabel(fields.finish).selectOption("foil");
    await page.getByLabel(fields.condition).selectOption("SP");
    await page.getByLabel(fields.location, { exact: true }).selectOption({
      label: fields.newLocation,
    });
    await page.getByLabel(fields.newLocationName).fill("Pasta azul");
    await button(page, fields.createLocation).click();
    await expect(chosenLocation(page)).toHaveText("Pasta azul");
    await submit(page).click();

    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(status(page, "Raio adicionada: agora há 3 cópias iguais")).toBeVisible();
    await expect(result(page, /Raio/)).toContainText("3 na coleção");
    // O nome anterior fica selecionado: digitar já o substitui.
    await expect(nameField(page)).toBeFocused();
    await page.keyboard.type("sol r");
    await expect(nameField(page)).toHaveValue("sol r");
    await expect(status(page, "Raio adicionada")).toHaveCount(0);

    // Uma só edição: vai direto aos dados da cópia.
    await choose(page, "sol r", /Anel Solar/);
    await expect(page.getByLabel(fields.quantity)).toHaveValue("1");
    await expect(page.getByLabel(fields.finish)).toHaveValue("nonfoil");
    await expect(page.getByLabel(fields.condition)).toHaveValue("SP");
    await expect(page.getByLabel(fields.language)).toHaveValue("pt");
    await expect(chosenLocation(page)).toHaveText("Pasta azul");
    await submit(page).click();
    await expect(status(page, "Anel Solar adicionada")).toBeVisible();
    expect(await itemsOf(person.email)).toMatchObject([
      { quantity: 3, finish: "foil", condition: "SP", language: "pt" },
      { quantity: 1, finish: "nonfoil", condition: "SP", language: "pt" },
    ]);

    // A outra origem já traz as duas.
    await nameField(page).fill("");
    await button(page, Search.collection).click();
    await expect(results(page)).toHaveCount(2);
  });

  test("salvar duas seguidas e já trocar de origem não perde a segunda", async ({ page }) => {
    await enterSearch(page);
    // A atualização da página demora, e a pessoa não espera por ela. Mudar o endereço nesse meio a
    // cancelaria.
    await page.route(/buscar\?.*_rsc/, async (route) => {
      const response = await route.fetch().catch(() => null);
      await new Promise((resolve) => setTimeout(resolve, 600));
      if (response) await route.fulfill({ response }).catch(() => undefined);
    });
    for (const [text, name] of [
      ["drake", /Ember Drake/],
      ["anel", /Anel Solar/],
    ] as const) {
      await choose(page, text, name);
      await submit(page).click();
      await expect(status(page, "adicionada")).toBeVisible();
    }
    await nameField(page).fill("");
    await button(page, Search.collection).click();
    await expect(results(page)).toHaveCount(2);
    await expect(page).toHaveURL("/buscar?origem=colecao");
  });

  test("com uma edição no filtro, ela já vem escolhida e pode ser trocada", async ({ page }) => {
    const { email } = await enterSearch(page, [], "?edicao=clu");
    await choose(page, "", /Lightning Bolt/);
    await expect(dialog(page).getByText("Ravnica: Clue Edition CLU #141")).toBeVisible();
    await button(dialog(page), addCard.otherPrinting).click();
    await dialog(page).getByRole("button", { name: "Double Masters 2022" }).click();
    await expect(dialog(page).getByText("Double Masters 2022 2X2 #117")).toBeVisible();
    await button(dialog(page), addCard.otherPrinting).click();
    await dialog(page).getByRole("button", { name: "Ravnica: Clue Edition" }).click();
    await submit(page).click();
    await expect(status(page, "Raio adicionada")).toBeVisible();
    expect(await itemsOf(email)).toMatchObject([{ cardId: CARDS.boltClue.id, finish: "nonfoil" }]);
  });

  test("Voltar vai do cadastro à carta e dela à busca", async ({ page }) => {
    await enterSearch(page);
    await choose(page, "anel", /Anel Solar/);
    await button(dialog(page), Search.card.backToCard).click();
    await expect(button(dialog(page), Search.card.add)).toBeVisible();
    await button(dialog(page), Search.back).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(results(page)).toHaveCount(1);
  });

  test("dois toques seguidos em Adicionar gravam uma vez", async ({ page }) => {
    const { email } = await enterSearch(page);
    await slow(page, "**/api/colecao/itens");
    let sent = 0;
    page.on("request", (request) => {
      if (request.url().endsWith("/api/colecao/itens")) sent++;
    });
    await choose(page, "anel", /Anel Solar/);
    await submit(page).dblclick();
    await expect(status(page, "Anel Solar adicionada")).toBeVisible();
    expect(sent).toBe(1);
    expect(await itemsOf(email)).toMatchObject([{ quantity: 1 }]);
  });

  test("se salvar falhar, diz o que houve e mantém o que foi preenchido", async ({ page }) => {
    const { email } = await enterSearch(page);
    await choose(page, "anel", /Anel Solar/);
    await page.getByLabel(fields.quantity).fill("3");
    await page.getByLabel(fields.condition).selectOption("HP");
    await page.route("**/api/colecao/itens", (route) => route.abort());
    await submit(page).click();
    await expect(dialog(page).getByText(Collection.errors.SAVE_FAILED)).toBeVisible();
    await expect(page.getByLabel(fields.quantity)).toHaveValue("3");
    await expect(page.getByLabel(fields.condition)).toHaveValue("HP");
    await page.unroute("**/api/colecao/itens");
    await submit(page).click();
    await expect(status(page, "Anel Solar adicionada")).toBeVisible();
    expect(await itemsOf(email)).toMatchObject([{ quantity: 3, condition: "HP" }]);
  });

  test("se as edições ou os dados não vierem, avisa, e outra carta abre sem o erro", async ({
    page,
  }) => {
    await enterSearch(page);
    await page.route("**/impressoes", (route) => route.fulfill({ status: 500, body: "{}" }));
    await page.route(/api\/cartas\/[^/]+\?/, (route) => route.abort());
    await open(page, "raio", /Raio/);
    await expect(dialog(page).getByText(Collection.errors.SEARCH_FAILED)).toBeVisible();
    await button(dialog(page), Search.card.add).click();
    await expect(dialog(page).getByText(Collection.errors.SEARCH_FAILED)).toBeVisible();
    await page.unroute("**/impressoes");
    await page.unroute(/api\/cartas\/[^/]+\?/);
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    await choose(page, "anel", /Anel Solar/);
    await expect(dialog(page).getByText(Collection.errors.SEARCH_FAILED)).toHaveCount(0);
  });

  test("edição que só existe em idioma raro já vem com ele escolhido", async ({ page }) => {
    const { email } = await enterSearch(page);
    await choose(page, "elesh", /Elesh Norn/);
    await expect(page.getByLabel(fields.language).locator("option:checked")).toHaveText(
      Collection.languages.ph,
    );
    await submit(page).click();
    await expect(status(page, "Elesh Norn")).toBeVisible();
    expect(await itemsOf(email)).toMatchObject([{ language: "ph" }]);
    await choose(page, "anel", /Anel Solar/);
    await expect(page.getByLabel(fields.language)).toHaveValue("pt");
  });

  test("criar o local não desfaz o que mudou durante a espera", async ({ page }) => {
    await enterSearch(page);
    await slow(page, "**/api/locais");
    await choose(page, "anel", /Anel Solar/);
    await page.getByLabel(fields.location, { exact: true }).selectOption({
      label: fields.newLocation,
    });
    await page.getByLabel(fields.newLocationName).fill("Caixa");
    await button(page, fields.createLocation).click();
    await page.getByLabel(fields.condition).selectOption("SP");
    await expect(chosenLocation(page)).toHaveText("Caixa");
    await expect(page.getByLabel(fields.condition)).toHaveValue("SP");
  });

  test("local não criado e quantidade inválida impedem salvar e dizem o que fazer", async ({
    page,
  }) => {
    const { email } = await enterSearch(page);
    await choose(page, "anel", /Anel Solar/);
    await page.getByLabel(fields.location, { exact: true }).selectOption({
      label: fields.newLocation,
    });
    const name = page.getByLabel(fields.newLocationName);
    await name.fill("Caixa");
    await submit(page).click();
    await expect(name).toHaveAccessibleDescription(fields.pendingLocation);
    await button(page, fields.cancelLocation).click();
    for (const quantity of ["0", "", "10000"]) {
      await page.getByLabel(fields.quantity).fill(quantity);
      await submit(page).click();
      await expect(page.getByText(fields.quantityError)).toBeVisible();
    }
    expect(await itemsOf(email)).toEqual([]);
    await page.getByLabel(fields.quantity).fill("2");
    await submit(page).click();
    await expect(status(page, "Anel Solar adicionada")).toBeVisible();
  });

  test("sem conexão, não deixa adicionar e diz o motivo", async ({ page, context }) => {
    await enterSearch(page);
    await choose(page, "anel", /Anel Solar/);
    await expect(submit(page)).toBeEnabled();
    await context.setOffline(true);
    await expect(submit(page)).toBeDisabled();
    await expect(dialog(page).getByText(Offline.requiresConnection).first()).toBeVisible();
  });

  test("o endereço antigo de Adicionar carta leva a Buscar", async ({ page }) => {
    await enterAsNewPerson(page);
    await page.goto("/colecao/adicionar");
    await expect(page).toHaveURL("/buscar");
    await expect(nameField(page)).toBeFocused();
  });
});

test.describe("adicionar a um deck pela busca (REQ-BUS-03, CA-BUS-02)", () => {
  const addToDeck = async (page: Page) => {
    await button(dialog(page), Search.card.addToDeck).click();
    await expect(page.getByLabel(Decks.addToDeck.deck, { exact: true })).toBeVisible();
  };

  test("uma carta que não tem entra como fora da coleção, que não muda", async ({ page }) => {
    const { email } = await enterSearch(page);
    await giveDeck(email, { name: "Krenko", cards: [] });
    await open(page, "raio", /Raio/);
    await addToDeck(page);
    await expect(page.getByLabel(Decks.picker.alsoCollect)).not.toBeChecked();
    await page.getByLabel(fields.quantity).fill("2");
    await button(page, Decks.addToDeck.submit).click();

    await expect(status(page, "Raio adicionada a Krenko.")).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(nameField(page)).toBeFocused();
    await expect(result(page, /Raio/)).toContainText("2 em Krenko");
    expect(await itemsOf(email)).toEqual([]);
    expect((await deckOf(email, "Krenko")).outside).toMatchObject([{ quantity: 2, board: "main" }]);
  });

  test("com cópias livres, o deck usa as da coleção", async ({ page }) => {
    const { email } = await enterSearch(page, [{ card: "bolt", quantity: 1 }]);
    await giveDeck(email, { name: "Krenko", cards: [] });
    await open(page, "raio", /Raio/);
    await addToDeck(page);
    await page.getByLabel(fields.quantity).fill("3");
    await button(page, Decks.addToDeck.submit).click();
    await expect(result(page, /Raio/)).toContainText("1 na coleção · 3 em Krenko");
    const deck = await deckOf(email, "Krenko");
    expect(deck.cards).toMatchObject([{ quantity: 1 }]);
    expect(deck.outside).toMatchObject([{ quantity: 2 }]);
  });

  test("cadastrar também na coleção grava nos dois, com os dados da cópia", async ({ page }) => {
    const { email } = await enterSearch(page);
    await giveDeck(email, { name: "Krenko", cards: [] });
    await open(page, "raio", /Raio/);
    await addToDeck(page);
    await page.getByLabel(fields.quantity).fill("2");
    await page.getByLabel(Decks.picker.alsoCollect).check();
    await button(page, Decks.addToDeck.continue).click();
    await expect(page.getByLabel(fields.quantity)).toHaveValue("2");
    await page.getByLabel(fields.condition).selectOption("SP");
    await button(page, Decks.both.submit).click();
    await expect(status(page, "Raio entrou na sua coleção e em Krenko.")).toBeVisible();
    expect(await itemsOf(email)).toMatchObject([
      { quantity: 2, condition: "SP", allocations: [{ quantity: 2 }] },
    ]);
    // A condição continua na carta seguinte.
    await choose(page, "anel", /Anel Solar/);
    await expect(page.getByLabel(fields.condition)).toHaveValue("SP");
  });

  test("um item sem cópias livres é gravado, e o aviso nomeia o outro deck", async ({ page }) => {
    const { email } = await enterSearch(
      page,
      [{ card: "bolt", quantity: 1, decks: { Krenko: 1 } }],
      "?origem=colecao",
    );
    await giveDeck(email, { name: "Burn", format: "modern", cards: [] });
    await result(page, /Raio/).click();
    await button(dialog(page), Collection.detail.addToDeck).click();
    await page.getByLabel(Decks.addToDeck.deck, { exact: true }).selectOption({ label: "Burn" });
    await button(page, Decks.addToDeck.submit).click();
    await expect(dialog(page).getByText(/Faltam cópias livres.*Krenko/)).toBeVisible();
    expect((await deckOf(email, "Burn")).cards).toMatchObject([{ quantity: 1 }]);
  });

  test("sem nenhum deck, oferece criar o primeiro", async ({ page }) => {
    const { email } = await enterSearch(page);
    await open(page, "raio", /Raio/);
    await button(dialog(page), Search.card.addToDeck).click();
    await expect(dialog(page).getByText(Decks.empty)).toBeVisible();
    await page.getByLabel(Decks.form.name).fill("Primeiro");
    await page.getByLabel(Decks.form.format).selectOption({ label: "Modern" });
    await button(page, Decks.createFirst).click();
    await button(page, Decks.addToDeck.submit).click();
    await expect(status(page, "Raio adicionada a Primeiro.")).toBeVisible();
    expect((await deckOf(email, "Primeiro")).outside).toMatchObject([{ quantity: 1 }]);
  });
});
