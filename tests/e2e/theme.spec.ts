import type { BrowserContext, Page } from "@playwright/test";

import messages from "../../src/messages/pt-BR.json" with { type: "json" };
import { giveItems } from "../support/cards";

import {
  cardDetail,
  enterAsNewPerson,
  goToArea,
  heading,
  openAccount,
  seeCard,
  sideScroll,
  signIn,
  type Person,
} from "./account-steps";
import { APPEARANCES, expect, test } from "./fixtures";

const { Collection, Header, Offline, Theme } = messages;
const [light, dark] = APPEARANCES;
const BAR = { light: "#e6e4df", dark: "#1d1b22" };

type ThemeName = "obsidianChampagne" | "collectorGallery" | "system";
const NAMES: ThemeName[] = ["obsidianChampagne", "collectorGallery", "system"];

/** A tela inteira: fundo, textura, controles do navegador e barra de cima. */
async function expectAppearance(page: Page, appearance: (typeof APPEARANCES)[number]) {
  const body = page.locator("body");
  await expect(body).toHaveCSS("background-color", appearance.background);
  await expect(body).toHaveCSS("background-image", appearance.texture);
  await expect.poll(() => barColor(page)).toBe(BAR[appearance.scheme]);
}

/** A cor que o navegador usa: a da primeira marca que vale para o dispositivo. */
const barColor = (page: Page) =>
  page.evaluate(
    () =>
      [...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')].find(
        ({ media }) => !media || matchMedia(media).matches,
      )?.content,
  );

/** Escolhe na conta sem passar por este aparelho, como faria outro. */
async function chooseElsewhere(page: Page, theme: ThemeName) {
  const response = await page.request.put("/api/conta/tema", { data: { theme, elapsedMs: 0 } });
  expect(await response.json()).toEqual({ theme });
}
const accountTheme = async (page: Page) =>
  (await (await page.request.get("/api/conta/tema")).json()).theme;

const option = (page: Page, theme: ThemeName) =>
  page.getByRole("radio", { name: Theme[theme], exact: true });
const themeButton = (page: Page) => page.getByRole("button", { name: Theme.label, exact: true });

/** Deixa o app pronto para abrir sem rede. */
async function installed(page: Page) {
  await expect(page.getByText(/^Coleção disponível sem internet/)).toBeVisible();
  await page.evaluate(async () => void (await navigator.serviceWorker.ready));
}

async function goOffline(page: Page, context: BrowserContext) {
  await installed(page);
  await context.setOffline(true);
  await page.goto("/colecao");
  await expect(page).toHaveURL("/offline");
}

/** Entra na mesma conta em outro navegador. */
async function onAnotherDevice(page: Page, person: Person, colorScheme: "light" | "dark") {
  const context = await page.context().browser()!.newContext({ colorScheme });
  const other = await context.newPage();
  await other.goto("/entrar");
  await signIn(other, person);
  await expect(other).toHaveURL("/colecao");
  return other;
}

test.use({ colorScheme: "light" });

test("o tema da conta já chega do servidor e vence o dispositivo (REQ-THE-01, REQ-IFC-05)", async ({
  page,
}) => {
  const { email } = await enterAsNewPerson(page);
  await giveItems(email, [{ card: "bolt" }]);
  await chooseElsewhere(page, "obsidianChampagne");

  const html = await (await page.request.get("/colecao")).text();
  expect(html).toContain('data-theme="obsidianChampagne"');
  expect(html).toMatch(/<meta name="theme-color" content="#1d1b22"\/?>/);

  for (const path of ["/colecao", "/colecao/adicionar", "/comparar", "/locais"]) {
    await page.goto(path);
    await expectAppearance(page, dark);
  }
  await expect(page.locator("html")).toHaveCSS("color-scheme", "dark");

  // Janelas ficam fora do lugar delas na página, mas usam as mesmas cores.
  await page.setViewportSize({ width: 1100, height: 800 });
  await page.goto("/colecao");
  await page.getByRole("button", { name: /Raio/ }).click();
  await expect(page.getByRole("dialog")).toHaveCSS("background-color", "rgb(41, 38, 48)");

  // A página pública segue o dispositivo, mesmo com a conta aberta.
  await page.goto("/entrar");
  await expectAppearance(page, light);
});

test("o tema claro da conta vence o dispositivo no escuro (REQ-THE-01)", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await enterAsNewPerson(page);
  await expectAppearance(page, dark);
  await chooseElsewhere(page, "collectorGallery");
  await page.reload();

  await expectAppearance(page, light);
  await expect(page.locator("html")).toHaveCSS("color-scheme", "light");
  await page.goto("/entrar");
  await expectAppearance(page, dark);
});

test("o registro antigo do aparelho não pisca por cima do tema da conta (REQ-THE-04)", async ({
  page,
}) => {
  await enterAsNewPerson(page);
  await chooseElsewhere(page, "obsidianChampagne");
  await page.reload();
  await expectAppearance(page, dark);
  // Outro aparelho troca o tema, e este ainda guarda o anterior.
  await chooseElsewhere(page, "collectorGallery");
  await page.addInitScript(() => {
    const marks: (string | undefined)[] = [];
    Object.assign(window, { marks });
    new MutationObserver((changes) => {
      for (const { target } of changes) marks.push((target as HTMLElement).dataset.theme);
    }).observe(document, { subtree: true, attributeFilter: ["data-theme"] });
  });
  await page.reload();
  await installed(page);
  await expectAppearance(page, light);
  expect(await page.evaluate(() => (window as unknown as { marks: unknown[] }).marks)).toEqual([]);
});

test("sem escolha ou seguindo o sistema, vale o dispositivo (REQ-THE-02)", async ({ page }) => {
  await enterAsNewPerson(page);
  for (const choice of [undefined, "system"] as const) {
    if (choice) await chooseElsewhere(page, choice);
    for (const appearance of APPEARANCES) {
      await page.emulateMedia({ colorScheme: appearance.scheme });
      await page.reload();
      await expectAppearance(page, appearance);
    }
  }
});

test("o seletor explica as opções, marca a atual e funciona por teclado (REQ-THE-01 e 02)", async ({
  page,
}) => {
  const person = await enterAsNewPerson(page);
  await openAccount(page);
  await expect(page.getByRole("group", { name: Theme.label })).toBeVisible();
  for (const text of [
    "Escuro: Obsidiana & champanhe",
    "Claro: Galeria de colecionador",
    "Seguir o tema do sistema",
  ]) {
    await expect(page.getByRole("radio", { name: text, exact: true })).toBeVisible();
  }
  await expect(page.getByRole("radio")).toHaveCount(3);
  // Quem nunca escolheu já está seguindo o sistema.
  await expect(option(page, "system")).toBeChecked();
  for (const name of NAMES) {
    const box = (await option(page, name).boundingBox())!;
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
  }
  // A atual também se reconhece pelo contorno e pelo peso.
  const row = (name: ThemeName) => page.locator("label").filter({ has: option(page, name) });
  const look = (name: ThemeName) =>
    row(name).evaluate((element) => {
      const { fontWeight, boxShadow } = getComputedStyle(element);
      return { weight: Number(fontWeight), ring: /\b3px inset/.test(boxShadow) };
    });
  expect(await look("system")).toEqual({ weight: 600, ring: true });
  expect(await look("obsidianChampagne")).toEqual({ weight: 400, ring: false });

  const saved = page.waitForResponse(
    (response) => response.url().endsWith("/api/conta/tema") && response.ok(),
  );
  await option(page, "system").focus();
  await page.keyboard.press("ArrowDown");
  await expect(option(page, "obsidianChampagne")).toBeChecked();
  await expect(option(page, "obsidianChampagne")).toBeFocused();
  await expect(option(page, "obsidianChampagne")).toHaveCSS("outline-width", "3px");
  await expectAppearance(page, dark);
  await saved;

  await page.reload();
  await expectAppearance(page, dark);
  const other = await onAnotherDevice(page, person, "light");
  await expectAppearance(other, dark);
  await openAccount(other);
  await expect(option(other, "obsidianChampagne")).toBeChecked();

  // Voltar a seguir o sistema também vale para os outros aparelhos.
  await option(other, "system").check();
  await expectAppearance(other, light);
  await expect.poll(() => accountTheme(other)).toBe("system");
  await page.reload();
  await expectAppearance(page, light);
  await other.context().close();
});

test("o seletor cabe em 360 px", async ({ page, isMobile }) => {
  test.skip(!isMobile, "a largura do celular");
  await page.setViewportSize({ width: 360, height: 740 });
  await enterAsNewPerson(page);
  await openAccount(page);
  await expect(option(page, "system")).toBeInViewport();
  expect(await sideScroll(page)).toBe(0);

  await page.goto("/offline");
  await themeButton(page).click();
  for (const name of NAMES) await expect(option(page, name)).toBeInViewport({ ratio: 1 });
  expect(await sideScroll(page)).toBe(0);
});

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test(`com movimento "${reducedMotion}", ${
    reducedMotion === "reduce" ? "o tema troca sem transição" : "só a troca de tema tem transição"
  } (REQ-THE-05)`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    const { email } = await enterAsNewPerson(page);
    await giveItems(email, [{ card: "bolt" }]);
    await page.reload();
    // Guarda a duração de cada transição entre telas; navegar pelo app não recarrega a página.
    await page.evaluate(() => {
      const durations: number[][] = [];
      Object.assign(window, { durations });
      const start = document.startViewTransition.bind(document);
      document.startViewTransition = (update) => {
        const transition = start(update);
        void transition.ready.then(() => {
          durations.push(
            document
              .getAnimations()
              .map(({ effect }) => Number(effect?.getComputedTiming().endTime)),
          );
        });
        return transition;
      };
    });
    const transitions = () =>
      page.evaluate(() => (window as unknown as { durations: number[][] }).durations);

    await page.getByRole("button", { name: /Raio/ }).click();
    await seeCard(page);
    await cardDetail(page).getByRole("button", { name: Collection.detail.compare }).click();
    await expect(page).toHaveURL(/\/comparar/);
    await expect(page.getByRole("table")).toBeVisible();
    await goToArea(page, Header.collection);
    await expect(heading(page)).toHaveText(Collection.title);
    expect(await transitions()).toEqual([]);

    await openAccount(page);
    await option(page, "obsidianChampagne").check();
    await expectAppearance(page, dark);
    if (reducedMotion === "reduce") {
      expect(await transitions()).toEqual([]);
      return;
    }
    await expect.poll(async () => (await transitions()).length).toBe(1);
    const [durations] = await transitions();
    expect(durations!.length).toBeGreaterThan(0);
    expect(Math.max(...durations!)).toBeLessThanOrEqual(150);
    expect(Math.max(...durations!)).toBeGreaterThan(0);
  });
}

test("sem rede, cada opção vale na hora, continua ao reabrir e chega à conta (REQ-THE-03, REQ-PLA-04)", async ({
  page,
  context,
}) => {
  await enterAsNewPerson(page);
  await goOffline(page, context);

  for (const [name, appearance] of [
    ["obsidianChampagne", dark],
    ["collectorGallery", light],
    ["system", light],
    ["obsidianChampagne", dark],
  ] as const) {
    await themeButton(page).click();
    await option(page, name).check();
    await expectAppearance(page, appearance);
    await expect(page.getByRole("status").getByText(Theme.waiting)).toBeVisible();
    await page.reload();
    await expectAppearance(page, appearance);
    await themeButton(page).click();
    await expect(option(page, name)).toBeChecked();
    await page.keyboard.press("Escape");
    await expect(option(page, name)).toHaveCount(0);
  }
  // Só o tema se altera sem conexão.
  await expect(page.getByRole("link", { name: Collection.add })).toHaveCount(0);
  expect(await accountTheme(page)).toBeNull();

  await themeButton(page).click();
  await context.setOffline(false);
  await expect.poll(() => accountTheme(page)).toBe("obsidianChampagne");
  await expect(page.getByText(Theme.waiting)).toHaveCount(0);
  await page.goto("/colecao");
  await expectAppearance(page, dark);
});

test("a consulta sem internet já aparece no tema certo, antes de o app carregar (REQ-THE-03)", async ({
  page,
}) => {
  await enterAsNewPerson(page);
  await chooseElsewhere(page, "obsidianChampagne");
  await page.reload();
  await expectAppearance(page, dark);

  await page.route("**/_next/static/**/*.js*", (route) => route.abort());
  await page.goto("/offline");
  await expectAppearance(page, dark);
});

test("uma escolha antiga não vence outra mais nova, e o aparelho a adota (REQ-THE-04)", async ({
  page,
  context,
}) => {
  await enterAsNewPerson(page);
  await goOffline(page, context);
  await themeButton(page).click();
  await option(page, "system").check();
  await option(page, "obsidianChampagne").check();
  await expectAppearance(page, dark);

  // O tempo de rede conta como parte da escolha; em máquina ocupada, ele passa de um instante.
  await page.waitForTimeout(1500);
  await chooseElsewhere(page, "collectorGallery");
  await page.emulateMedia({ colorScheme: "dark" });
  await context.setOffline(false);

  await expectAppearance(page, light);
  await expect(option(page, "collectorGallery")).toBeChecked();
  expect(await accountTheme(page)).toBe("collectorGallery");
});

test("com o relógio um ano adiantado, a escolha posterior em outro aparelho vale (REQ-THE-04)", async ({
  page,
  context,
}) => {
  await context.addInitScript(() => {
    const now = Date.now.bind(Date);
    Date.now = () => now() + 365 * 24 * 60 * 60 * 1000;
  });
  await enterAsNewPerson(page);
  await goOffline(page, context);
  await themeButton(page).click();
  await option(page, "obsidianChampagne").check();
  await context.setOffline(false);
  await expect.poll(() => accountTheme(page)).toBe("obsidianChampagne");

  await chooseElsewhere(page, "collectorGallery");
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/colecao");
  await expectAppearance(page, light);
});

test("em um aparelho sem conta, a consulta sem internet não mostra o seletor (REQ-THE-03)", async ({
  page,
}) => {
  await page.goto("/offline");
  await expect(page.getByText(Offline.noCopy)).toBeVisible();
  await expect(themeButton(page)).toHaveCount(0);
  await expectAppearance(page, light);
});

test("sair envia a escolha pendente antes de apagá-la do aparelho (REQ-THE-03)", async ({
  page,
}) => {
  const person = await enterAsNewPerson(page);
  await installed(page);
  await page.route("**/api/conta/tema", (route) => route.abort());
  await openAccount(page);
  await option(page, "obsidianChampagne").check();
  await expectAppearance(page, dark);
  await expect(page.getByRole("status").getByText(Theme.waiting)).toBeVisible();

  await page.unroute("**/api/conta/tema");
  await page.getByRole("button", { name: Header.signOut }).click();
  await expect(page).toHaveURL("/entrar");
  await expectAppearance(page, light);
  await page.goto("/offline");
  await expect(page.getByText(Offline.noCopy)).toBeVisible();
  await expect(themeButton(page)).toHaveCount(0);
  await expectAppearance(page, light);

  await page.goto("/entrar");
  await signIn(page, person);
  await expect(page).toHaveURL("/colecao");
  await expectAppearance(page, dark);
});

test("a escolha pendente de uma conta é descartada quando outra entra (REQ-THE-03)", async ({
  page,
  context,
}) => {
  const first = await enterAsNewPerson(page);
  await goOffline(page, context);
  await themeButton(page).click();
  await option(page, "obsidianChampagne").check();
  await expectAppearance(page, dark);

  // A sessão da primeira acaba antes de a conexão voltar.
  await context.clearCookies();
  await context.setOffline(false);
  await page.goto("/offline");
  await expectAppearance(page, dark);
  await enterAsNewPerson(page);
  await expectAppearance(page, light);
  await installed(page);
  expect(await accountTheme(page)).toBeNull();
  await page.goto("/offline");
  await expectAppearance(page, light);

  const other = await onAnotherDevice(page, first, "light");
  expect(await accountTheme(other)).toBeNull();
  await other.context().close();
});
