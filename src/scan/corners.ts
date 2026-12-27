// Acha os quatro cantos da carta em um quadro. Função pura, para ser testada sem câmera.

export type Point = { x: number; y: number };
/** No sentido do relógio, a partir do canto alto à esquerda. */
export type Corners = [Point, Point, Point, Point];
/** Uma imagem em tons de cinza, uma linha após a outra. */
export type GrayImage = { data: Uint8Array; width: number; height: number };
export type Area = { x: number; y: number; width: number; height: number };

/** Largura com que a imagem deve chegar aqui: os números abaixo foram medidos nela. */
export const CORNERS_WIDTH = 400;

/** Largura sobre altura, já sem a perspectiva; a carta tem 63 por 88 mm. */
const RATIO = { min: 0.671, max: 0.781 };
/** Quanto um lado pode ser menor que o oposto. */
const MIN_SIDES = 0.6;
/** Até onde cada canto pode estar do canto da moldura, em proporção da largura dela. */
const REACH = 0.45;
/** Distância focal suposta, em proporção da diagonal: a de uma câmera comum de celular. */
const FOCUS = 0.6;
/** Quanto a mancha preenche do quadrilátero em volta dela. Só os cantos arredondados ficam de fora. */
const MIN_FILL = 0.94;
/** Pontos na borda da imagem a partir dos quais a mancha é o fundo. */
const MAX_AT_EDGE = 14;
/** Mudança de tom que conta como borda e parte de cada lado que precisa estar sobre uma. */
const MIN_EDGE = 20;
const MIN_ON_EDGE = 0.6;
/** Contornos examinados em cada separação, dos maiores para os menores. */
const MAX_OUTLINES = 6;

/** Os cantos da carta que está na moldura, ou nada. A maior forma de carta vence. */
export function findCorners(image: GrayImage, guide: Area): Corners | null {
  const target: Corners = [
    { x: guide.x, y: guide.y },
    { x: guide.x + guide.width, y: guide.y },
    { x: guide.x + guide.width, y: guide.y + guide.height },
    { x: guide.x, y: guide.y + guide.height },
  ];
  let best: Corners | null = null;
  let bestSize = 0;
  const smooth = boxAverage(image.data, image.width, image.height, 1);
  const edges = edgeStrength(smooth, image.width, image.height);
  for (const mask of separate({ ...image, data: smooth }, edges)) {
    for (const outline of findOutlines(mask, image, guide)) {
      const corners = fitCorners(outline, image.width, target);
      if (!corners || !isCard(corners, image, target, REACH * guide.width)) continue;
      const size = sizeOf(corners);
      if (size > bestSize && isOnEdges(corners, edges, image)) [best, bestSize] = [corners, size];
    }
  }
  return best;
}

/** Leva um ponto da carta, de 0 a 1 em cada direção, ao lugar dele na imagem, com a perspectiva. */
export function placeOnCard([a, b, c, d]: Corners): (u: number, v: number) => Point {
  const right = { x: b.x - c.x, y: b.y - c.y };
  const left = { x: d.x - c.x, y: d.y - c.y };
  const bend = { x: a.x - b.x + c.x - d.x, y: a.y - b.y + c.y - d.y };
  const scale = cross(right, left);
  const g = cross(bend, left) / scale;
  const h = cross(right, bend) / scale;
  const across = { x: b.x - a.x + g * b.x, y: b.y - a.y + g * b.y };
  const down = { x: d.x - a.x + h * d.x, y: d.y - a.y + h * d.y };
  return (u, v) => {
    const depth = g * u + h * v + 1;
    return {
      x: (across.x * u + down.x * v + a.x) / depth,
      y: (across.y * u + down.y * v + a.y) / depth,
    };
  };
}

/**
 * Separa a carta do fundo de vários modos, porque nenhum serve para toda mesa. Cada máscara tem 1 e 0;
 * a carta pode estar em qualquer um dos dois.
 */
function* separate({ data, width, height }: GrayImage, edges: Uint16Array): Generator<Uint8Array> {
  for (const [low, high] of [
    [50, 150],
    [15, 45],
  ] as const) {
    yield close(strongEdges(edges, width, height, low, high), width, height, 2);
  }
  const around = boxAverage(data, width, height, 17);
  const darker = data.map((tone, index) => (tone < around[index]! - 2 ? 1 : 0));
  yield open(darker, width, height, 1);
}

/** Média de cada ponto com os vizinhos até `radius`. */
function boxAverage(data: Uint8Array, width: number, height: number, radius: number) {
  const stride = width + 1;
  const sums = new Uint32Array(stride * (height + 1));
  for (let y = 0; y < height; y++) {
    let row = 0;
    for (let x = 0; x < width; x++) {
      row += data[y * width + x]!;
      sums[(y + 1) * stride + x + 1] = sums[y * stride + x + 1]! + row;
    }
  }
  const result = new Uint8Array(data.length);
  for (let y = 0; y < height; y++) {
    const [top, bottom] = [Math.max(0, y - radius), Math.min(height, y + radius + 1)];
    for (let x = 0; x < width; x++) {
      const [left, right] = [Math.max(0, x - radius), Math.min(width, x + radius + 1)];
      const sum =
        sums[bottom * stride + right]! -
        sums[top * stride + right]! -
        sums[bottom * stride + left]! +
        sums[top * stride + left]!;
      result[y * width + x] = sum / ((bottom - top) * (right - left)) + 0.5;
    }
  }
  return result;
}

/** Quanto o tom muda em volta de cada ponto (operador de Sobel). */
function edgeStrength(data: Uint8Array, width: number, height: number) {
  const result = new Uint16Array(data.length);
  for (let y = 1; y < height - 1; y++) {
    for (let at = y * width + 1; at < (y + 1) * width - 1; at++) {
      const [topLeft, topRight] = [data[at - width - 1]!, data[at - width + 1]!];
      const [bottomLeft, bottomRight] = [data[at + width - 1]!, data[at + width + 1]!];
      const across =
        topRight + 2 * data[at + 1]! + bottomRight - topLeft - 2 * data[at - 1]! - bottomLeft;
      const down =
        bottomLeft +
        2 * data[at + width]! +
        bottomRight -
        topLeft -
        2 * data[at - width]! -
        topRight;
      result[at] = Math.abs(across) + Math.abs(down);
    }
  }
  return result;
}

/** As bordas acima de `low` ligadas a alguma acima de `high`: um ruído isolado não passa. */
function strongEdges(edges: Uint16Array, width: number, height: number, low: number, high: number) {
  const mask = new Uint8Array(edges.length);
  const queue = new Int32Array(edges.length);
  let end = 0;
  for (let at = 0; at < edges.length; at++) {
    if (edges[at]! > high) {
      mask[at] = 1;
      queue[end++] = at;
    }
  }
  for (let next = 0; next < end; next++) {
    const at = queue[next]!;
    // A borda da imagem nunca é uma borda, então os vizinhos sempre existem.
    for (const neighbor of [at - 1, at + 1, at - width, at + width]) {
      if (mask[neighbor] || edges[neighbor]! <= low) continue;
      mask[neighbor] = 1;
      queue[end++] = neighbor;
    }
  }
  return mask;
}

/** Une manchas separadas por pouco. */
const close = (mask: Uint8Array, width: number, height: number, radius: number) =>
  spread(spread(mask, width, height, radius, 1), width, height, radius, 0);
/** Desfaz ligações finas entre manchas. */
const open = (mask: Uint8Array, width: number, height: number, radius: number) =>
  spread(spread(mask, width, height, radius, 0), width, height, radius, 1);

/** Aumenta em `radius` pontos, para todos os lados, as áreas que têm `value`. */
function spread(mask: Uint8Array, width: number, height: number, radius: number, value: 0 | 1) {
  const rows = new Uint8Array(mask.length).fill(1 - value);
  for (let y = 0; y < height; y++) {
    let until = -1;
    for (let x = 0; x < width + radius; x++) {
      if (x < width && mask[y * width + x] === value) until = x + 2 * radius;
      if (x >= radius && x <= until) rows[y * width + x - radius] = value;
    }
  }
  const result = new Uint8Array(mask.length).fill(1 - value);
  const until = new Int32Array(width).fill(-1);
  for (let y = 0; y < height + radius; y++) {
    for (let x = 0; x < width; x++) {
      if (y < height && rows[y * width + x] === value) until[x] = y + 2 * radius;
      if (y >= radius && y <= until[x]!) result[(y - radius) * width + x] = value;
    }
  }
  return result;
}

type Patch = { id: number; start: number; size: number };

/** O contorno de fora das maiores manchas que poderiam ser a carta. */
function findOutlines(mask: Uint8Array, { width, height }: GrayImage, guide: Area): Point[][] {
  const ids = new Int32Array(mask.length);
  const stack = new Int32Array(mask.length);
  const patches: Patch[] = [];
  const reach = REACH * guide.width;
  let id = 0;
  for (let start = 0; start < mask.length; start++) {
    if (ids[start] !== 0) continue;
    const value = mask[start]!;
    ids[start] = ++id;
    stack[0] = start;
    let count = 1;
    let atEdge = 0;
    let [left, right, top, bottom] = [width, 0, height, 0];
    while (count > 0) {
      const at = stack[--count]!;
      const x = at % width;
      const y = (at - x) / width;
      if (x < left) left = x;
      if (x > right) right = x;
      if (y < top) top = y;
      if (y > bottom) bottom = y;
      if (x === 0 || y === 0 || x === width - 1 || y === height - 1) atEdge++;
      if (x > 0 && ids[at - 1] === 0 && mask[at - 1] === value) {
        ids[at - 1] = id;
        stack[count++] = at - 1;
      }
      if (x < width - 1 && ids[at + 1] === 0 && mask[at + 1] === value) {
        ids[at + 1] = id;
        stack[count++] = at + 1;
      }
      if (y > 0 && ids[at - width] === 0 && mask[at - width] === value) {
        ids[at - width] = id;
        stack[count++] = at - width;
      }
      if (y < height - 1 && ids[at + width] === 0 && mask[at + width] === value) {
        ids[at + width] = id;
        stack[count++] = at + width;
      }
    }
    if (atEdge >= MAX_AT_EDGE) continue;
    // Descarta cedo o que é pequeno ou longe demais para ter os cantos perto dos da moldura.
    const near =
      Math.abs(left - guide.x) <= reach &&
      Math.abs(right - guide.x - guide.width) <= reach &&
      Math.abs(top - guide.y) <= reach &&
      Math.abs(bottom - guide.y - guide.height) <= reach;
    if (near) patches.push({ id, start, size: (right - left) * (bottom - top) });
  }
  return patches
    .sort((a, b) => b.size - a.size)
    .slice(0, MAX_OUTLINES)
    .map((patch) => trace(ids, patch, width, height));
}

/** Os oito vizinhos, no sentido contrário ao do relógio, a partir da direita. */
const STEPS_X = [1, 1, 0, -1, -1, -1, 0, 1];
const STEPS_Y = [0, -1, -1, -1, 0, 1, 1, 1];

/** Percorre a borda de fora de uma mancha até voltar ao começo. */
function trace(ids: Int32Array, { id, start }: Patch, width: number, height: number): Point[] {
  const first = { x: start % width, y: Math.floor(start / width) };
  const points = [first];
  let { x, y } = first;
  let direction = 7;
  let firstDirection = -1;
  for (let count = 0; count < 4 * (width + height) * 4; count++) {
    let turn = direction % 2 === 0 ? direction + 7 : direction + 6;
    let tries = 0;
    for (; tries < 8; tries++, turn++) {
      const [nextX, nextY] = [x + STEPS_X[turn % 8]!, y + STEPS_Y[turn % 8]!];
      const inside = nextX >= 0 && nextX < width && nextY >= 0 && nextY < height;
      if (inside && ids[nextY * width + nextX] === id) break;
    }
    if (tries === 8) break;
    direction = turn % 8;
    if (x === first.x && y === first.y) {
      if (direction === firstDirection) break;
      if (firstDirection < 0) firstDirection = direction;
    }
    x += STEPS_X[direction]!;
    y += STEPS_Y[direction]!;
    points.push({ x, y });
  }
  return points;
}

/** Os quatro cantos de um contorno, com precisão maior que a de um ponto, ou nada. */
function fitCorners(outline: Point[], width: number, target: Corners): Corners | null {
  const hull = convexHull(outline);
  const rough = toFourSides(hull);
  if (!rough || sizeOf(hull) < MIN_FILL * sizeOf(rough)) return null;
  const sides: Line[] = [];
  for (let index = 0; index < 4; index++) {
    const side = fitSide(outline, rough[index]!, rough[(index + 1) % 4]!, 0.02 * width);
    if (!side) return null;
    sides.push(side);
  }
  const corners: Point[] = [];
  for (let index = 0; index < 4; index++) {
    const corner = meet(sides[(index + 3) % 4]!, sides[index]!);
    if (!corner) return null;
    corners.push(corner);
  }
  return startAt(corners, target);
}

/** O contorno sem reentrâncias, no sentido do relógio na tela. */
function convexHull(points: Point[]): Point[] {
  const sorted = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  const half = (ordered: Point[]) => {
    const chain: Point[] = [];
    for (const point of ordered) {
      while (chain.length > 1 && turnOf(chain.at(-2)!, chain.at(-1)!, point) <= 0) chain.pop();
      chain.push(point);
    }
    return chain.slice(0, -1);
  };
  return [...half(sorted), ...half(sorted.reverse())];
}

/**
 * Tira do polígono, um a um, os lados que menos fazem falta, prolongando os vizinhos até se cruzarem. Os
 * cantos arredondados viram vértices.
 */
function toFourSides(hull: Point[]): Point[] | null {
  const points = [...hull];
  while (points.length > 4) {
    let best = null as { index: number; point: Point; cost: number } | null;
    for (let index = 0; index < points.length; index++) {
      const at = (offset: number) => points[(index + offset + points.length) % points.length]!;
      const [before, start, end, after] = [at(-1), at(0), at(1), at(2)];
      const point = meet(lineThrough(before, start), lineThrough(end, after));
      // Os vizinhos só se cruzam do lado de fora se, juntos, viram menos de meia volta.
      if (!point || turnOf(start, point, end) <= 0) continue;
      const cost = turnOf(start, point, end);
      if (!best || cost < best.cost) best = { index, point, cost };
    }
    if (!best) return null;
    points[best.index] = best.point;
    points.splice((best.index + 1) % points.length, 1);
  }
  return points.length === 4 ? points : null;
}

/** Ajusta uma reta ao meio de um lado: perto dos cantos, a carta é arredondada. */
function fitSide(outline: Point[], start: Point, end: Point, tolerance: number): Line | null {
  const length = Math.hypot(end.x - start.x, end.y - start.y);
  if (length < 1) return null;
  const direction = { x: (end.x - start.x) / length, y: (end.y - start.y) / length };
  let near = outline.filter(({ x, y }) => {
    const offset = { x: x - start.x, y: y - start.y };
    const along = (offset.x * direction.x + offset.y * direction.y) / length;
    return along > 0.12 && along < 0.88 && Math.abs(cross(offset, direction)) < tolerance;
  });
  let line: Line | null = null;
  // Na segunda vez, sem os pontos que fogem da primeira reta.
  for (const limit of [1.5, 0]) {
    if (near.length < 0.3 * length) return null;
    line = fitLine(near);
    const { point, direction: along } = line;
    near = near.filter(
      ({ x, y }) => Math.abs(cross({ x: x - point.x, y: y - point.y }, along)) < limit,
    );
  }
  return line;
}

type Line = { point: Point; direction: Point };

const lineThrough = (a: Point, b: Point): Line => ({
  point: a,
  direction: { x: b.x - a.x, y: b.y - a.y },
});

/** A reta que passa mais perto de todos os pontos. */
function fitLine(points: Point[]): Line {
  const point = {
    x: points.reduce((sum, { x }) => sum + x, 0) / points.length,
    y: points.reduce((sum, { y }) => sum + y, 0) / points.length,
  };
  let [xx, xy, yy] = [0, 0, 0];
  for (const { x, y } of points) {
    xx += (x - point.x) ** 2;
    xy += (x - point.x) * (y - point.y);
    yy += (y - point.y) ** 2;
  }
  const angle = 0.5 * Math.atan2(2 * xy, xx - yy);
  return { point, direction: { x: Math.cos(angle), y: Math.sin(angle) } };
}

function meet(a: Line, b: Line): Point | null {
  const slant = cross(a.direction, b.direction);
  if (Math.abs(slant) < 1e-9) return null;
  const between = { x: b.point.x - a.point.x, y: b.point.y - a.point.y };
  const distance = cross(between, b.direction) / slant;
  return {
    x: a.point.x + distance * a.direction.x,
    y: a.point.y + distance * a.direction.y,
  };
}

/** Começa pelo canto que deixa todos mais perto dos da moldura. */
function startAt(points: Point[], target: Corners): Corners {
  const turned = [0, 1, 2, 3].map((first) => target.map((_, i) => points[(first + i) % 4]!));
  const costs = turned.map((corners) => farthest(corners, target));
  return turned[costs.indexOf(Math.min(...costs))] as Corners;
}

const farthest = (points: Point[], target: Corners) =>
  Math.max(...points.map(({ x, y }, i) => Math.hypot(x - target[i]!.x, y - target[i]!.y)));

function isCard(corners: Corners, image: GrayImage, target: Corners, reach: number) {
  if (farthest(corners, target) > reach) return false;
  const convex = corners.every(
    (corner, i) => turnOf(corner, corners[(i + 1) % 4]!, corners[(i + 2) % 4]!) > 0,
  );
  if (!convex) return false;
  const [top, right, bottom, left] = corners.map((corner, i) => {
    const next = corners[(i + 1) % 4]!;
    return Math.hypot(next.x - corner.x, next.y - corner.y);
  }) as [number, number, number, number];
  const alike = (a: number, b: number) => Math.min(a, b) >= MIN_SIDES * Math.max(a, b);
  if (!alike(top, bottom) || !alike(left, right)) return false;
  const ratio = ratioOf(corners, image);
  return ratio >= RATIO.min && ratio <= RATIO.max;
}

/** O contraste local cria contornos onde não há borda: estes não passam. */
function isOnEdges(corners: Corners, edges: Uint16Array, { width, height }: GrayImage) {
  const samples = 30;
  return corners.every((start, index) => {
    const end = corners[(index + 1) % 4]!;
    let found = 0;
    for (let sample = 0; sample < samples; sample++) {
      const along = 0.1 + (0.8 * sample) / (samples - 1);
      const x = Math.round(start.x + along * (end.x - start.x));
      const y = Math.round(start.y + along * (end.y - start.y));
      // Na beira da imagem não há borda medida, então um lado que sai dela não passa.
      if (x < 2 || y < 2 || x >= width - 2 || y >= height - 2) continue;
      let strongest = 0;
      for (let row = y - 1; row <= y + 1; row++) {
        for (let column = x - 1; column <= x + 1; column++) {
          strongest = Math.max(strongest, edges[row * width + column]!);
        }
      }
      if (strongest >= MIN_EDGE) found++;
    }
    return found >= MIN_ON_EDGE * samples;
  });
}

/** Largura sobre altura do retângulo que, visto por uma câmera, dá estes quatro cantos. */
function ratioOf(corners: Corners, { width, height }: GrayImage) {
  const focus = FOCUS * Math.hypot(width, height);
  const [a, b, c, d] = corners.map(({ x, y }) => ({
    x: (x - width / 2) / focus,
    y: (y - height / 2) / focus,
  })) as Corners;
  // Os lados do retângulo no espaço, a menos da mesma escala: a profundidade de b e d em relação à de a.
  const nearB = turnOf(a, c, d) / turnOf(b, c, d);
  const nearD = turnOf(a, c, b) / turnOf(d, c, b);
  const across = Math.hypot(nearB * b.x - a.x, nearB * b.y - a.y, nearB - 1);
  const down = Math.hypot(nearD * d.x - a.x, nearD * d.y - a.y, nearD - 1);
  return across / down;
}

const cross = (a: Point, b: Point) => a.x * b.y - a.y * b.x;
/** Positivo se, na tela, o caminho de `a` a `c` por `b` vira no sentido do relógio. */
const turnOf = (a: Point, b: Point, c: Point) =>
  (b.x - a.x) * (c.y - b.y) - (b.y - a.y) * (c.x - b.x);

const sizeOf = (points: Point[]) =>
  Math.abs(
    points.reduce((sum, point, i) => sum + cross(point, points[(i + 1) % points.length]!), 0),
  ) / 2;
