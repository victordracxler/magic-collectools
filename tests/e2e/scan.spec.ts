import { readFileSync } from "node:fs";

import type { Page } from "@playwright/test";

import messages from "../../src/messages/pt-BR.json" with { type: "json" };
import { IMAGE_HOST, itemsOf } from "../support/cards";
import { fakeCamera, type DrawnCard } from "../support/scan-video";

import { enterAsNewPerson, sideScroll } from "./account-steps";
import { expect, test } from "./fixtures";

const { Scan } = messages;

/** Ler depende do processador: com vários testes ao mesmo tempo, leva bem mais que no uso normal. */
const READING = { timeout: 20_000 };
test.describe.configure({ timeout: 90_000 });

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

const show = (page: Page, card: DrawnCard | null) =>
  page.evaluate((next) => window.showCard(next), card);
const seen = (page: Page) => page.getByRole("region").getByRole("listitem");

async function startScan(page: Page) {
  await fakeCamera(page);
  const person = await enterAsNewPerson(page);
  await page.goto("/scan");
  await page.getByRole("button", { name: Scan.start }).click();
  await expect(page.getByText(Scan.trial.nothing)).toBeVisible(READING);
  return person;
}

const RING = { title: "Anel Solar", footer: ["263/409 U", "C21 • PT Artista"], tilt: 3 };
const BOLT = { title: "Lightning Bolt", footer: ["117/331 U", "2X2 • EN Artista"], tilt: -2 };

test("lê uma carta inclinada, com edição e idioma, e só envia o texto", async ({ page }) => {
  const sent: string[] = [];
  page.on("request", (request) => {
    if (request.method() !== "GET") sent.push(request.postData() ?? "");
  });
  const { email } = await startScan(page);
  sent.length = 0;

  await show(page, RING);
  await expect(seen(page)).toHaveCount(1, READING);
  await expect(seen(page).first()).toContainText("Anel Solar", READING);
  await expect(seen(page).first()).toContainText("C21 263 · PT", READING);
  await expect(seen(page).getByText(Scan.trial.unsure)).toHaveCount(0);

  // Parada na moldura, a mesma carta não aparece de novo; outra por cima, sim.
  await show(page, BOLT);
  await expect(seen(page)).toHaveCount(2, READING);
  await expect(seen(page).first()).toContainText("2X2 117 · EN", READING);

  expect(sent.length).toBeGreaterThan(0);
  for (const body of sent) {
    expect(Object.keys(JSON.parse(body))).toEqual(["title", "footer"]);
    expect(body.length).toBeLessThan(2000);
  }
  // Por enquanto, a tela só mostra: nada entra na coleção.
  expect(await itemsOf(email)).toEqual([]);
  expect(await sideScroll(page)).toBe(0);
});

test("lê a edição de uma carta que passa da moldura", async ({ page }) => {
  await startScan(page);
  await show(page, { ...BOLT, tilt: 0, scale: 1.1, drop: 0.05 });
  await expect(seen(page).first()).toContainText("2X2 117 · EN", READING);
  await expect(seen(page).getByText(Scan.trial.unsure)).toHaveCount(0);
});

test("lê a edição de cartas giradas, longe da câmera e sem borda à vista", async ({ page }) => {
  await startScan(page);
  await show(page, { ...BOLT, tilt: 12, scale: 0.9 });
  await expect(seen(page)).toHaveCount(1, READING);
  await expect(seen(page).first()).toContainText("2X2 117 · EN");

  await show(page, { ...RING, tilt: 0, scale: 0.75 });
  await expect(seen(page)).toHaveCount(2, READING);
  await expect(seen(page).first()).toContainText("C21 263 · PT");

  await show(page, { ...BOLT, tilt: 0, hidden: true });
  await expect(seen(page)).toHaveCount(3, READING);
  await expect(seen(page).first()).toContainText("2X2 117 · EN");
  await expect(seen(page).getByText(Scan.trial.unsure)).toHaveCount(0);
});

test("sem rodapé legível, marca a edição a conferir; sem carta, não reconhece nada", async ({
  page,
}) => {
  await startScan(page);
  await show(page, { title: "Lista de compras" });
  await expect(page.getByText(/Lendo: Lista de compras/)).toBeVisible(READING);
  await expect(seen(page)).toHaveCount(0);

  await show(page, { title: "Lightning Bolt" });
  await expect(seen(page)).toHaveCount(1, READING);
  await expect(seen(page).getByText(Scan.trial.unsure)).toBeVisible();
});

test("para a câmera ao parar e ao sair, e não baixa o leitor de novo", async ({ page }) => {
  const downloads: string[] = [];
  page.on("request", (request) => {
    if (/\.(onnx|wasm)/.test(request.url())) downloads.push(request.url());
  });
  await startScan(page);
  const live = () =>
    page.evaluate(() => window.cameraTracks.filter((track) => track.readyState === "live").length);
  expect(await live()).toBe(1);
  await page.getByRole("button", { name: Scan.stop }).click();
  await expect.poll(live).toBe(0);
  expect(downloads).toHaveLength(3);

  await page.getByRole("button", { name: Scan.start }).click();
  await expect(page.getByText(Scan.trial.nothing)).toBeVisible(READING);
  expect(downloads).toHaveLength(3);
  expect(await live()).toBe(1);
  await page.getByRole("link", { name: messages.Header.collection, exact: true }).click();
  await expect(page).toHaveURL("/colecao");
  await expect.poll(live).toBe(0);
});

test("com a carta já reconhecida, o leitor descansa; o resultado copiado traz as falhas", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  let lookups = 0;
  page.on("request", (request) => {
    if (request.url().includes("/api/scan/")) lookups++;
  });
  await startScan(page);
  await show(page, { title: "Lista de compras" });
  await expect(page.getByText(/Lendo: Lista de compras/)).toBeVisible(READING);
  await show(page, RING);
  await expect(seen(page)).toHaveCount(1, READING);
  await page.waitForTimeout(500);

  const before = lookups;
  await page.waitForTimeout(3000);
  expect(lookups).toBe(before);

  await show(page, BOLT);
  await expect(seen(page)).toHaveCount(2, READING);
  await page.getByRole("button", { name: Scan.stop }).click();
  await page.getByRole("button", { name: Scan.trial.copy }).click();
  await expect(page.getByRole("button", { name: Scan.trial.copied })).toBeVisible();
  const lines = (await page.evaluate(() => navigator.clipboard.readText())).split("\n");
  expect(lines[0]).toMatch(/^Anel Solar \| C21 263 · PT/);
  expect(lines[1]).toMatch(/^Lightning Bolt \| 2X2 117 · EN/);
  expect(lines).toContain("Não reconhecido: Lista de compras");
  expect(lines.at(-1)).toMatch(/^Câmera 1080 × 1920 · \d+ leituras/);
});

test("sem permissão para a câmera, explica o motivo", async ({ page }) => {
  await enterAsNewPerson(page);
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      throw new DOMException("", "NotAllowedError");
    };
  });
  await page.goto("/scan");
  await page.getByRole("button", { name: Scan.start }).click();
  await expect(page.getByText(Scan.problems.denied)).toBeVisible();
});

test("os arquivos do leitor ficam fora da lista de instalação do app", async ({ request }) => {
  const worker = await (await request.get("/serwist/sw.js")).text();
  expect(worker).toContain("/offline");
  expect(worker).not.toMatch(/\.(onnx|wasm)/);
  expect(worker).not.toContain("characters");
  expect(worker).not.toContain("turbopack-worker");
});
