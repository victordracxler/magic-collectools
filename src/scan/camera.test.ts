import { describe, expect, it } from "vitest";

import { cardArea, toCameraProblem } from "./camera";

const guide = { width: 300, height: 419 };

describe("cardArea", () => {
  it("acha a moldura em um vídeo em pé, cortado nos lados pela tela", () => {
    // O vídeo de 1.080 × 1.920 aparece em 400 × 600: sobra altura, cortada em cima e embaixo.
    const area = cardArea({ width: 1080, height: 1920 }, { width: 400, height: 600 }, guide, {
      x: 0,
      y: 0,
    });
    expect(area.width).toBeCloseTo(810);
    expect(area.height).toBeCloseTo(1131.3);
    expect(area.x).toBeCloseTo(135);
    expect(area.y).toBeCloseTo((1920 - 1131.3) / 2);
  });

  it("acha a moldura em um vídeo deitado", () => {
    const area = cardArea({ width: 1920, height: 1080 }, { width: 400, height: 600 }, guide, {
      x: 0,
      y: 0,
    });
    expect(area.height).toBeCloseTo((419 / 600) * 1080);
    expect(area.x + area.width / 2).toBeCloseTo(960);
  });

  it("põe a folga em volta, em proporção da carta", () => {
    const area = cardArea({ width: 400, height: 600 }, { width: 400, height: 600 }, guide, {
      x: 0.1,
      y: 0.2,
    });
    expect(area.width).toBeCloseTo(360);
    expect(area.height).toBeCloseTo(586.6);
  });
});

describe("toCameraProblem", () => {
  it("separa permissão negada, sem câmera e câmera em uso", () => {
    const named = (name: string) => new DOMException("", name);
    expect(toCameraProblem(named("NotAllowedError"))).toBe("denied");
    expect(toCameraProblem(named("NotFoundError"))).toBe("missing");
    expect(toCameraProblem(named("NotReadableError"))).toBe("busy");
    expect(toCameraProblem(new Error("outro"))).toBe("busy");
  });
});
