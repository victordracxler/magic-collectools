import messages from "../../src/messages/pt-BR.json" with { type: "json" };
import { waitForMail } from "../support/mailpit";

import { heading, newPerson, openAccount, signIn, signUp } from "./account-steps";
import { expect, test } from "./fixtures";

const { Account, Collection, Emails, Errors, Header } = messages;

test("criar conta, confirmar o e-mail, entrar e sair", async ({ page }) => {
  const person = newPerson();
  await signUp(page, person);
  await expect(heading(page)).toHaveText(Account.signUp.doneTitle);

  // Antes de confirmar, o login é recusado e oferece um novo link.
  await page.goto("/entrar");
  await signIn(page, person);
  await expect(page.getByText(Errors.emailNotVerified)).toBeVisible();
  await page.getByRole("button", { name: Account.resend.action }).click();
  await expect(page.getByText(Account.resend.done)).toBeVisible();

  const { link } = await waitForMail(person.email, Emails.verifyEmail.subject, 1);
  await page.goto(link);
  await expect(page.getByText(Account.signIn.verified)).toBeVisible();

  await signIn(page, person);
  await expect(page).toHaveURL("/colecao");
  await expect(page.getByText(Collection.empty)).toBeVisible();
  await openAccount(page);
  await expect(page.getByText(person.username)).toBeVisible();

  await page.getByRole("button", { name: Header.signOut }).click();
  await expect(page).toHaveURL("/entrar");
  await page.goto("/colecao");
  await expect(page).toHaveURL("/entrar");
});

test("recuperar a senha", async ({ page }) => {
  const person = newPerson();
  await signUp(page, person);
  await expect(heading(page)).toHaveText(Account.signUp.doneTitle);
  await page.goto((await waitForMail(person.email, Emails.verifyEmail.subject)).link);

  await page.getByRole("link", { name: Account.signIn.forgot }).click();
  await expect(heading(page)).toHaveText(Account.forgot.title);
  await page.getByLabel(Account.fields.email).fill(person.email);
  await page.getByRole("button", { name: Account.forgot.submit }).click();
  await expect(page.getByText(Account.forgot.done)).toBeVisible();

  const { link } = await waitForMail(person.email, Emails.resetPassword.subject);
  await page.goto(link);
  await page.getByLabel(Account.fields.newPassword).fill("outra-senha-de-teste");
  await page.getByRole("button", { name: Account.reset.submit }).click();
  await expect(page.getByText(Account.signIn.passwordChanged)).toBeVisible();

  await signIn(page, person);
  await expect(page.getByText(Errors.badCredentials)).toBeVisible();
  await signIn(page, person, "outra-senha-de-teste");
  await expect(page).toHaveURL("/colecao");

  // O mesmo link não serve de novo.
  await page.goto(link);
  await expect(page.getByText(Account.reset.badLink)).toBeVisible();
});

test("mostra erros claros no cadastro", async ({ page }) => {
  const person = newPerson();
  await page.goto("/criar-conta");
  await page.getByRole("button", { name: Account.signUp.submit }).click();
  await expect(page.getByLabel(Account.fields.username)).toBeFocused();
  await expect(page.getByText(Errors.invalidEmail)).toBeVisible();

  await signUp(page, person);
  await expect(heading(page)).toHaveText(Account.signUp.doneTitle);
  await signUp(page, { ...newPerson(), username: person.username.toLowerCase() });
  await expect(page.getByText(Errors.usernameTaken)).toBeVisible();
});

test("não oferece login com conta externa", async ({ page }) => {
  for (const path of ["/entrar", "/criar-conta"]) {
    await page.goto(path);
    await expect(heading(page)).toBeVisible();
    await expect(page.getByText(/google/i)).toHaveCount(0);
  }
});
