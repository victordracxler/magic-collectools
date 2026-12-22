import { IMAGE_CACHE } from "./snapshot";

const PARALLEL_DOWNLOADS = 6;

export type ImageProgress = { total: number; missing: number };

/**
 * Deixa no aparelho exatamente as imagens pedidas: apaga as que sobraram e baixa as que faltam.
 * As que falharem continuam em `missing` e são tentadas na próxima chamada.
 */
export async function syncImages(
  urls: string[],
  options: {
    /** Conferido antes de cada gravação, para parar se a pessoa sair da conta. */
    canStore: () => Promise<boolean>;
    /** Interrompe os downloads; as imagens que faltarem ficam para a próxima chamada. */
    signal?: AbortSignal;
    onProgress: (progress: ImageProgress) => void;
  },
): Promise<ImageProgress> {
  const wanted = new Set(urls);
  const cache = await caches.open(IMAGE_CACHE);

  for (const { url } of await cache.keys()) {
    if (!wanted.has(url)) await cache.delete(url);
  }
  const stored = new Set((await cache.keys()).map(({ url }) => url));
  const pending = [...wanted].filter((url) => !stored.has(url));
  const progress = { total: wanted.size, missing: pending.length };
  options.onProgress({ ...progress });

  async function download() {
    while (!options.signal?.aborted) {
      const url = pending.pop();
      if (!url) return;
      try {
        const response = await fetch(url, {
          mode: "cors",
          credentials: "omit",
          signal: options.signal,
        });
        const isImage = response.headers.get("content-type")?.startsWith("image/");
        if (!response.ok || !isImage) continue;
        if (!(await options.canStore())) return;
        await cache.put(url, response);
        progress.missing--;
        options.onProgress({ ...progress });
      } catch {
        // Interrompida, sem rede ou sem espaço: a imagem continua contada como faltando.
      }
    }
  }
  await Promise.all(Array.from({ length: PARALLEL_DOWNLOADS }, download));

  return progress;
}
