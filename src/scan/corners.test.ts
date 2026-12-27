import { describe, expect, it } from "vitest";

import { findCorners, placeOnCard, type Corners, type Point } from "./corners";

const [WIDTH, HEIGHT] = [400, 711];
/** A moldura da tela, na mesma proporção em que ela aparece no vídeo. */
const GUIDE = { x: 43, y: 136, width: 314, height: 439 };
const CARD_RATIO = 63 / 88;

const BACKGROUNDS = {
  claro: () => 215,
  escuro: () => 60,
  estampado: (x: number, y: number) =>
    120 + 45 * Math.sin(x / 7 + Math.sin(y / 23) * 2) + 25 * Math.sin((x + y) / 11),
};
type Background = (x: number, y: number) => number;

/** Borda preta, fundo claro, arte e linhas de texto: o bastante para haver contornos por dentro. */
function cardTone(u: number, v: number) {
  if (u < 0.045 || u > 0.955 || v < 0.035 || v > 0.93) return 18;
  if (v > 0.12 && v < 0.55 && u > 0.08 && u < 0.92)
    return 90 + 60 * Math.sin(u * 19) * Math.cos(v * 23);
  if (v > 0.63 && v < 0.88 && u > 0.1 && u < 0.85 && Math.floor(v * 60) % 2 === 0) return 60;
  return 195;
}

function draw(background: Background, cards: Corners[], tone = cardTone) {
  let seed = 7;
  const noise = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 10;
  const data = new Uint8Array(WIDTH * HEIGHT);
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) data[y * WIDTH + x] = background(x, y) + noise();
  }
  for (const corners of cards) {
    const place = placeOnCard(corners);
    for (let v = 0; v <= 1; v += 0.0007) {
      for (let u = 0; u <= 1; u += 0.001) {
        const { x, y } = place(u, v);
        const [column, row] = [Math.round(x), Math.round(y)];
        if (column < 0 || column >= WIDTH || row < 0 || row >= HEIGHT) continue;
        data[row * WIDTH + column] = tone(u, v) + noise();
      }
    }
  }
  return { data, width: WIDTH, height: HEIGHT };
}

/** Um retângulo visto por uma câmera, girado (graus) e inclinado para trás. */
function pose({ ratio = CARD_RATIO, scale = 1, turn = 0, lean = 0, side = 0, x = 0, y = 0 }) {
  const height = GUIDE.height * scale;
  const width = height * ratio;
  const focus = 0.6 * Math.hypot(WIDTH, HEIGHT);
  const [cos, sin] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)];
  const [tilt, swing] = [(lean * Math.PI) / 180, (side * Math.PI) / 180];
  const corner = (u: number, v: number): Point => {
    const [a, b] = [u * width, v * height];
    const [turnedX, turnedY] = [a * cos - b * sin, a * sin + b * cos];
    const depth = turnedY * Math.sin(tilt) + turnedX * Math.sin(swing);
    const near = focus / (focus + depth);
    return {
      x: WIDTH / 2 + x + turnedX * Math.cos(swing) * near,
      y: HEIGHT / 2 + y + turnedY * Math.cos(tilt) * near,
    };
  };
  return [corner(-0.5, -0.5), corner(0.5, -0.5), corner(0.5, 0.5), corner(-0.5, 0.5)] as Corners;
}

/** O maior erro entre os quatro cantos, em proporção da largura da moldura. */
const error = (found: Corners | null, expected: Corners) =>
  found === null
    ? Infinity
    : Math.max(...found.map(({ x, y }, i) => Math.hypot(x - expected[i]!.x, y - expected[i]!.y))) /
      GUIDE.width;

describe("findCorners", () => {
  const poses = {
    alinhada: pose({}),
    girada: pose({ turn: 12 }),
    "girada para o outro lado": pose({ turn: -9, x: 10 }),
    longe: pose({ scale: 0.75, x: -20, y: 25 }),
    perto: pose({ scale: 1.18 }),
    "inclinada para trás": pose({ scale: 0.85, lean: 25, turn: 4 }),
    "inclinada para o lado": pose({ side: 22, scale: 0.9 }),
  };
  for (const [name, background] of Object.entries(BACKGROUNDS)) {
    it.each(Object.entries(poses))(`acha a carta %s em fundo ${name}`, (_, expected) => {
      expect(error(findCorners(draw(background, [expected]), GUIDE), expected)).toBeLessThan(0.03);
    });
  }

  it("não aceita o que não tem a proporção de uma carta", () => {
    for (const shape of [pose({ ratio: 9 / 16 }), pose({ ratio: 1, scale: 0.75 })]) {
      const image = draw(BACKGROUNDS.claro, [shape], () => 30);
      expect(findCorners(image, GUIDE)).toBeNull();
    }
  });

  it("não aceita uma carta deitada", () => {
    const image = draw(BACKGROUNDS.claro, [pose({ turn: 90, scale: 0.8 })]);
    expect(findCorners(image, GUIDE)).toBeNull();
  });

  it("ignora a carta ao lado da moldura", () => {
    const beside = pose({ scale: 0.45, x: 125, y: -215 });
    expect(findCorners(draw(BACKGROUNDS.claro, [beside]), GUIDE)).toBeNull();

    const inside = pose({ scale: 0.7, x: -25, y: 45 });
    const both = draw(BACKGROUNDS.claro, [beside, inside]);
    expect(error(findCorners(both, GUIDE), inside)).toBeLessThan(0.03);
  });

  it("não acha nada sem carta", () => {
    for (const background of Object.values(BACKGROUNDS)) {
      expect(findCorners(draw(background, []), GUIDE)).toBeNull();
    }
    const flat = { data: new Uint8Array(WIDTH * HEIGHT).fill(128), width: WIDTH, height: HEIGHT };
    expect(findCorners(flat, GUIDE)).toBeNull();
  });
});

describe("placeOnCard", () => {
  it("leva cada ponto da carta ao lugar dele na imagem", () => {
    const corners = pose({ lean: 25, side: 10, turn: 8 });
    const place = placeOnCard(corners);
    const ends = [place(0, 0), place(1, 0), place(1, 1), place(0, 1)];
    ends.forEach(({ x, y }, index) => {
      expect(x).toBeCloseTo(corners[index]!.x);
      expect(y).toBeCloseTo(corners[index]!.y);
    });
    // O meio da carta é onde as diagonais se cruzam, e não a média dos cantos.
    const middle = place(0.5, 0.5);
    const [first, , third] = corners;
    const cross =
      (third.x - first.x) * (middle.y - first.y) - (third.y - first.y) * (middle.x - first.x);
    expect(cross / Math.hypot(third.x - first.x, third.y - first.y)).toBeCloseTo(0);
  });

  it("sem perspectiva, só estica", () => {
    const place = placeOnCard([
      { x: 10, y: 20 },
      { x: 110, y: 20 },
      { x: 110, y: 220 },
      { x: 10, y: 220 },
    ]);
    expect(place(0.25, 0.5)).toEqual({ x: 35, y: 120 });
  });
});
