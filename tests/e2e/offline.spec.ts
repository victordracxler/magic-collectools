import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";

import type { BrowserContext, Page } from "@playwright/test";

import messages from "../../src/messages/pt-BR.json" with { type: "json" };

import { CARDS, deleteItem, giveItems, IMAGE_HOST, itemsOf } from "../support/cards";

import {
  cardDetail,
  closeCard,
  enterAsNewPerson,
  openAccount,
  seeCard,
  sideScroll,
} from "./account-steps";
import { APPEARANCES, expect, test as base } from "./fixtures";

const { App, CardFilters, Collection, Header, Mana, Offline, Search } = messages;

/** Servidor de imagens de mentira, em outra origem, como o do Scryfall. */
type Images = {
  url: (name: string) => string;
  failing: Set<string>;
  /** Imagens que nunca terminam de baixar. */
  stuck: Set<string>;
};
const test = base.extend<{ images: Images }>({
  images: async ({}, provide) => {
    const image = readFileSync("public/icon-192.png");
    const failing = new Set<string>();
    const stuck = new Set<string>();
    const server = createServer((request, response) => {
      response.setHeader("Access-Control-Allow-Origin", "*");
      if (stuck.has(request.url!.slice(1))) return;
      if (failing.has(request.url!.slice(1))) return response.writeHead(503).end();
      response.writeHead(200, { "Content-Type": "image/png" }).end(image);
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const { port } = server.address() as AddressInfo;
    await provide({ url: (name) => `http://127.0.0.1:${port}/${name}`, failing, stuck });
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  },
});

/** Põe cartas fixas na resposta da API, para os testes que não dependem da coleção. */
async function useSampleCards(context: BrowserContext, imageUrl: (name: string) => string) {
  const card = (id: string, name: string, quantity: number) => ({
    id,
    scryfallId: id,
    oracleId: id,
    name,
    printedName: null,
    setCode: "exe",
    setName: "Edição de exemplo",
    collectorNumber: id,
    quantity,
    finish: "nonfoil",
    condition: "NM",
    language: "pt",
    location: null,
    decks: [],
    imageUrl: imageUrl(id),
    imageBackUrl: null,
    englishText: [],
    typeLine: null,
    colors: [],
    colorIdentity: [],
    manaValue: 0,
    rarity: "common",
    addedAt: "2026-12-21T12:00:00.000Z",
  });
  await context.route("**/api/colecao", async (route) => {
    const response = await route.fetch();
    if (!response.ok()) return route.fulfill({ response });
    const cards = [card("1", "Relâmpago", 4), card("2", "Anel Solar", 1)];
    await route.fulfill({ response, json: { ...(await response.json()), cards } });
  });
}

/** Usa a coleção de verdade, só com as imagens vindas do servidor de mentira. */
async function useRealCards(context: BrowserContext, imageUrl: (name: string) => string) {
  await context.route("**/api/colecao", async (route) => {
    const response = await route.fetch();
    const body = (await response.text()).replaceAll(`${IMAGE_HOST}/normal/`, imageUrl(""));
    await route.fulfill({ response, body });
  });
}

const fill = (text: string, values: Record<string, unknown>) =>
  text.replace(/\{(\w+)\}/g, (_match, key: string) => String(values[key]));
const imagesReady = (ready: number, total: number) => fill(Offline.images, { ready, total });

const imageCaches = (page: Page) =>
  page.evaluate(async () => (await caches.keys()).filter((name) => name.startsWith("imagens")));

/**
 * Espera o service worker guardar tudo e ativar. Não espera ele assumir a página aberta: se ativar
 * durante uma navegação, só vale a partir da próxima, que é a que os testes fazem sem rede.
 */
const appInstalled = (page: Page) =>
  page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });

test("sem rede, abre a coleção, busca e mostra uma carta com imagem", async ({
  page,
  context,
  images,
}) => {
  await useSampleCards(context, images.url);
  await enterAsNewPerson(page);
  await expect(page.getByText(imagesReady(2, 2))).toBeVisible();
  await appInstalled(page);
  await page.close();

  await context.setOffline(true);
  const offline = await context.newPage();
  await offline.goto("/colecao");

  await expect(offline).toHaveURL("/offline");
  await expect(offline.getByText(Offline.noConnection, { exact: true })).toBeVisible();
  await expect(offline.getByRole("listitem")).toHaveCount(2);

  await offline.getByLabel(Offline.search).fill("RELAMP");
  await expect(offline.getByRole("listitem")).toHaveCount(1);
  await offline.getByRole("button", { name: /Relâmpago/ }).click();
  await seeCard(offline);

  const image = cardDetail(offline).getByRole("img", { name: "Relâmpago" });
  await expect(image).toBeVisible();
  await expect
    .poll(() => image.evaluate((element: HTMLImageElement) => element.naturalWidth))
    .toBeGreaterThan(0);
  await closeCard(offline);
});

test("mostra quantas imagens faltam e completa ao tentar de novo", async ({
  page,
  context,
  images,
}) => {
  images.failing.add("2");
  await useSampleCards(context, images.url);
  await enterAsNewPerson(page);
  await expect(page.getByText(`${imagesReady(1, 2)} Falta 1 imagem.`)).toBeVisible();

  images.failing.clear();
  await page.getByRole("button", { name: Offline.retry }).click();

  await expect(page.getByText(imagesReady(2, 2))).toBeVisible();
  await expect(page.getByRole("button", { name: Offline.retry })).toHaveCount(0);
});

test("não guarda páginas com sessão nem respostas da API", async ({ page, context, images }) => {
  await useSampleCards(context, images.url);
  const { username } = await enterAsNewPerson(page);
  await expect(page.getByText(imagesReady(2, 2))).toBeVisible();
  await appInstalled(page);
  await page.reload();
  await page.goto("/");
  await expect(page).toHaveURL("/colecao");
  await expect(page.getByText(imagesReady(2, 2))).toBeVisible();

  const entries = await page.evaluate(async () => {
    const found: { url: string; text: string }[] = [];
    for (const name of await caches.keys()) {
      const cache = await caches.open(name);
      for (const request of await cache.keys()) {
        const response = await cache.match(request);
        found.push({ url: request.url, text: (await response?.text()) ?? "" });
      }
    }
    return found;
  });

  // A fonte e as texturas vão junto, para a consulta sem internet ter a mesma cara.
  for (const file of [/\.woff2$/, /texture-light.*\.png$/, /texture-dark.*\.png$/]) {
    expect(entries.filter(({ url }) => file.test(new URL(url).pathname))).toHaveLength(1);
  }

  const allowed = /^\/(_next\/static\/|offline$|icon-[\w-]+\.png$)/;
  const sameOrigin = entries.filter(
    ({ url }) => new URL(url).origin === new URL(page.url()).origin,
  );
  expect(sameOrigin.length).toBeGreaterThan(10);
  expect(sameOrigin.filter(({ url }) => !allowed.test(new URL(url).pathname))).toEqual([]);
  expect(entries.filter(({ text }) => text.includes(username))).toEqual([]);
});

test("sem conexão, avisa e bloqueia ações que gravam dados", async ({ page, context }) => {
  await enterAsNewPerson(page);
  await openAccount(page);
  const signOut = page.getByRole("button", { name: Header.signOut });
  await expect(signOut).toBeEnabled();

  await context.setOffline(true);
  await expect(page.getByText(Offline.noConnection, { exact: true })).toBeVisible();
  await expect(page.getByText(Offline.requiresConnection)).toBeVisible();
  await expect(signOut).toBeDisabled();

  await context.setOffline(false);
  await expect(page.getByText(Offline.noConnection, { exact: true })).toHaveCount(0);
  await expect(page.getByText(Offline.requiresConnection)).toHaveCount(0);
  await expect(signOut).toBeEnabled();
});

test("sair apaga a cópia do aparelho", async ({ page, context, images }) => {
  await useSampleCards(context, images.url);
  await enterAsNewPerson(page);
  await expect(page.getByText(imagesReady(2, 2))).toBeVisible();
  expect(await imageCaches(page)).toHaveLength(1);

  await openAccount(page);
  await page.getByRole("button", { name: Header.signOut }).click();
  await expect(page).toHaveURL("/entrar");

  await page.goto("/offline");
  await expect(page.getByText(Offline.noCopy)).toBeVisible();
  expect(await imageCaches(page)).toEqual([]);
});

test("sessão expirada mantém a cópia, e outra conta não vê nada dela", async ({
  page,
  context,
  images,
}) => {
  await useSampleCards(context, images.url);
  await enterAsNewPerson(page);
  await expect(page.getByText(imagesReady(2, 2))).toBeVisible();

  await context.clearCookies();
  await page.goto("/colecao");
  await expect(page).toHaveURL("/entrar");
  await page.goto("/offline");
  await expect(page.getByRole("listitem")).toHaveCount(2);

  // A segunda conta tem a coleção vazia.
  await context.unroute("**/api/colecao");
  await enterAsNewPerson(page);
  await expect(page.getByText(/^Coleção disponível sem internet/)).toBeVisible();
  expect(await imageCaches(page)).toHaveLength(1);
  expect(
    await page.evaluate(async () => {
      const [name] = (await caches.keys()).filter((key) => key.startsWith("imagens"));
      return (await (await caches.open(name!)).keys()).length;
    }),
  ).toBe(0);
  await page.goto("/offline");
  await expect(page.getByText(Offline.empty)).toBeVisible();
  await expect(page.getByRole("listitem")).toHaveCount(0);
});

test("o app pode ser instalado", async ({ page, context }) => {
  await page.goto("/entrar");
  await appInstalled(page);

  const response = await page.request.get("/manifest.webmanifest");
  const manifest = await response.json();
  expect(manifest).toMatchObject({
    id: "/",
    name: App.name,
    lang: "pt-BR",
    start_url: "/colecao",
    scope: "/",
    display: "standalone",
  });
  for (const purpose of [undefined, "maskable"]) {
    for (const size of ["192x192", "512x512"]) {
      const icon = manifest.icons.find(
        (one: { sizes: string; purpose?: string }) => one.sizes === size && one.purpose === purpose,
      );
      expect((await page.request.get(icon.src)).headers()["content-type"]).toBe("image/png");
    }
  }

  // A mesma verificação que o Chrome faz antes de oferecer a instalação.
  const devtools = await context.newCDPSession(page);
  const { errors } = await devtools.send("Page.getAppManifest");
  expect(errors).toEqual([]);
  const { installabilityErrors } = await devtools.send("Page.getInstallabilityErrors");
  expect(installabilityErrors.filter(({ errorId }) => errorId !== "in-incognito")).toEqual([]);
});

/** Abre a consulta sem internet em outra aba e espera a cópia ter o que se pede. */
async function expectCopy(context: BrowserContext, check: (offline: Page) => Promise<void>) {
  const offline = await context.newPage();
  await expect(async () => {
    await offline.goto("/offline");
    await check(offline);
  }).toPass({ timeout: 8000 });
  await offline.close();
}

/** As linhas da tabela, sem o cabeçalho, com e sem internet. */
const rows = (page: Page) => page.getByRole("table").getByRole("row").filter({ hasText: "#" });

/** As telas abrem em grade; estes testes usam a tabela. */
const chooseList = (page: Page) =>
  page.getByRole("button", { name: Collection.modes.list }).click();

async function setQuantity(page: Page, name: string, quantity: string) {
  const { detail, fields } = Collection;
  await chooseList(page);
  await page.getByRole("table").getByRole("button", { name }).click();
  await seeCard(page);
  await cardDetail(page).getByRole("button", { name: detail.edit }).click();
  await cardDetail(page).getByLabel(fields.quantity).fill(quantity);
  await cardDetail(page).getByRole("button", { name: detail.save }).click();
  await expect(cardDetail(page).getByRole("button", { name: detail.edit })).toBeVisible();
  await closeCard(page);
}

test("carta adicionada aparece sem rede logo depois", async ({ page, context, images }) => {
  await useRealCards(context, images.url);
  await enterAsNewPerson(page);
  await appInstalled(page);
  await page.goto("/buscar");
  await expect(page.getByText(/^Coleção disponível sem internet/)).toBeVisible();
  await page.getByLabel(Search.name).fill("anel");
  await page.getByRole("button", { name: /Anel Solar/ }).click();
  await page.getByRole("button", { name: Search.card.add }).click();
  await page.getByRole("button", { name: Collection.addCard.submit, exact: true }).click();
  await expect(page.getByText(imagesReady(1, 1))).toBeVisible();

  await context.setOffline(true);
  await page.goto("/colecao");

  await expect(page).toHaveURL("/offline");
  await expect(page.getByRole("listitem")).toHaveCount(1);
  await expect(page.getByRole("listitem").getByRole("img", { name: "Anel Solar" })).toBeVisible();
});

test("sem rede, os filtros trazem as mesmas cartas que Minha coleção (REQ-BUS-05)", async ({
  page,
  context,
  images,
}) => {
  await useRealCards(context, images.url);
  const { email } = await enterAsNewPerson(page);
  await giveItems(email, [
    { card: "dragon" },
    { card: "dragonDuo" },
    { card: "mossBear" },
    { card: "redGolem" },
    { card: "bolt" },
    { card: "forest" },
  ]);
  const type = (on: Page) => on.getByRole("combobox", { name: CardFilters.type, exact: true });
  const press = (on: Page, name: string) => on.getByRole("button", { name, exact: true }).click();
  /** O que cada passo escolhe, e quantas cartas sobram. */
  const steps: [(on: Page) => Promise<unknown>, number][] = [
    [(on) => type(on).selectOption("creature"), 4],
    [(on) => press(on, Mana.R), 2],
    [(on) => press(on, CardFilters.modes.identity), 2],
    [(on) => on.getByLabel(CardFilters.maxCost).fill("7"), 1],
    [(on) => press(on, CardFilters.clear), 6],
    [(on) => press(on, CardFilters.rarities.mythic), 1],
    [(on) => press(on, CardFilters.clear), 6],
    [
      async (on) => {
        const subtype = on.getByRole("combobox", { name: CardFilters.subtype, exact: true });
        await subtype.fill("Dragão");
        await subtype.press("Enter");
      },
      2,
    ],
  ];
  const cards = (on: Page) => on.getByRole("main").getByRole("listitem");
  async function run(on: Page) {
    const toggle = on.getByRole("button", { name: "Filtros", exact: true });
    if (await toggle.isVisible()) await toggle.click();
    const names: string[][] = [];
    for (const [step, count] of steps) {
      await step(on);
      await expect(cards(on)).toHaveCount(count);
      const known = ["Ember", "Twin", "Moss", "Golem", "Lightning", "Forest"];
      // `innerText` vem vazio nas cartas fora da tela, que o navegador ainda não desenhou.
      const texts = await cards(on).allTextContents();
      names.push(texts.map((text) => known.filter((name) => text.includes(name)).join()));
    }
    return names;
  }

  await page.goto("/buscar?origem=colecao");
  await expect(page.getByText(imagesReady(3, 3))).toBeVisible();
  await appInstalled(page);
  const online = await run(page);

  // Com Buscar aberta, "Todas as cartas" diz que precisa de internet e leva à coleção do aparelho.
  await page.goto("/buscar?nome=raio");
  await expect(cards(page)).toHaveCount(1);
  await context.setOffline(true);
  await expect(page.getByText(Search.offline)).toBeVisible();
  await expect(cards(page)).toHaveCount(0);
  await page.getByRole("link", { name: Search.openOffline }).click();
  await expect(page).toHaveURL("/offline");
  await expect(cards(page)).toHaveCount(6);
  expect(await run(page)).toEqual(online);

  await page.goto("/buscar");
  await expect(page).toHaveURL("/offline");
});

test("duas alterações seguidas deixam a cópia com a última", async ({ page, context, images }) => {
  await useRealCards(context, images.url);
  const { email } = await enterAsNewPerson(page);
  await giveItems(email, [{ card: "bolt" }]);
  await page.reload();
  await expect(page.getByText(imagesReady(1, 1))).toBeVisible();
  // A resposta da primeira alteração fica presa até a segunda ser salva.
  let release = () => {};
  const secondSaved = new Promise<void>((resolve) => (release = resolve));
  let first = true;
  await context.route("**/api/colecao", async (route) => {
    const response = await route.fetch();
    const hold = first;
    first = false;
    if (hold) await secondSaved;
    await route.fulfill({ response }).catch(() => undefined);
  });

  await setQuantity(page, "Raio", "2");
  await setQuantity(page, "Raio", "3");
  release();

  await expectCopy(context, (offline) =>
    expect(rows(offline).getByRole("cell").last()).toHaveText("3", { timeout: 500 }),
  );
});

test("se a cópia não se atualizar após uma alteração, avisa e deixa tentar de novo", async ({
  page,
  context,
  images,
}) => {
  await useRealCards(context, images.url);
  const { email } = await enterAsNewPerson(page);
  await giveItems(email, [{ card: "bolt" }]);
  await page.reload();
  await expect(page.getByText(imagesReady(1, 1))).toBeVisible();
  await context.route("**/api/colecao", (route) => route.fulfill({ status: 500, body: "{}" }));

  await setQuantity(page, "Raio", "2");

  await expect(page.getByRole("status").getByText(Offline.copyFailed)).toBeVisible();
  await expect(page.getByText(/^Coleção disponível sem internet/)).toBeVisible();
  await context.unroute("**/api/colecao");
  await useRealCards(context, images.url);
  await page.getByRole("button", { name: Offline.retry }).click();
  await expect(page.getByText(Offline.copyFailed)).toHaveCount(0);
  await expectCopy(context, (offline) =>
    expect(rows(offline).getByRole("cell").last()).toHaveText("2", { timeout: 500 }),
  );
});

test("uma alteração não espera as imagens que ainda estão baixando", async ({
  page,
  context,
  images,
}) => {
  images.stuck.add("anel-pt.jpg");
  await useRealCards(context, images.url);
  const { email } = await enterAsNewPerson(page);
  await giveItems(email, [{ card: "solRing" }, { card: "bolt" }]);
  await page.reload();
  await expect(page.getByText(imagesReady(1, 2))).toBeVisible();

  await setQuantity(page, "Raio", "4");

  await expectCopy(context, (offline) =>
    expect(rows(offline).filter({ hasText: "Raio" }).getByRole("cell").last()).toHaveText("4", {
      timeout: 500,
    }),
  );
});

test("remover a última cópia apaga do aparelho a imagem que ninguém mais usa", async ({
  page,
  context,
  images,
}) => {
  await useRealCards(context, images.url);
  const { email } = await enterAsNewPerson(page);
  await giveItems(email, [
    { card: "bolt" },
    { card: "bolt", condition: "SP" },
    // Dupla face: guarda a frente e o verso.
    { card: "delver", language: "en" },
  ]);
  await page.reload();
  await chooseList(page);
  await expect(page.getByText(imagesReady(3, 3))).toBeVisible();
  const storedImages = () =>
    page.evaluate(async () => {
      const [name] = (await caches.keys()).filter((key) => key.startsWith("imagens"));
      const requests = await (await caches.open(name!)).keys();
      return requests.map(({ url }) => new URL(url).pathname.slice(1)).sort();
    });
  const removeOneBolt = async () => {
    const { detail } = Collection;
    await page.getByRole("table").getByRole("button", { name: "Raio" }).first().click();
    await seeCard(page);
    await cardDetail(page).getByRole("button", { name: detail.remove }).click();
    await cardDetail(page).getByRole("button", { name: detail.confirmRemove }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
  };

  await removeOneBolt();
  await expectCopy(context, (offline) => expect(rows(offline)).toHaveCount(2, { timeout: 500 }));
  expect(await storedImages()).toEqual(["aberracao.jpg", "investigador.jpg", "raio.jpg"]);

  await removeOneBolt();
  await expect.poll(storedImages).toEqual(["aberracao.jpg", "investigador.jpg"]);
  expect(await itemsOf(email)).toMatchObject([{ cardId: CARDS.delver.id }]);
});

test("CA-PLA-01: sem rede, acha a carta pelos dois nomes e mostra todos os dados dela", async ({
  page,
  context,
  images,
  isMobile,
}) => {
  await useRealCards(context, images.url);
  const { email } = await enterAsNewPerson(page);
  await giveItems(email, [
    {
      card: "bolt",
      quantity: 3,
      finish: "foil",
      condition: "SP",
      location: "Pasta azul",
      decks: { "World Shaper": 2 },
    },
    { card: "delver", language: "en" },
    { card: "outpost", language: "en" },
  ]);
  await page.reload();
  await chooseList(page);
  await expect(page.getByText(imagesReady(3, 3))).toBeVisible();
  await appInstalled(page);
  await context.setOffline(true);
  await page.goto("/colecao");

  const items = rows(page);
  await expect(items).toHaveCount(3);
  for (const name of ["LIGHTNING", "ráio"]) {
    await page.getByLabel(Offline.search).fill(name);
    await expect(items).toHaveCount(1);
    await expect(items).toContainText("Raio");
  }
  // Distingue itens da mesma carta sem precisar abrir cada um.
  for (const text of [Collection.finishes.foil, "SP", Collection.languages.pt]) {
    await expect(items).toContainText(text);
  }
  // A miniatura também vem do aparelho.
  await expect
    .poll(() => items.locator("img").evaluate((element: HTMLImageElement) => element.naturalWidth))
    .toBeGreaterThan(0);
  await items.getByRole("button").click();
  await seeCard(page);
  const dialog = cardDetail(page);
  // No celular, a lista de trás não rola com o detalhe aberto.
  if (isMobile) await expect(page.locator("html")).toHaveCSS("overflow-y", "hidden");
  for (const text of [
    "Lightning Bolt",
    "Double Masters 2022",
    "2X2 #117",
    Collection.finishes.foil,
    Collection.conditions.SP,
    Collection.languages.pt,
    "World Shaper: 2 cópias",
    "Pasta azul",
  ]) {
    await expect(dialog).toContainText(text);
  }
  const loaded = (name: string) =>
    expect
      .poll(() =>
        dialog
          .getByRole("img", { name, exact: true })
          .evaluate((element: HTMLImageElement) => element.naturalWidth),
      )
      .toBeGreaterThan(0);
  await loaded("Raio");
  // Nenhum botão que grave: só fechar, ampliar e ver o mesmo local.
  await expect(dialog.getByRole("button")).toHaveCount(3);
  if (isMobile) {
    // A arte não fica no aparelho: o alto do detalhe é liso.
    await expect(dialog.locator("[data-card-art]")).toBeVisible();
    await expect(dialog.locator("[data-card-art] img")).toHaveCount(0);
  }
  await dialog.getByRole("button", { name: Collection.detail.enlarge }).click();
  const enlarged = page.getByRole("dialog", { name: Collection.detail.enlarged });
  await expect
    .poll(() =>
      enlarged.getByRole("img").evaluate((element: HTMLImageElement) => element.naturalWidth),
    )
    .toBeGreaterThan(0);
  await enlarged.getByRole("button", { name: Collection.detail.close }).click();
  await expect(enlarged).toHaveCount(0);
  await closeCard(page);

  const delver = "Delver of Secrets // Insectile Aberration";
  await page.getByLabel(Offline.search).fill("delver");
  await items.getByRole("button").click();
  await seeCard(page);
  await loaded(delver);
  await dialog.getByRole("button", { name: Collection.detail.showBack }).click();
  await loaded(`Verso de ${delver}`);
  await expect(dialog.getByText("Flying", { exact: true })).toBeVisible();
  await closeCard(page);

  await page.getByLabel(Offline.search).fill("outpost");
  await items.getByRole("button").click();
  await seeCard(page);
  await expect(dialog).toContainText(Offline.noImage);
});

test("sem rede, abre em grade, e a lista escolhida continua ao recarregar (REQ-COL-09)", async ({
  page,
  context,
  images,
}) => {
  await useRealCards(context, images.url);
  const { email } = await enterAsNewPerson(page);
  await giveItems(email, [{ card: "bolt", quantity: 4 }, { card: "outpost" }]);
  await page.reload();
  await expect(page.getByText(imagesReady(1, 1))).toBeVisible();
  await appInstalled(page);
  await context.setOffline(true);
  await page.goto("/colecao");

  await expect(page).toHaveURL("/offline");
  const items = page.getByRole("list", { name: Offline.title }).getByRole("listitem");
  const image = items.getByRole("img", { name: "Raio" });
  await expect(items).toHaveCount(2);
  await expect(items.getByText("Lightning Bolt", { exact: true })).toBeVisible();
  await expect
    .poll(() => image.evaluate((element: HTMLImageElement) => element.naturalWidth))
    .toBeGreaterThan(0);

  await page.getByLabel(Offline.search).fill("raio");
  await expect(items).toHaveCount(1);
  await items.getByRole("button").click();
  await seeCard(page);
  await expect(cardDetail(page)).toContainText("Lightning Bolt");
  await closeCard(page);

  await chooseList(page);
  await expect(rows(page)).toHaveCount(1);
  await expect(items).toHaveCount(0);
  await page.reload();
  await expect(rows(page)).toHaveCount(2);
  await expect(items).toHaveCount(0);
});

test("sem rede, mantém as edições agrupadas e abre cada uma", async ({ page, context, images }) => {
  await useRealCards(context, images.url);
  const { email } = await enterAsNewPerson(page);
  await giveItems(email, [
    { card: "bolt", quantity: 4 },
    { card: "boltClue", quantity: 2, language: "en" },
    { card: "solRing" },
  ]);
  await page.reload();
  await page.getByRole("button", { name: Collection.modes.group }).click();
  await expect(page.getByText(imagesReady(3, 3))).toBeVisible();
  await appInstalled(page);
  await context.setOffline(true);
  await page.goto("/colecao");

  const items = page.getByRole("list", { name: Offline.title }).getByRole("listitem");
  await expect(items).toHaveCount(2);
  await expect(items.first()).toContainText("2 edições");
  await expect(items.first()).toContainText("6 cópias");
  await items.first().getByRole("button").click();
  const editions = cardDetail(page).getByRole("list", { name: "Edições de Raio" });
  await editions.getByRole("button", { name: "Ravnica: Clue Edition" }).click();
  await expect(cardDetail(page)).toContainText("CLU #141");
  await cardDetail(page).getByRole("button", { name: Collection.detail.backToGroup }).click();
  await expect(editions.getByRole("listitem")).toHaveCount(2);
});

test("sem rede, as abas mostram só as cartas de cada local (REQ-COL-16)", async ({
  page,
  context,
  images,
  isMobile,
}) => {
  await useRealCards(context, images.url);
  const { email } = await enterAsNewPerson(page);
  await giveItems(email, [
    { card: "bolt", location: "Caixa azul" },
    { card: "solRing", location: "Caixa azul" },
    { card: "delver", language: "en" },
    { card: "outpost", location: "Caixa vazia" },
  ]);
  await deleteItem((await itemsOf(email))[3]!.id);
  await page.reload();
  // A frente e o verso da carta de duas faces contam como duas.
  await expect(page.getByText(imagesReady(4, 4))).toBeVisible();
  await appInstalled(page);
  await context.setOffline(true);
  await page.goto("/colecao");

  const items = page.getByRole("list", { name: Offline.title }).getByRole("listitem");
  await expect(page.getByRole("tab")).toHaveText([
    Collection.tabs.all,
    "Caixa azul",
    Collection.noLocation,
  ]);
  await page.getByRole("tab", { name: "Caixa azul" }).click();
  await expect(items).toHaveCount(2);
  await page.getByLabel(Offline.search).fill("raio");
  await expect(items).toHaveCount(1);
  await page.getByRole("tab", { name: Collection.noLocation }).click();
  await expect(items).toHaveCount(0);
  await page.getByLabel(Offline.search).fill("");
  await expect(items).toHaveCount(1);

  // A aba do local, no detalhe, também leva às cartas dele.
  await page.getByRole("tab", { name: Collection.tabs.all }).click();
  await items.getByRole("button", { name: /Raio/ }).click();
  await seeCard(page);
  if (!isMobile) await expect(items).toHaveCount(3);
  await cardDetail(page)
    .getByRole("button", { name: /^Caixa azul/ })
    .click();
  await expect(items).toHaveCount(2);
  expect(await sideScroll(page)).toBe(0);
});

test("sem rede, a tela usa a fonte do app e a aparência do dispositivo (REQ-IFC-05)", async ({
  page,
  context,
}) => {
  await page.goto("/offline");
  await appInstalled(page);
  await page.close();
  await context.setOffline(true);
  const offline = await context.newPage();

  for (const { scheme, background, texture } of APPEARANCES) {
    await offline.emulateMedia({ colorScheme: scheme });
    await offline.goto("/offline");
    await expect(offline.locator("body")).toHaveCSS("background-color", background);
    await expect(offline.locator("body")).toHaveCSS("background-image", texture);
  }
  await expect(offline.getByRole("heading", { level: 1 })).toHaveCSS("font-family", /familjen/i);
  const loaded = await offline.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts].filter(
      ({ family, status }) => /familjen/i.test(family) && status === "loaded",
    ).length;
  });
  expect(loaded).toBeGreaterThan(0);
});

test("a carta posta em um deck pela tela mostra o deck sem internet, e adicionar fica indisponível (REQ-DEC-06)", async ({
  page,
  context,
  images,
}) => {
  const { Decks } = messages;
  await useRealCards(context, images.url);
  const { email } = await enterAsNewPerson(page);
  await giveItems(email, [{ card: "bolt", quantity: 2 }]);
  await page.reload();
  await appInstalled(page);
  await page.getByRole("button", { name: /Raio/ }).click();
  await seeCard(page);
  const add = cardDetail(page).getByRole("button", { name: Collection.detail.addToDeck });
  await add.click();
  await cardDetail(page).getByLabel(Decks.form.name).fill("World Shaper");
  await cardDetail(page).getByLabel(Decks.form.format).selectOption({ label: "Commander" });
  await cardDetail(page).getByRole("button", { name: Decks.createFirst }).click();
  await cardDetail(page).getByRole("button", { name: Decks.addToDeck.submit }).click();
  await expect(cardDetail(page).getByText("Adicionada a World Shaper.")).toBeVisible();

  // A gravação no deck já atualiza a cópia do aparelho, sem recarregar a página.
  await expectCopy(context, async (offline) => {
    await offline.getByRole("button", { name: /Raio/ }).click();
    await expect(cardDetail(offline)).toContainText("World Shaper: 1 cópia", { timeout: 500 });
  });
  await context.setOffline(true);
  await expect(add).toBeDisabled();

  await page.goto("/colecao");
  await expect(page).toHaveURL("/offline");
  await page.getByRole("button", { name: /Raio/ }).click();
  await seeCard(page);
  await expect(cardDetail(page)).toContainText("World Shaper: 1 cópia");
  await expect(add).toHaveCount(0);
});
