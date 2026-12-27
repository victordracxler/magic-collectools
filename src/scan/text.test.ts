import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { decodeText, findLines, parseCharacters } from "./text";

const characters = parseCharacters(readFileSync("src/scan/models/characters.txt", "utf8"));

/** O que o modelo devolve para um texto: em cada passo, a chance de cada caractere. */
function output(steps: string[], confidence = 0.9) {
  const classes = characters.length;
  const data = new Float32Array(steps.length * classes);
  steps.forEach((step, index) => {
    const position = step === "" ? 0 : characters.indexOf(step);
    expect(position, `"${step}" está no dicionário`).toBeGreaterThanOrEqual(0);
    data[index * classes + position] = confidence;
  });
  return { data, steps: steps.length, classes };
}

describe("decodeText", () => {
  it("lê os acentos com o dicionário alinhado ao modelo", () => {
    // Um a mais que as saídas do modelo desloca todas as letras: 6.904, o vazio e o espaço.
    expect(characters).toHaveLength(6906);
    const { data, steps, classes } = output([..."Áugure de Crânios"]);
    expect(decodeText(data, steps, classes, characters).text).toBe("Áugure de Crânios");
  });

  it("junta passos repetidos, mas mantém a letra dobrada", () => {
    const { data, steps, classes } = output(["F", "F", "o", "", "r", "r", "", "r", "e"]);
    expect(decodeText(data, steps, classes, characters).text).toBe("Forre");
  });

  it("dá a confiança média das letras, e zero sem texto", () => {
    const read = output(["R", "a", "i", "o"], 0.8);
    expect(decodeText(read.data, read.steps, read.classes, characters).score).toBeCloseTo(0.8);
    const empty = output(["", ""]);
    expect(decodeText(empty.data, empty.steps, empty.classes, characters)).toEqual({
      text: "",
      score: 0,
    });
  });
});

/** Um mapa com uma faixa de texto, girada em graus em torno do centro dela. */
function mapWith(bands: { x: number; y: number; width: number; height: number; tilt?: number }[]) {
  const [width, height] = [320, 96];
  const map = new Float32Array(width * height);
  for (const band of bands) {
    const angle = ((band.tilt ?? 0) * Math.PI) / 180;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const [dx, dy] = [x - band.x, y - band.y];
        const along = dx * Math.cos(angle) + dy * Math.sin(angle);
        const across = -dx * Math.sin(angle) + dy * Math.cos(angle);
        if (Math.abs(along) <= band.width / 2 && Math.abs(across) <= band.height / 2) {
          map[y * width + x] = 0.9;
        }
      }
    }
  }
  return { map, width, height };
}

describe("findLines", () => {
  it("acha as linhas de cima para baixo, com folga em volta", () => {
    const { map, width, height } = mapWith([
      { x: 100, y: 70, width: 120, height: 10 },
      { x: 160, y: 20, width: 200, height: 14 },
    ]);
    const lines = findLines(map, width, height);
    expect(lines.map(({ y }) => Math.round(y))).toEqual([20, 70]);
    expect(lines[0]!.width).toBeGreaterThan(200);
    expect(lines[0]!.height).toBeGreaterThan(14);
  });

  it("mede a inclinação da linha", () => {
    const { map, width, height } = mapWith([{ x: 160, y: 48, width: 240, height: 14, tilt: 3 }]);
    const [line] = findLines(map, width, height);
    expect((line!.angle * 180) / Math.PI).toBeCloseTo(3, 0);
    expect(line!.height).toBeLessThan(40);
  });

  it("ignora manchas pequenas e um mapa vazio", () => {
    const { map, width, height } = mapWith([{ x: 50, y: 50, width: 4, height: 4 }]);
    expect(findLines(map, width, height)).toEqual([]);
    expect(findLines(new Float32Array(width * height), width, height)).toEqual([]);
  });
});
