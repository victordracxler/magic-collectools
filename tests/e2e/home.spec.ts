import messages from "../../src/messages/pt-BR.json" with { type: "json" };

import { sideScroll } from "./account-steps";
import { APPEARANCES, expect, test } from "./fixtures";

const pages = {
  "/": messages.Home.title,
  "/criar-conta": messages.Account.signUp.title,
  "/entrar": messages.Account.signIn.title,
  "/esqueci-senha": messages.Account.forgot.title,
  "/redefinir-senha?token=x": messages.Account.reset.title,
  "/offline": messages.Offline.title,
};

test("as telas públicas cabem em 360 px", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  for (const path of [...Object.keys(pages), "/nao-existe"]) {
    await page.goto(path);
    expect(await sideScroll(page), path).toBe(0);
  }
});

for (const [path, title] of Object.entries(pages)) {
  test(`${path} abre em pt-BR e cabe na tela`, async ({ page }) => {
    await page.goto(path);

    await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR");
    await expect(page).toHaveTitle(new RegExp(messages.App.name));
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);

    expect(await sideScroll(page)).toBe(0);
  });

  test(`${path} segue a aparência do dispositivo (REQ-IFC-05)`, async ({ page }) => {
    for (const { scheme, background, texture } of APPEARANCES) {
      await page.emulateMedia({ colorScheme: scheme });
      await page.goto(path);
      await expect(page.locator("body")).toHaveCSS("background-color", background);
      await expect(page.locator("body")).toHaveCSS("background-image", texture);
    }
  });

  test(`${path} tem controles com nome, fáceis de tocar e com foco visível (REQ-IFC-04)`, async ({
    page,
  }) => {
    await page.goto(path);
    const controls = page.locator("a:visible, button:visible, input:visible");
    const count = await controls.count();
    expect(count).toBeGreaterThan(0);

    for (let index = 0; index < count; index++) {
      const control = controls.nth(index);
      const { width, height } = (await control.boundingBox())!;
      const name = await control.evaluate((element) => element.outerHTML);
      expect(Math.min(width, height), name).toBeGreaterThanOrEqual(44);
      await expect(control).toHaveAccessibleName(/\S/);
      await page.keyboard.press("Tab");
      await expect(control).toBeFocused();
      await expect(control).toHaveCSS("outline-style", "solid");
      await expect(control).toHaveCSS("outline-width", "3px");
    }
  });
}

test("um endereço inexistente mostra a página de erro em pt-BR", async ({ page }) => {
  const response = await page.goto("/nao-existe");

  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(messages.NotFound.title);
  await page.getByRole("link", { name: messages.NotFound.backHome }).click();
  await expect(page).toHaveURL("/");
});
