// O que transforma as saídas dos dois modelos em texto. Sem câmera nem navegador, para ser testável.

/** Uma linha de texto no mapa do detector: centro, tamanho e inclinação, em radianos. */
export type Line = { x: number; y: number; width: number; height: number; angle: number };

export type ReadText = {
  text: string;
  /** Confiança média das letras, de 0 a 1. */
  score: number;
};

/** O que o leitor devolve de um quadro, de cima para baixo. */
export type CardText = { title: string[]; footer: string[] };

/** A posição zero do modelo é "nenhuma letra", e a última, o espaço; o arquivo não traz as duas. */
export const parseCharacters = (file: string) => ["", ...file.replace(/\n$/, "").split("\n"), " "];

/** `data` traz, em cada passo da esquerda para a direita, a chance de cada caractere. */
export function decodeText(
  data: Float32Array,
  steps: number,
  classes: number,
  characters: string[],
): ReadText {
  let text = "";
  let sum = 0;
  let count = 0;
  let previous = 0;
  for (let step = 0; step < steps; step++) {
    let best = 0;
    for (let index = 1; index < classes; index++) {
      if (data[step * classes + index]! > data[step * classes + best]!) best = index;
    }
    // A mesma letra em passos seguidos é uma só; dobrada, vem com um passo vazio no meio.
    if (best !== 0 && best !== previous) {
      text += characters[best] ?? "";
      sum += data[step * classes + best]!;
      count++;
    }
    previous = best;
  }
  return { text, score: count === 0 ? 0 : sum / count };
}

const MIN_CHANCE = 0.3;
const MIN_AVERAGE = 0.5;
const MIN_PIXELS = 40;
/** O detector marca só o miolo das letras; a linha cresce nesta proporção para caberem inteiras. */
const GROWTH = 1.6;
/** Acima disto, em radianos, é uma mancha, não uma linha inclinada. */
const MAX_TILT = 0.3;

/** `map` traz a chance de haver texto em cada ponto. */
export function findLines(map: Float32Array, width: number, height: number): Line[] {
  const seen = new Uint8Array(width * height);
  const lines: Line[] = [];
  for (let start = 0; start < map.length; start++) {
    if (seen[start] || map[start]! < MIN_CHANCE) continue;
    const pixels = collectPatch(map, width, start, seen);
    const average = pixels.reduce((sum, pixel) => sum + map[pixel]!, 0) / pixels.length;
    if (pixels.length >= MIN_PIXELS && average >= MIN_AVERAGE) lines.push(fitLine(pixels, width));
  }
  return lines.sort((a, b) => a.y - b.y);
}

/** Os pontos ligados ao primeiro. */
function collectPatch(map: Float32Array, width: number, start: number, seen: Uint8Array) {
  const pixels = [start];
  seen[start] = 1;
  // A lista cresce enquanto é percorrida.
  for (const pixel of pixels) {
    const column = pixel % width;
    const neighbors = [
      pixel - width,
      pixel + width,
      column > 0 ? pixel - 1 : -1,
      column < width - 1 ? pixel + 1 : -1,
    ];
    for (const next of neighbors) {
      if (next < 0 || next >= map.length || seen[next] || map[next]! < MIN_CHANCE) continue;
      seen[next] = 1;
      pixels.push(next);
    }
  }
  return pixels;
}

/** O retângulo inclinado que contém os pontos. */
function fitLine(pixels: number[], width: number): Line {
  const points = pixels.map((pixel) => [pixel % width, Math.floor(pixel / width)] as const);
  const centerX = points.reduce((sum, [x]) => sum + x, 0) / points.length;
  const centerY = points.reduce((sum, [, y]) => sum + y, 0) / points.length;

  let [xx, xy, yy] = [0, 0, 0];
  for (const [x, y] of points) {
    xx += (x - centerX) ** 2;
    xy += (x - centerX) * (y - centerY);
    yy += (y - centerY) ** 2;
  }
  const direction = 0.5 * Math.atan2(2 * xy, xx - yy);
  const angle = Math.abs(direction) > MAX_TILT ? 0 : direction;

  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  let [left, right, top, bottom] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const [x, y] of points) {
    const along = (x - centerX) * cos + (y - centerY) * sin;
    const across = -(x - centerX) * sin + (y - centerY) * cos;
    left = Math.min(left, along);
    right = Math.max(right, along);
    top = Math.min(top, across);
    bottom = Math.max(bottom, across);
  }
  const [length, thickness] = [right - left + 1, bottom - top + 1];
  const margin = (length * thickness * GROWTH) / (length + thickness);
  const [middle, level] = [(left + right) / 2, (top + bottom) / 2];
  return {
    x: centerX + middle * cos - level * sin,
    y: centerY + middle * sin + level * cos,
    width: length + margin,
    height: thickness + margin,
    angle,
  };
}
