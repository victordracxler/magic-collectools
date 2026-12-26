import { readFileSync } from "node:fs";

import type { Page } from "@playwright/test";

import messages from "../../src/messages/pt-BR.json" with { type: "json" };
import { CARDS, giveDeck, giveItems, IMAGE_HOST } from "../support/cards";

import {
  cardDetail,
  closeCard,
  enterAsNewPerson,
  goToArea,
  heading,
  seeCard,
} from "./account-steps";
import { APPEARANCES, expect, test } from "./fixtures";

const { Collection, Comparison, Header, Locations, Offline, Search } = messages;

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

/** 24 itens: mais do que cabe em uma tela. */
const longCollection = ["M", "NM", "SP", "MP", "HP", "D"].flatMap((condition) =>
  ["pt", "en", "es", "fr"].map((language) => ({ card: "bolt" as const, condition, language })),
);

const navigation = (page: Page) => page.getByRole("navigation", { name: Header.nav });
const scan = (page: Page) => page.getByRole("button", { name: Header.scan, exact: true });
const more = (page: Page) => page.getByRole("button", { name: Header.more });
const account = (page: Page) => page.getByRole("button", { name: Header.account });
const signOut = (page: Page) => page.getByRole("button", { name: Header.signOut });

test("a navegação mostra só as áreas que existem e indica a atual (REQ-IFC-01)", async ({
  page,
}) => {
  const { email } = await enterAsNewPerson(page);
  const area = (name: string) => page.getByRole("link", { name, exact: true });
  await expect(navigation(page)).toHaveCount(1);
  await expect(area(Header.collection)).toHaveAttribute("aria-current", "page");
  await expect(page.getByText("Importar e exportar", { exact: true })).toHaveCount(0);

  await goToArea(page, Header.locations);
  await expect(heading(page)).toHaveText(Locations.title);
  await expect(area(Header.collection)).not.toHaveAttribute("aria-current");

  // Uma página de dentro da área também conta.
  await page.goto(`/decks/${await giveDeck(email, { name: "Krenko", cards: [] })}`);
  await expect(area(Header.decks)).toHaveAttribute("aria-current", "page");
});

test("abrir uma tela renova a sessão, com o menu da conta fechado", async ({ page }) => {
  await enterAsNewPerson(page);
  const renewed = page.waitForResponse((response) => response.url().includes("/get-session"));
  await page.reload();
  expect((await renewed).ok()).toBe(true);
  await expect(signOut(page)).toHaveCount(0);
});

test("se sair da conta falhar, a tela avisa e deixa tentar de novo", async ({ page, isMobile }) => {
  await enterAsNewPerson(page);
  await page.route("**/api/auth/sign-out", (route) => route.fulfill({ status: 500, body: "{}" }));
  await (isMobile ? more(page) : account(page)).click();
  await signOut(page).click();

  await expect(page.getByText(Header.signOutFailed)).toBeVisible();
  await page.unroute("**/api/auth/sign-out");
  await signOut(page).click();
  await expect(page).toHaveURL("/entrar");
});

test("a área atual e a visão escolhida não dependem da cor (REQ-IFC-04)", async ({ page }) => {
  const { email } = await enterAsNewPerson(page);
  await giveItems(email, [{ card: "bolt" }]);
  await page.reload();
  const weight = (name: string) =>
    page
      .getByText(name, { exact: true })
      .locator("visible=true")
      .first()
      .evaluate((element) => Number(getComputedStyle(element).fontWeight));

  const { grid, list } = Collection.modes;
  expect(await weight(grid)).toBeGreaterThan(await weight(list));
  const area = page.getByRole("link", { name: Header.collection, exact: true });
  const weightOf = () => area.evaluate((link) => Number(getComputedStyle(link).fontWeight));
  const current = await weightOf();
  await goToArea(page, Header.locations);
  await expect(heading(page)).toHaveText(Locations.title);
  expect(current).toBeGreaterThan(await weightOf());
});

test.describe("no PC", () => {
  test.skip(({ isMobile }) => isMobile, "a barra do celular tem testes próprios");

  test("o topo tem Coleção, Decks, Buscar, Comparar, Locais e Conta, e não mostra a barra nem o scan", async ({
    page,
  }) => {
    const { username } = await enterAsNewPerson(page);
    await expect(navigation(page).getByRole("link")).toHaveText([
      Header.collection,
      Header.decks,
      Header.search,
      Header.compare,
      Header.locations,
    ]);
    await expect(more(page)).toHaveCount(0);
    await expect(scan(page)).toHaveCount(0);

    await expect(account(page)).toHaveAttribute("aria-expanded", "false");
    await account(page).click();
    await expect(account(page)).toHaveAttribute("aria-expanded", "true");
    await expect(page.getByText(username)).toBeVisible();
    // Um clique fora fecha.
    await heading(page).click();
    await expect(page.getByText(username)).toHaveCount(0);
  });

  test("Conta abre pelo teclado, e Esc fecha e devolve o foco", async ({ page }) => {
    await enterAsNewPerson(page);
    await account(page).focus();
    await page.keyboard.press("Enter");
    // Antes de "Sair" fica o seletor de tema, uma parada só.
    await page.keyboard.press("Tab");
    await expect(page.getByRole("radio", { checked: true })).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(signOut(page)).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(signOut(page)).toHaveCount(0);
    await expect(account(page)).toBeFocused();
  });

  test("abaixo de 1.024 px, a barra toma o lugar do topo", async ({ page }) => {
    await enterAsNewPerson(page);
    await page.setViewportSize({ width: 1023, height: 700 });
    await expect(more(page)).toBeVisible();
    await expect(account(page)).toHaveCount(0);

    // Alargar com o painel aberto não pode deixar a página presa atrás dele.
    await more(page).click();
    await page.setViewportSize({ width: 1024, height: 700 });
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await account(page).click();
    await expect(signOut(page)).toBeVisible();
  });
});

test.describe("no celular (REQ-PLA-13)", () => {
  test.skip(({ isMobile }) => !isMobile, "a barra só existe no celular");

  test("a barra fica no rodapé, com o scan no centro, e não encobre o fim da página", async ({
    page,
  }) => {
    const { email } = await enterAsNewPerson(page);
    await giveItems(email, longCollection);
    await page.reload();
    const items = page.getByRole("list", { name: Collection.title }).getByRole("listitem");
    await expect(items).toHaveCount(24);
    const { width, height } = page.viewportSize()!;

    const bar = async () => (await navigation(page).boundingBox())!;
    const center = async () => {
      const box = (await scan(page).boundingBox())!;
      return box.x + box.width / 2;
    };
    expect((await bar()).y + (await bar()).height).toBeCloseTo(height, 0);
    expect(await center()).toBeCloseTo(width / 2, 0);
    // "Buscar" fica à direita do scan; Coleção e Decks, à esquerda.
    await expect(navigation(page).getByRole("link")).toHaveText([
      Header.collection,
      Header.decks,
      Header.search,
    ]);
    const search = navigation(page).getByRole("link", { name: Header.search });
    expect((await search.boundingBox())!.x).toBeGreaterThan(width / 2);

    // As linhas fora da tela têm altura estimada: rola até o fim parar de se mover.
    await expect(async () => {
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      const left = await page.evaluate(
        () => document.documentElement.scrollHeight - window.innerHeight - window.scrollY,
      );
      expect(left).toBeLessThanOrEqual(1);
    }).toPass();
    expect((await bar()).y + (await bar()).height).toBeCloseTo(height, 0);
    const last = (await page.getByRole("region", { name: Offline.copyTitle }).boundingBox())!;
    expect(last.y + last.height).toBeLessThanOrEqual((await scan(page).boundingBox())!.y);

    // Pelo teclado, a carta focada também não fica atrás da barra.
    await page.evaluate(() => window.scrollTo(0, 0));
    await items.first().getByRole("button").focus();
    for (let step = 0; step < 8; step++) await page.keyboard.press("Tab");
    const focused = (await page.locator(":focus").boundingBox())!;
    expect(focused.y + focused.height).toBeLessThanOrEqual((await bar()).y + 1);
  });

  test("o scan avisa que ainda não está disponível e não sai da tela", async ({ page }) => {
    await enterAsNewPerson(page);
    await scan(page).click();
    const notice = page.getByRole("status").filter({ hasText: Header.scanUnavailable });
    await expect(notice).toBeVisible();
    await expect(page).toHaveURL("/colecao");
    const [box, bar] = [(await notice.boundingBox())!, (await scan(page).boundingBox())!];
    expect(box.y + box.height).toBeLessThanOrEqual(bar.y);
  });

  test("Mais reúne Comparar, Locais e a conta, com a opção de sair", async ({ page }) => {
    const { username } = await enterAsNewPerson(page);
    const panel = page.getByRole("dialog", { name: Header.more });
    await more(page).click();
    await expect(panel).toContainText(username);
    await expect(panel.getByRole("link")).toHaveText([Header.compare, Header.locations]);

    await panel.getByRole("link", { name: Header.locations }).click();
    await expect(heading(page)).toHaveText(Locations.title);
    await expect(panel).toHaveCount(0);

    await more(page).click();
    await expect(panel.getByRole("link", { name: Header.locations })).toHaveAttribute(
      "aria-current",
      "page",
    );
    // Um toque fora fecha.
    await page.touchscreen.tap(40, 40);
    await expect(panel).toHaveCount(0);
    await more(page).click();
    await signOut(page).click();
    await expect(page).toHaveURL("/entrar");
    await expect(navigation(page)).toHaveCount(0);
  });

  test("Mais abre pelo teclado, e Esc fecha e devolve o foco", async ({ page }) => {
    await enterAsNewPerson(page);
    await more(page).focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(more(page)).toBeFocused();
  });
});

test("a consulta sem internet não tem a barra nem a navegação", async ({ page }) => {
  await enterAsNewPerson(page);
  await page.goto("/offline");
  await expect(heading(page)).toHaveText(Offline.title);
  await expect(navigation(page)).toHaveCount(0);
  await expect(scan(page)).toHaveCount(0);
});

test("só com o teclado, abrir uma carta e fechá-la devolve o foco a ela (REQ-IFC-04)", async ({
  page,
  isMobile,
}) => {
  const { email } = await enterAsNewPerson(page);
  await giveItems(email, [{ card: "bolt" }, { card: "solRing" }]);
  await page.reload();
  for (const mode of [Collection.modes.grid, Collection.modes.list]) {
    await page.getByRole("button", { name: mode }).focus();
    await page.keyboard.press("Enter");
    const card = page.getByRole("button", { name: /Raio/ });
    // De "Grade", o próximo é a aba escolhida, e depois dela a primeira carta; de "Lista", passa
    // antes por "Grade".
    await page.keyboard.press("Tab");
    if (mode === Collection.modes.list) await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await expect(card).toBeFocused();
    await expect(card).toHaveCSS("outline-width", "3px");
    await expect(card).toHaveCSS("outline-style", "solid");

    await page.keyboard.press("Enter");
    if (isMobile) {
      await expect(page.getByRole("dialog", { name: "Raio" })).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog")).toHaveCount(0);
      // A janela some antes de a tela saber que ela fechou, e até lá a carta não abre de novo.
      await expect(card).not.toHaveAttribute("aria-current");
    } else {
      const panel = cardDetail(page);
      await expect(panel.getByRole("heading", { name: "Raio" })).toBeVisible();
      // O foco vai para o painel, e "Fechar" vem logo depois da aba do local.
      await expect(panel.locator(":focus")).toHaveCSS("outline-width", "3px");
      await page.keyboard.press("Tab");
      await page.keyboard.press("Tab");
      const close = panel.getByRole("button", { name: Collection.detail.close });
      await expect(close).toBeFocused();
      await page.keyboard.press("Enter");
      await expect(panel).toContainText(Collection.detail.choose);
    }
    await expect(card).toBeFocused();
  }
});

test("ao fechar uma carta, o foco não sai de onde a pessoa já o levou (REQ-IFC-04)", async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, "No PC, a carta aparece ao lado, e não em uma janela.");
  const { email } = await enterAsNewPerson(page);
  await giveItems(email, [{ card: "bolt" }, { card: "solRing" }]);
  await page.reload();
  const card = page.getByRole("button", { name: /Raio/ });
  const next = page.getByRole("button", { name: /Anel Solar/ });
  await card.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: "Raio" })).toBeVisible();

  // O navegador devolve o foco ao fechar a janela, mas só avisa a página depois. Com o aparelho
  // ocupado, a pessoa usa o teclado nesse meio-tempo; aqui, o aviso espera por ela.
  await page.evaluate(() => {
    const hold = (event: Event) => {
      event.stopImmediatePropagation();
      window.addEventListener("aviso", () => event.target!.dispatchEvent(new Event("close")), {
        once: true,
      });
    };
    window.addEventListener("close", hold, { capture: true, once: true });
  });
  await page.keyboard.press("Escape");
  await expect(card).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(next).toBeFocused();

  await page.evaluate(() => window.dispatchEvent(new Event("aviso")));
  await expect(card).not.toHaveAttribute("aria-current");
  await expect(next).toBeFocused();
});

test("as telas com login têm controles com nome e fáceis de tocar (REQ-IFC-04)", async ({
  page,
}) => {
  const { addCard, detail, modes } = Collection;
  const { email } = await enterAsNewPerson(page);
  await giveItems(email, [
    { card: "delver", language: "en", location: "Caixa" },
    { card: "bolt" },
    { card: "boltClue", language: "en" },
  ]);
  await page.reload();
  const press = (name: string) => page.getByRole("button", { name, exact: true }).click();
  const expectTouchable = async (screen: string) => {
    const small = await page.evaluate(() => {
      const scope = [...document.querySelectorAll("dialog:modal")].at(-1) ?? document;
      return [...scope.querySelectorAll("a, button, input, select")]
        .filter((element) => element.checkVisibility())
        .filter((element) => {
          // Na lista, a linha inteira abre a carta.
          const { width, height } = (
            element.closest("[role=row]") ?? element
          ).getBoundingClientRect();
          return Math.min(width, height) < 44;
        })
        .map((element) => element.outerHTML.slice(0, 200));
    });
    expect(small, screen).toEqual([]);

    const modal = page.locator("dialog:modal");
    const scope = (await modal.count()) > 0 ? modal.last() : page.locator("body");
    for (const control of await scope.locator("a, button, input, select").all()) {
      if (await control.isVisible()) await expect(control, screen).toHaveAccessibleName(/\S/);
    }
  };

  await expect(page.getByRole("listitem").first()).toBeVisible();
  await expectTouchable("grade");
  await press(modes.list);
  await expect(page.getByRole("table")).toBeVisible();
  await expectTouchable("lista");
  await press(modes.group);
  await page.getByRole("table").getByRole("button", { name: "Raio" }).click();
  await expectTouchable("edições agrupadas");
  await cardDetail(page).getByRole("button", { name: detail.close }).click();
  await page.getByRole("button", { name: /Delver/ }).click();
  await seeCard(page);
  await expectTouchable("detalhe");
  await press(detail.edit);
  await expectTouchable("editar");
  await press(detail.cancel);
  await press(detail.remove);
  await expectTouchable("remover");

  await page.goto(`/comparar?cartas=${CARDS.delver.id}`);
  await expect(page.getByRole("table")).toBeVisible();
  await expectTouchable("comparar");
  await press(Comparison.add);
  await expect(page.getByRole("dialog").getByRole("listitem").first()).toBeVisible();
  await expectTouchable("adicionar à comparação");

  await page.goto("/locais");
  await expectTouchable("locais");
  await press(Locations.remove);
  await expectTouchable("excluir local");
  await page.goto("/buscar");
  await expectTouchable("buscar");
  const filtersToggle = page.getByRole("button", { name: "Filtros", exact: true });
  if (await filtersToggle.isVisible()) await filtersToggle.click();
  await expectTouchable("filtros da busca");
  await page.getByLabel(Search.name).fill("raio");
  await page.getByRole("button", { name: /Raio/ }).click();
  await expect(page.getByRole("dialog").getByText(Search.card.type, { exact: true })).toBeVisible();
  await expectTouchable("carta da busca");
  await press(Search.card.add);
  await expect(page.getByRole("heading", { name: addCard.choosePrinting })).toBeVisible();
  await expectTouchable("escolher a edição");
  await page.getByRole("button", { name: "Double Masters 2022" }).click();
  await expect(page.getByLabel(Collection.fields.quantity)).toBeVisible();
  await expectTouchable("adicionar");
});

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test(`com movimento "${reducedMotion}", as janelas ${
    reducedMotion === "reduce" ? "não se animam" : "se animam em até 150 ms"
  }`, async ({ page, isMobile }) => {
    await page.emulateMedia({ reducedMotion });
    // Largura em que a carta abre em janelas também no PC.
    if (!isMobile) await page.setViewportSize({ width: 1100, height: 800 });
    const { email } = await enterAsNewPerson(page);
    await giveItems(email, [{ card: "bolt" }]);
    await page.reload();
    await page.evaluate(() => {
      const durations: number[] = [];
      Object.assign(window, { durations });
      for (const type of ["transitionrun", "animationstart"]) {
        document.addEventListener(type, () => {
          for (const one of document.getAnimations()) {
            durations.push(Number(one.effect?.getComputedTiming().duration));
          }
        });
      }
    });

    await page.getByRole("button", { name: /Raio/ }).click();
    await seeCard(page);
    await expect(page.getByRole("dialog")).toHaveCSS("opacity", "1");
    await closeCard(page);
    if (isMobile) {
      await more(page).click();
      await expect(page.getByRole("dialog")).toBeInViewport({ ratio: 0.9 });
    }

    const durations = await page.evaluate(
      () => (window as unknown as { durations: number[] }).durations,
    );
    if (reducedMotion === "reduce") expect(durations).toEqual([]);
    else expect(Math.max(...durations)).toBe(150);
  });
}

test("as telas com login seguem a aparência do dispositivo (REQ-IFC-05)", async ({ page }) => {
  await enterAsNewPerson(page);
  for (const { scheme, background, texture } of APPEARANCES) {
    await page.emulateMedia({ colorScheme: scheme });
    for (const path of ["/colecao", "/buscar", "/decks", "/comparar", "/locais"]) {
      await page.goto(path);
      await expect(page.locator("body")).toHaveCSS("background-color", background);
      await expect(page.locator("body")).toHaveCSS("background-image", texture);
    }
  }
});

test("a imagem da carta é a mesma nas duas aparências, sem filtro (REQ-IFC-05)", async ({
  page,
}) => {
  const { email } = await enterAsNewPerson(page);
  await giveItems(email, [{ card: "bolt" }]);
  const sources: (string | null)[] = [];
  for (const { scheme } of APPEARANCES) {
    await page.emulateMedia({ colorScheme: scheme });
    await page.reload();
    const image = page.getByRole("img", { name: "Raio" });
    await expect(image).toBeVisible();
    sources.push(await image.getAttribute("src"));
    const altered = await image.evaluate((element) => {
      const found: string[] = [];
      for (let node: Element | null = element; node; node = node.parentElement) {
        const { filter, opacity, mixBlendMode } = getComputedStyle(node);
        if (filter !== "none" || opacity !== "1" || mixBlendMode !== "normal") {
          found.push(node.outerHTML.slice(0, 100));
        }
      }
      return found;
    });
    expect(altered, scheme).toEqual([]);
  }
  expect(sources[0]).toBe(sources[1]);
});
