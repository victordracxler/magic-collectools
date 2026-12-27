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

const frame = () => ({
  image: { close: vi.fn() } as unknown as ImageBitmap,
  guide: { x: 0, y: 0, width: 63, height: 88 },
});
const options = { footer: false, corners: true };
const nothing = { text: { title: [], footer: [] }, corners: false };

describe("openReader", () => {
  it("entrega cada texto a quem o pediu", async () => {
    const reader = await openReader(() => {});
    const bolt = { text: { title: ["Raio"], footer: [] }, corners: true };
    const [first, second] = [reader.read(frame(), options), reader.read(frame(), options)];
    FakeWorker.last.reply({ type: "text", id: 2, reading: bolt });
    FakeWorker.last.reply({ type: "unreadable", id: 1 });
    expect(await second).toEqual(bolt);
    expect(await first).toEqual(nothing);
  });

  it("ao fechar, termina a leitura em andamento e a que vier depois, sem guardar a imagem", async () => {
    const reader = await openReader(() => {});
    const running = reader.read(frame(), options);
    reader.close();
    expect(await running).toEqual(nothing);
    const late = frame();
    expect(await reader.read(late, options)).toEqual(nothing);
    expect(late.image.close).toHaveBeenCalled();
    expect(FakeWorker.last.terminated).toBe(true);
  });

  it("avisa se não abrir", async () => {
    FakeWorker.opens = false;
    await expect(openReader(() => {})).rejects.toThrow();
    expect(FakeWorker.last.terminated).toBe(true);
  });
});
