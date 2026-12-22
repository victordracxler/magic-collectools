import { defineConfig, devices } from "@playwright/test";

import { testEnv } from "./tests/support/env";

const env = testEnv("_e2e");
const baseURL = env.BETTER_AUTH_URL;

export default defineConfig({
  testDir: "./tests/e2e",
  globalSetup: "./tests/support/cards.ts",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: { baseURL, trace: "on-first-retry" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "celular", use: { ...devices["Pixel 7"] } },
  ],
  webServer: {
    // Testa o build de produção; rode `npm run build` antes.
    command: `npm run db:deploy && npm run start -- --port ${new URL(baseURL).port}`,
    url: baseURL,
    env,
  },
});
