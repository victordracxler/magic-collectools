import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

import { beforeEach, describe, expect, it, vi } from "vitest";

import { ASSET_SIZES, loadAssets, READER_CACHE } from "./assets";

const FILES = {
  detector: {
    path: "src/scan/models/det.onnx",
    sha256: "193bab7a04fca699a6c82e6abb5b81bdb28177f0abd4062552b04908dafb19f8",
  },
  recognizer: {
    path: "src/scan/models/rec.onnx",
    sha256: "9ef676d6ed3c88256a2d92c640c44f25b0c40947e111b14b8be8f594091563e6",
  },
  characters: {
    path: "src/scan/models/characters.txt",
    sha256: "c5cbe34ef40c29c4df07ed012bf96569cb69a2d2a01a07027e9f13cb832bd9cd",
  },
  runtime: {
    path: "node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm",
    sha256: "4b884c203b0fa48d057be3332c65513ff85aa3c5bddd6946acc0fab7ecda001d",
  },
};

describe("arquivos do leitor", () => {
  it.each(Object.entries(FILES))("%s é o arquivo conferido", (name, { path, sha256 }) => {
    const content = readFileSync(path);
    expect(createHash("sha256").update(content).digest("hex")).toBe(sha256);
    expect(content.length).toBe(ASSET_SIZES[name as keyof typeof ASSET_SIZES]);
  });
});

const stored = new Map<string, Response>();
vi.stubGlobal("caches", {
  open: async (name: string) => {
    expect(name).toBe(READER_CACHE);
    return {
      keys: async () => [...stored.keys()].map((url) => ({ url })),
      match: async (url: string) => stored.get(url)?.clone(),
      put: async (url: string, response: Response) => void stored.set(url, response),
      delete: async (url: string) => stored.delete(url),
    };
  },
});

const sizes = { one: 3, two: 5 };
const urls = { one: "https://app.example.com/one.1.bin", two: "https://app.example.com/two.1.bin" };
const answer = (url: string) =>
  new Response("x".repeat(url.includes("/one") ? sizes.one : sizes.two));

beforeEach(() => stored.clear());

describe("loadAssets", () => {
  it("baixa tudo na primeira vez, com progresso, e nada na segunda", async () => {
    const download = vi.fn(async (url: string) => answer(url));
    vi.stubGlobal("fetch", download);
    const progress: number[] = [];

    const first = await loadAssets(urls, sizes, (done) => progress.push(done));
    expect(first.one.byteLength).toBe(3);
    expect(first.two.byteLength).toBe(5);
    expect(progress.at(-1)).toBe(1);
    expect(progress).toEqual(progress.toSorted((a, b) => a - b));

    await loadAssets(urls, sizes, () => {});
    expect(download).toHaveBeenCalledTimes(2);
  });

  it("não guarda um arquivo cortado nem uma resposta de erro", async () => {
    vi.stubGlobal("fetch", async () => new Response("x"));
    await expect(loadAssets(urls, sizes, () => {})).rejects.toThrow();
    vi.stubGlobal("fetch", async () => new Response("xxx", { status: 503 }));
    await expect(loadAssets(urls, sizes, () => {})).rejects.toThrow();
    expect(stored.size).toBe(0);
  });

  it("apaga os arquivos de uma versão anterior", async () => {
    stored.set("https://app.example.com/one.0.bin", new Response("velho"));
    vi.stubGlobal("fetch", async (url: string) => answer(url));
    await loadAssets(urls, sizes, () => {});
    expect([...stored.keys()].sort()).toEqual(Object.values(urls).sort());
  });

  it("funciona sem espaço para guardar", async () => {
    vi.stubGlobal("fetch", async (url: string) => answer(url));
    const open = vi.spyOn(caches, "open").mockRejectedValue(new Error("sem espaço"));
    expect((await loadAssets(urls, sizes, () => {})).one.byteLength).toBe(3);
    open.mockRestore();
  });
});
