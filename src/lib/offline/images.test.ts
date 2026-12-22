import { beforeEach, describe, expect, it, vi } from "vitest";

import { syncImages, type ImageProgress } from "./images";

const stored = new Map<string, Response>();
vi.stubGlobal("caches", {
  open: async () => ({
    keys: async () => [...stored.keys()].map((url) => ({ url })),
    put: async (url: string, response: Response) => void stored.set(url, response),
    delete: async (url: string) => stored.delete(url),
  }),
});

const urls = (count: number) =>
  Array.from({ length: count }, (_, index) => `https://imagens.example.com/${index}.jpg`);
const image = () => new Response("x", { headers: { "content-type": "image/jpeg" } });

function run(wanted: string[], canStore = async () => true, signal?: AbortSignal) {
  const updates: ImageProgress[] = [];
  return syncImages(wanted, {
    canStore,
    signal,
    onProgress: (update) => updates.push(update),
  }).then((result) => ({ result, updates }));
}

beforeEach(() => stored.clear());

describe("syncImages", () => {
  it("baixa no máximo 6 imagens por vez e informa o progresso", async () => {
    let active = 0;
    let peak = 0;
    vi.stubGlobal("fetch", async () => {
      peak = Math.max(peak, ++active);
      await new Promise((resolve) => setTimeout(resolve, 2));
      active--;
      return image();
    });

    const { result, updates } = await run(urls(20));

    expect(peak).toBe(6);
    expect(result).toEqual({ total: 20, missing: 0 });
    expect(updates[0]).toEqual({ total: 20, missing: 20 });
    expect(updates.at(-1)).toEqual({ total: 20, missing: 0 });
  });

  it("conta as que falharam e tenta só elas na vez seguinte", async () => {
    const failing = vi.fn(async (url: string) => {
      if (url.endsWith("/1.jpg")) throw new TypeError("sem rede");
      if (url.endsWith("/2.jpg")) return new Response("", { status: 503 });
      if (url.endsWith("/3.jpg"))
        return new Response("<html>", { headers: { "content-type": "text/html" } });
      return image();
    });
    vi.stubGlobal("fetch", failing);
    expect((await run(urls(5))).result).toEqual({ total: 5, missing: 3 });

    const working = vi.fn(async () => image());
    vi.stubGlobal("fetch", working);
    expect((await run(urls(5))).result).toEqual({ total: 5, missing: 0 });
    expect(working).toHaveBeenCalledTimes(3);
  });

  it("apaga as imagens que saíram da coleção", async () => {
    vi.stubGlobal("fetch", async () => image());
    await run(urls(3));
    await run(urls(1));

    expect([...stored.keys()]).toEqual(urls(1));
  });

  it("para de baixar quando é interrompida e mantém o que já guardou", async () => {
    const controller = new AbortController();
    const fetchImage = vi.fn(async (url: string, { signal }: RequestInit) => {
      if (url.endsWith("/19.jpg")) return image();
      controller.abort();
      signal!.throwIfAborted();
      return image();
    });
    vi.stubGlobal("fetch", fetchImage);
    await run(urls(20), async () => true, controller.signal);

    expect([...stored.keys()]).toEqual([urls(20).at(-1)]);
    expect(fetchImage.mock.calls.length).toBeLessThanOrEqual(6);
  });

  it("não guarda nada se a pessoa saiu da conta durante o download", async () => {
    vi.stubGlobal("fetch", async () => image());
    await run(urls(10), async () => false);

    expect(stored.size).toBe(0);
  });
});
