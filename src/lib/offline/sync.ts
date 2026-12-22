import { syncImages, type ImageProgress } from "./images";
import type { Snapshot } from "./snapshot";
import { claimDevice, isOwner, saveSnapshot } from "./store";

/** Atualiza a cópia da coleção neste aparelho. Lança erro se não conseguir ou se for interrompida. */
export async function syncCollection(
  userId: string,
  options: {
    signal: AbortSignal;
    onUpdate: (update: { syncedAt: string; images: ImageProgress }) => void;
  },
) {
  await claimDevice(userId);

  const response = await fetch("/api/colecao", { signal: options.signal });
  if (!response.ok) throw new Error(`A coleção respondeu ${response.status}`);
  const snapshot = (await response.json()) as Snapshot;
  if (snapshot.userId !== userId || !(await saveSnapshot(snapshot))) {
    throw new Error("A cópia recebida não é desta conta ou desta versão");
  }

  const urls = snapshot.cards
    .flatMap(({ imageUrl, imageBackUrl }) => [imageUrl, imageBackUrl])
    .filter((url) => url !== null);
  // Pede ao navegador que não apague a cópia quando faltar espaço; ele pode recusar.
  if (urls.length > 0) await navigator.storage?.persist?.().catch(() => false);

  await syncImages(urls, {
    canStore: () => isOwner(userId),
    signal: options.signal,
    onProgress: (images) => options.onUpdate({ syncedAt: snapshot.syncedAt, images }),
  });
}
