import type { ReaderReply, ReaderRequest } from "./reader-messages";
import type { CardText } from "./text";

export type Reader = {
  /** Lê o nome e, se pedido, o rodapé. A imagem é descartada em seguida. */
  read: (card: ImageBitmap, options: { footer: boolean }) => Promise<CardText>;
  close: () => void;
};

const NOTHING: CardText = { title: [], footer: [] };

/** Abre o leitor em outra thread, para a tela não travar. `onProgress` vai de 0 a 1. */
export function openReader(onProgress: (done: number) => void): Promise<Reader> {
  const worker = new Worker(new URL("./reader.worker.ts", import.meta.url), { type: "module" });
  const waiting = new Map<number, (text: CardText) => void>();
  let lastId = 0;
  let closed = false;
  const send = (request: ReaderRequest, transfer: Transferable[] = []) =>
    worker.postMessage(request, transfer);

  const reader: Reader = {
    read: (card, { footer }) =>
      new Promise((resolve) => {
        // A câmera pode entregar um quadro logo depois de a pessoa parar.
        if (closed) {
          card.close();
          return resolve(NOTHING);
        }
        const id = ++lastId;
        waiting.set(id, resolve);
        send({ type: "read", id, card, footer }, [card]);
      }),
    close() {
      closed = true;
      worker.terminate();
      for (const resolve of waiting.values()) resolve(NOTHING);
      waiting.clear();
    },
  };

  return new Promise((resolve, reject) => {
    const fail = () => {
      reader.close();
      reject(new Error("O leitor não abriu"));
    };
    worker.addEventListener("error", fail);
    worker.addEventListener("message", ({ data }: MessageEvent<ReaderReply>) => {
      if (data.type === "progress") onProgress(data.done);
      else if (data.type === "ready") resolve(reader);
      else if (data.type === "failed") fail();
      else {
        waiting.get(data.id)?.(data.type === "text" ? data.text : NOTHING);
        waiting.delete(data.id);
      }
    });
    send({ type: "load" });
  });
}
