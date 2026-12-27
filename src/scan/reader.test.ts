import { afterEach, describe, expect, it, vi } from "vitest";

import { openReader } from "./reader";
import type { ReaderReply, ReaderRequest } from "./reader-messages";

/** Um leitor que abre, mas só responde às leituras quando o teste manda. */
class FakeWorker extends EventTarget {
  static last: FakeWorker;
  static opens = true;
  terminated = false;
  constructor() {
    super();
    FakeWorker.last = this;
  }
  postMessage(request: ReaderRequest) {
    if (request.type === "load") {
      queueMicrotask(() => this.reply({ type: FakeWorker.opens ? "ready" : "failed" }));
    }
  }
  reply(data: ReaderReply) {
    this.dispatchEvent(new MessageEvent("message", { data }));
  }
  terminate() {
    this.terminated = true;
  }
}
vi.stubGlobal("Worker", FakeWorker);
afterEach(() => void (FakeWorker.opens = true));

const card = () => ({ close: vi.fn() }) as unknown as ImageBitmap;
const nothing = { title: [], footer: [] };

describe("openReader", () => {
  it("entrega cada texto a quem o pediu", async () => {
    const reader = await openReader(() => {});
    const [first, second] = [
      reader.read(card(), { footer: false }),
      reader.read(card(), { footer: false }),
    ];
    FakeWorker.last.reply({ type: "text", id: 2, text: { title: ["Raio"], footer: [] } });
    FakeWorker.last.reply({ type: "unreadable", id: 1 });
    expect(await second).toEqual({ title: ["Raio"], footer: [] });
    expect(await first).toEqual(nothing);
  });

  it("ao fechar, termina a leitura em andamento e a que vier depois, sem guardar a imagem", async () => {
    const reader = await openReader(() => {});
    const running = reader.read(card(), { footer: false });
    reader.close();
    expect(await running).toEqual(nothing);
    const late = card();
    expect(await reader.read(late, { footer: false })).toEqual(nothing);
    expect(late.close).toHaveBeenCalled();
    expect(FakeWorker.last.terminated).toBe(true);
  });

  it("avisa se não abrir", async () => {
    FakeWorker.opens = false;
    await expect(openReader(() => {})).rejects.toThrow();
    expect(FakeWorker.last.terminated).toBe(true);
  });
});
