import { beforeEach, describe, expect, it, vi } from "vitest";

/** O módulo guarda estado enquanto a página está aberta; cada teste abre uma página nova. */
const openPage = async () => {
  vi.resetModules();
  return import("./theme-choice");
};

type Page = Awaited<ReturnType<typeof openPage>>;

let storage: Map<string, string>;
let session: string | null;
let puts: { theme: string; elapsedMs: number }[];
/** O que a conta responde; por padrão, aceita a escolha. */
let answer: (sent?: { theme: string }) => Promise<Response>;
/** O tema da conta, para quem só pergunta. */
let accountTheme: string | null;

const json = (body: unknown, status = 200) => Response.json(body, { status });
const accepts = async (sent?: { theme: string }) => json({ theme: sent?.theme ?? accountTheme });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-25T12:00:00Z") });
  storage = new Map();
  session = "ana";
  puts = [];
  accountTheme = null;
  answer = accepts;
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => void storage.set(key, value),
    removeItem: (key: string) => void storage.delete(key),
  });
  vi.stubGlobal("fetch", async (path: string, init?: RequestInit) => {
    if (path.endsWith("/get-session")) return json(session && { user: { id: session } });
    const sent = init?.body ? JSON.parse(String(init.body)) : undefined;
    if (sent) puts.push(sent);
    return answer(sent);
  });
  return () => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  };
});

const later = (ms: number) => vi.setSystemTime(Date.now() + ms);
const offline = async () => {
  throw new TypeError("sem rede");
};

describe("tema escolhido neste aparelho (REQ-THE-03)", () => {
  it("vale na hora, vai para a conta e deixa de estar pendente", async () => {
    const page = await openPage();
    page.chooseTheme("ana", "collectorGallery");
    expect(page.themeInUse("ana")).toBe("collectorGallery");

    await page.syncTheme();

    expect(puts).toEqual([{ theme: "collectorGallery", elapsedMs: 0 }]);
    expect(page.hasPendingTheme()).toBe(false);
    expect((await openPage()).themeInUse("ana")).toBe("collectorGallery");
  });

  it("continua pendente se o envio falhar, e o tempo decorrido é calculado a cada envio", async () => {
    answer = offline;
    const page = await openPage();
    page.chooseTheme("ana", "system");
    expect(page.isThemeWaiting()).toBe(false);
    // `vi.waitFor` adiantaria o relógio falso, e o tempo decorrido é o que se mede aqui.
    while (!page.isThemeWaiting()) await new Promise((resolve) => setTimeout(resolve, 1));

    later(1_000);
    answer = async () => json({ code: "ERRO" }, 500);
    await page.syncTheme();
    expect(page.hasPendingTheme()).toBe(true);

    // Mesmo depois de fechar e abrir o app.
    later(60_000);
    answer = accepts;
    const reopened = await openPage();
    expect(reopened.themeInUse("ana")).toBe("system");
    await reopened.syncTheme();
    expect(puts.map(({ elapsedMs }) => elapsedMs)).toEqual([0, 1_000, 61_000]);
    expect(reopened.hasPendingTheme()).toBe(false);
  });

  it("uma nova escolha substitui a pendente", async () => {
    answer = offline;
    const page = await openPage();
    page.chooseTheme("ana", "obsidianChampagne");
    await page.syncTheme();
    later(5_000);
    page.chooseTheme("ana", "collectorGallery");
    await page.syncTheme();
    later(2_000);

    answer = accepts;
    puts = [];
    await page.syncTheme();
    expect(puts).toEqual([{ theme: "collectorGallery", elapsedMs: 2_000 }]);
  });

  it("só há um envio por vez, e o que mudou no meio vai em seguida", async () => {
    let release = () => {};
    answer = async (sent) => {
      await new Promise<void>((resolve) => (release = resolve));
      return accepts(sent);
    };
    const page = await openPage();
    page.chooseTheme("ana", "obsidianChampagne");
    const done = page.syncTheme();
    await vi.waitFor(() => expect(puts).toHaveLength(1));

    later(10);
    page.chooseTheme("ana", "collectorGallery");
    expect(page.syncTheme()).toBe(done);
    expect(puts).toHaveLength(1);
    answer = accepts;
    release();
    await done;

    expect(puts.map(({ theme }) => theme)).toEqual(["obsidianChampagne", "collectorGallery"]);
    // A resposta do primeiro envio não desfaz a escolha seguinte.
    expect(page.themeInUse("ana")).toBe("collectorGallery");
    expect(page.hasPendingTheme()).toBe(false);
  });

  it("tenta de novo se a conexão voltar enquanto um envio ainda está falhando", async () => {
    let fail = () => {};
    answer = () => new Promise((_resolve, reject) => (fail = () => reject(new TypeError("rede"))));
    const page = await openPage();
    page.chooseTheme("ana", "obsidianChampagne");
    await vi.waitFor(() => expect(puts).toHaveLength(1));

    answer = accepts;
    const done = page.syncTheme();
    fail();
    await done;

    expect(puts).toHaveLength(2);
    expect(page.hasPendingTheme()).toBe(false);
  });

  it("passa a usar a escolha mais recente que a conta devolver (REQ-THE-04)", async () => {
    answer = async () => json({ theme: "collectorGallery" });
    const page = await openPage();
    page.chooseTheme("ana", "obsidianChampagne");
    await page.syncTheme();

    expect(page.themeInUse("ana")).toBe("collectorGallery");
    expect(page.hasPendingTheme()).toBe(false);
  });

  it("não é enviada sem sessão nem na sessão de outra conta", async () => {
    const page = await openPage();
    page.chooseTheme("ana", "obsidianChampagne");
    for (const other of [null, "bia"]) {
      session = other;
      await page.syncTheme();
    }
    expect(puts).toEqual([]);
    expect(page.hasPendingTheme()).toBe(true);
  });

  it("sem nada pendente, pergunta à conta o tema que vale", async () => {
    const page = await openPage();
    page.adoptTheme("ana", "obsidianChampagne");
    accountTheme = "system";
    await page.syncTheme();

    expect(puts).toEqual([]);
    expect(page.themeInUse("ana")).toBe("system");
  });

  it("o tema que veio com a página vale, menos sobre uma escolha pendente da mesma conta", async () => {
    answer = offline;
    const page = await openPage();
    page.adoptTheme("ana", "collectorGallery");
    expect(page.themeInUse("ana")).toBe("collectorGallery");

    page.chooseTheme("ana", "obsidianChampagne");
    page.adoptTheme("ana", "collectorGallery");
    expect(page.themeInUse("ana")).toBe("obsidianChampagne");

    // Outra conta entrou: a pendente é descartada (P2).
    page.adoptTheme("bia", null);
    expect(page.themeInUse("bia")).toBeNull();
    expect(page.themeInUse("ana")).toBeUndefined();
    expect(page.hasPendingTheme()).toBe(false);
  });

  it("apagar do aparelho descarta a pendente, mas não a da conta que está entrando", async () => {
    answer = offline;
    const page = await openPage();
    page.chooseTheme("ana", "obsidianChampagne");
    page.forgetTheme({ except: "ana" });
    expect(page.hasPendingTheme()).toBe(true);

    page.forgetTheme({ except: "bia" });
    expect(page.hasPendingTheme()).toBe(false);
    expect(storage.size).toBe(0);

    page.chooseTheme("ana", "obsidianChampagne");
    page.forgetTheme();
    expect(page.hasPendingTheme()).toBe(false);
    expect(storage.size).toBe(0);
  });

  it.each([
    ["um envio", (page: Page) => page.chooseTheme("ana", "obsidianChampagne")],
    ["uma consulta", (page: Page) => page.adoptTheme("ana", "obsidianChampagne")],
  ])("%s em curso não devolve ao aparelho o tema de quem saiu", async (_case, start) => {
    let release = () => {};
    answer = async (sent) => {
      await new Promise<void>((resolve) => (release = resolve));
      return accepts(sent);
    };
    const asked = vi.fn(answer);
    answer = asked;
    const page = await openPage();
    start(page);
    const done = page.syncTheme();
    await vi.waitFor(() => expect(asked).toHaveBeenCalled());
    page.forgetTheme();
    release();
    await done;
    expect(storage.size).toBe(0);
  });

  it("ignora um registro que não entende", async () => {
    for (const broken of ["{", "null", '{"theme":"system"}', '{"userId":"ana","theme":"neon"}']) {
      storage.set("tema", broken);
      const page = await openPage();
      expect(page.themeInUse("ana") ?? null).toBeNull();
      expect(page.hasPendingTheme()).toBe(false);
    }
  });

  it("sem localStorage, a escolha vale com a página aberta e ainda vai para a conta", async () => {
    const refuse = () => {
      throw new DOMException("recusado", "SecurityError");
    };
    vi.stubGlobal("localStorage", { getItem: refuse, setItem: refuse, removeItem: refuse });
    const page = await openPage();
    page.adoptTheme("ana", null);
    page.chooseTheme("ana", "obsidianChampagne");
    expect(page.themeInUse("ana")).toBe("obsidianChampagne");
    await page.syncTheme();

    expect(puts).toEqual([{ theme: "obsidianChampagne", elapsedMs: 0 }]);
    expect(page.hasPendingTheme()).toBe(false);
    expect(page.themeInUse("ana")).toBe("obsidianChampagne");
    page.forgetTheme();
  });

  it("avisa quem mostra o tema a cada mudança, inclusive em outra aba", async () => {
    const window = new EventTarget();
    vi.stubGlobal("window", window);
    const page = await openPage();
    const changed = vi.fn();
    const stop = page.subscribeTheme(changed);
    page.chooseTheme("ana", "obsidianChampagne");
    expect(changed).toHaveBeenCalledTimes(1);

    // Outra aba saiu da conta: esta não guarda a escolha para enviar depois.
    storage.clear();
    window.dispatchEvent(Object.assign(new Event("storage"), { key: "tema" }));
    expect(changed).toHaveBeenCalledTimes(2);
    expect(page.hasPendingTheme()).toBe(false);

    stop();
    changed.mockClear();
    page.chooseTheme("ana", "system");
    expect(changed).not.toHaveBeenCalled();
  });
});
