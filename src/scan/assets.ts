/** Arquivos que o leitor baixa na primeira vez, com o tamanho sem compressão, em bytes. */
export const ASSET_SIZES = {
  detector: 1780590,
  recognizer: 4462639,
  characters: 27156,
  runtime: 14848852,
};

export const READER_CACHE = "leitor-de-cartas";

/**
 * Lê os arquivos guardados no aparelho e baixa só os que faltam. O endereço de cada um muda com o
 * conteúdo, então o que não foi pedido é de uma versão anterior e sai. `onProgress` vai de 0 a 1.
 */
export async function loadAssets<Name extends string>(
  urls: Record<Name, string>,
  sizes: Record<Name, number>,
  onProgress: (done: number) => void,
): Promise<Record<Name, ArrayBuffer>> {
  // Sem espaço ou em janela anônima, o scan funciona do mesmo jeito, mas baixa tudo a cada vez.
  const cache = await caches.open(READER_CACHE).catch(() => null);
  const names = Object.keys(urls) as Name[];
  const total = names.reduce((sum, name) => sum + sizes[name], 0);
  let done = 0;
  const advance = (bytes: number) => onProgress((done += bytes) / total);

  const entries = await Promise.all(
    names.map(async (name) => {
      const stored = await cache?.match(urls[name]);
      if (stored) {
        const content = await stored.arrayBuffer();
        advance(content.byteLength);
        return [name, content] as const;
      }
      const content = await download(urls[name], sizes[name], advance);
      await cache?.put(urls[name], new Response(content)).catch(() => {});
      return [name, content] as const;
    }),
  );

  const wanted = new Set<string>(Object.values(urls));
  for (const { url } of (await cache?.keys()) ?? []) {
    if (!wanted.has(url)) await cache?.delete(url);
  }
  return Object.fromEntries(entries) as Record<Name, ArrayBuffer>;
}

async function download(url: string, size: number, advance: (bytes: number) => void) {
  const response = await fetch(url);
  if (!response.ok || !response.body)
    throw new Error(`Falha ao baixar o leitor: ${response.status}`);
  const content = new Uint8Array(size);
  let received = 0;
  for (const reader = response.body.getReader(); ;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (received + value.length > size) throw new Error("Arquivo do leitor maior que o esperado");
    content.set(value, received);
    received += value.length;
    advance(value.length);
  }
  if (received !== size) throw new Error("Arquivo do leitor incompleto");
  return content.buffer;
}
