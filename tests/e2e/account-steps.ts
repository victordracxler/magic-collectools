import { randomUUID } from "node:crypto";

import type { Page } from "@playwright/test";

import messages from "../../src/messages/pt-BR.json" with { type: "json" };
import { waitForMail } from "../support/mailpit";

import { expect } from "./fixtures";

const { Account, Emails, Header } = messages;
export const PASSWORD = "senha-original-123";

export function newPerson() {
  const id = randomUUID().slice(0, 8);
  return { username: `Pessoa_${id}`, email: `${id}@example.com`, password: PASSWORD };
}
export type Person = ReturnType<typeof newPerson>;

export async function signUp(page: Page, person: Person) {
  await page.goto("/criar-conta");
  await page.getByLabel(Account.fields.username).fill(person.username);
  await page.getByLabel(Account.fields.email).fill(person.email);
  await page.getByLabel(Account.fields.password).fill(person.password);
  await page.getByRole("button", { name: Account.signUp.submit }).click();
}

export async function signIn(page: Page, { email }: Person, password = PASSWORD) {
  await page.getByLabel(Account.fields.email).fill(email);
  await page.getByLabel(Account.fields.password).fill(password);
  await page.getByRole("button", { name: Account.signIn.submit }).click();
}

/** Cria uma conta confirmada e entra nela. */
export async function enterAsNewPerson(page: Page) {
  const person = newPerson();
  await signUp(page, person);
  await expect(heading(page)).toHaveText(Account.signUp.doneTitle);
  await page.goto((await waitForMail(person.email, Emails.verifyEmail.subject)).link);
  await signIn(page, person);
  await expect(page).toHaveURL("/colecao");
  return person;
}

export const heading = (page: Page) => page.getByRole("heading", { level: 1 });

/** Abre o menu com o nome e "Sair": "Conta" no PC e "Mais" no celular. */
export async function openAccount(page: Page) {
  const more = page.getByRole("button", { name: Header.more });
  const account = page.getByRole("button", { name: Header.account });
  await expect(more.or(account)).toBeVisible();
  await more.or(account).click();
}

/** Vai a uma área pela navegação; no celular, algumas ficam em "Mais". */
export async function goToArea(page: Page, name: string) {
  const link = page.getByRole("link", { name, exact: true });
  const more = page.getByRole("button", { name: Header.more });
  await expect(link.or(more).first()).toBeVisible();
  if (!(await link.isVisible())) await more.click();
  const href = await link.getAttribute("href");
  await link.click();
  // Até a página nova abrir, a anterior continua na tela e pode ter botões com os mesmos nomes.
  await expect(page).toHaveURL(href!);
}

/** Quanto a página passa da largura da tela. */
export const sideScroll = (page: Page) =>
  page.evaluate(() => {
    const { scrollWidth, clientWidth } = document.documentElement;
    // Com uma janela aberta, o lugar guardado para a barra de rolagem deixa a conta negativa.
    return Math.max(0, scrollWidth - clientWidth);
  });

const { Collection } = messages;

/** A partir de 1.200 px, a carta aparece ao lado da coleção; abaixo disso, em janelas. */
const isSide = (page: Page) => page.viewportSize()!.width >= 1200;

/** Onde a carta aparece: o painel ao lado, no PC, ou a janela de cima, no celular. */
export const cardDetail = (page: Page) =>
  isSide(page)
    ? page.getByRole("complementary", { name: Collection.detail.panel })
    : page.getByRole("dialog").last();

/** Espera os dados da carta que acabou de ser escolhida. */
export async function seeCard(page: Page) {
  await expect(cardDetail(page).getByRole("list", { name: Collection.detail.where })).toBeVisible();
}

/** Fecha o detalhe: no celular, é a volta para a coleção. */
export async function closeCard(page: Page) {
  const { close, backToCollection } = Collection.detail;
  const name = isSide(page) ? close : backToCollection;
  await cardDetail(page).getByRole("button", { name, exact: true }).click();
  await expectCardClosed(page);
}

export async function expectCardClosed(page: Page) {
  await expect(page.getByRole("dialog")).toHaveCount(0);
  if (isSide(page)) await expect(cardDetail(page)).toContainText(Collection.detail.choose);
}
