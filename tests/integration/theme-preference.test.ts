import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { GET, PUT } from "@/app/api/conta/tema/route";
import { THEMES } from "@/lib/theme";
import { getDb } from "@/server/db";

import { newSession } from "../support/session";

const HOUR = 60 * 60 * 1000;
const URL_THEME = "http://localhost:3100/api/conta/tema";

let cookie: string;
let userId: string;

beforeEach(async () => {
  ({ cookie, userId } = await newSession());
});
afterEach(() => void vi.useRealTimers());

const read = async (owner = cookie) =>
  (await GET(new Request(URL_THEME, { headers: { cookie: owner } }))).json();

const put = (body: unknown, owner = cookie) =>
  PUT(
    new Request(URL_THEME, {
      method: "PUT",
      headers: { cookie: owner, "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
  );
const choose = async (theme: string, elapsedMs = 0) => (await put({ theme, elapsedMs })).json();

describe("tema da conta (REQ-THE-02 e 04)", () => {
  it("começa sem escolha", async () => {
    expect(await read()).toEqual({ theme: null });
  });

  it("guarda qualquer uma das três opções, inclusive seguir o sistema", async () => {
    for (const theme of THEMES) {
      expect(await choose(theme)).toEqual({ theme });
      expect(await read()).toEqual({ theme });
    }
    expect(THEMES).toContain("system");
  });

  it("recusa outro tema e um pedido incompleto, sem mudar o que está salvo", async () => {
    await choose("collectorGallery");
    for (const body of [
      { theme: "neon", elapsedMs: 0 },
      { theme: null, elapsedMs: 0 },
      { theme: "system" },
      { theme: "system", elapsedMs: "0" },
      undefined,
    ]) {
      const response = await put(body);
      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ code: "INVALID_INPUT" });
    }
    expect(await read()).toEqual({ theme: "collectorGallery" });
  });

  it("uma conta não lê nem muda o tema de outra", async () => {
    const other = await newSession();
    await choose("obsidianChampagne");

    // Um id no corpo não vale nada: a conta é a da sessão.
    await put({ theme: "collectorGallery", elapsedMs: 0, userId }, other.cookie);

    expect(await read()).toEqual({ theme: "obsidianChampagne" });
    expect(await read(other.cookie)).toEqual({ theme: "collectorGallery" });
  });

  it("sem sessão, responde 401", async () => {
    expect((await GET(new Request(URL_THEME))).status).toBe(401);
    expect((await put({ theme: "system", elapsedMs: 0 }, "")).status).toBe(401);
  });

  it("uma escolha feita antes da salva não a substitui, e a resposta traz a salva", async () => {
    await choose("collectorGallery");

    for (const late of ["obsidianChampagne", "system"]) {
      expect(await choose(late, HOUR)).toEqual({ theme: "collectorGallery" });
    }
    expect(await read()).toEqual({ theme: "collectorGallery" });
  });

  it("uma escolha que esperou na fila vale se for posterior à salva", async () => {
    await choose("collectorGallery", 2 * HOUR);

    expect(await choose("system", HOUR)).toEqual({ theme: "system" });
  });

  it("em empate, vale a última que chegou", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    await choose("collectorGallery");

    expect(await choose("obsidianChampagne")).toEqual({ theme: "obsidianChampagne" });
  });

  it("tempo negativo conta como zero, e não como uma escolha no futuro", async () => {
    const before = Date.now();
    await choose("obsidianChampagne", -365 * 24 * HOUR);

    const { themeChosenAt } = await getDb().user.findUniqueOrThrow({ where: { id: userId } });
    expect(themeChosenAt!.getTime()).toBeGreaterThanOrEqual(before);
    expect(themeChosenAt!.getTime()).toBeLessThanOrEqual(Date.now());
    expect(await choose("collectorGallery")).toEqual({ theme: "collectorGallery" });
  });

  it("um tempo absurdo só torna a escolha a mais antiga", async () => {
    await choose("collectorGallery");

    expect(await choose("obsidianChampagne", Number.MAX_VALUE)).toEqual({
      theme: "collectorGallery",
    });
  });
});
