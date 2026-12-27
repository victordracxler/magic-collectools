/// <reference lib="webworker" />
import * as ort from "onnxruntime-web/wasm";

import { ASSET_SIZES, loadAssets } from "./assets";
import { CORNERS_WIDTH, findCorners, placeOnCard, type Area, type Corners } from "./corners";
import type { ReaderReply, ReaderRequest } from "./reader-messages";
import { decodeText, findLines, parseCharacters, type Line } from "./text";

declare const self: DedicatedWorkerGlobalScope;

/** O build devolve endereços relativos, e o que fica guardado no aparelho é procurado pelo completo. */
const absolute = ({ href }: URL) => new URL(href, self.location.origin).href;
const URLS = {
  detector: absolute(new URL("./models/det.onnx", import.meta.url)),
  recognizer: absolute(new URL("./models/rec.onnx", import.meta.url)),
  characters: absolute(new URL("./models/characters.txt", import.meta.url)),
  runtime: absolute(new URL("onnxruntime-web/ort-wasm-simd-threaded.wasm", import.meta.url)),
};

type Band = { left: number; top: number; width: number; height: number; pixels: number };
/**
 * Onde o texto fica, em proporção da carta. Sem os cantos, há folga para ela não estar bem no lugar da
 * moldura; o rodapé tem mais, porque é ele que sai quando a carta está perto demais.
 */
const LOOSE_BANDS = {
  title: { left: -0.03, top: -0.02, width: 1.06, height: 0.16, pixels: 640 },
  footer: { left: -0.08, top: 0.85, width: 1.16, height: 0.36, pixels: 896 },
};
/** Com os cantos, a folga cobre o erro deles: às vezes, o que foi achado é a linha de dentro da borda. */
const BANDS = {
  title: { left: -0.03, top: -0.03, width: 1.06, height: 0.16, pixels: 640 },
  footer: { left: -0.03, top: 0.89, width: 1.06, height: 0.17, pixels: 896 },
};
const CARD_RATIO = 63 / 88;

/** Abaixo disto, o que o modelo leu costuma ser um símbolo ou um pedaço da arte. */
const MIN_SCORE = 0.6;
/** Altura das linhas e largura máxima que o segundo modelo recebe. */
const LINE_HEIGHT = 48;
const MAX_LINE_WIDTH = 1200;

type Models = {
  detector: ort.InferenceSession;
  recognizer: ort.InferenceSession;
  characters: string[];
};
let models: Models | undefined;

self.addEventListener("message", async ({ data }: MessageEvent<ReaderRequest>) => {
  try {
    if (data.type === "load") {
      models = await load();
      reply({ type: "ready" });
    } else {
      const { id, image, guide, footer } = data;
      try {
        const corners = data.corners ? locate(image, guide) : null;
        const bands = corners ? BANDS : LOOSE_BANDS;
        const read = (band: Band) =>
          readBand(corners ? flatten(image, corners, band) : crop(image, guide, band));
        const title = await read(bands.title);
        const text = { title, footer: footer ? await read(bands.footer) : [] };
        reply({ type: "text", id, reading: { text, corners: corners !== null } });
      } finally {
        image.close();
      }
    }
  } catch {
    // Sem detalhes: a mensagem de erro poderia levar o que a câmera viu.
    reply(data.type === "load" ? { type: "failed" } : { type: "unreadable", id: data.id });
  }
});

const reply = (message: ReaderReply) => self.postMessage(message);

async function load(): Promise<Models> {
  const files = await loadAssets(URLS, ASSET_SIZES, (done) => reply({ type: "progress", done }));
  // Várias threads exigiriam cabeçalhos que afetam as imagens do Scryfall (decisão 2 do design).
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.wasmBinary = files.runtime;
  const options = { executionProviders: ["wasm"] };
  return {
    detector: await ort.InferenceSession.create(files.detector, options),
    recognizer: await ort.InferenceSession.create(files.recognizer, options),
    characters: parseCharacters(new TextDecoder().decode(files.characters)),
  };
}

/** Os cantos da carta, na escala do quadro. */
function locate(image: ImageBitmap, guide: Area): Corners | null {
  const scale = CORNERS_WIDTH / image.width;
  const [width, height] = [CORNERS_WIDTH, Math.round(image.height * scale)];
  const canvas = openCanvas(width, height);
  canvas.drawImage(image, 0, 0, width, height);
  const pixels = canvas.getImageData(0, 0, width, height).data;
  const data = new Uint8Array(width * height);
  for (let at = 0; at < data.length; at++) {
    data[at] = (pixels[at * 4]! + 2 * pixels[at * 4 + 1]! + pixels[at * 4 + 2]!) / 4;
  }
  const area = {
    x: guide.x * scale,
    y: guide.y * scale,
    width: guide.width * scale,
    height: guide.height * scale,
  };
  const corners = findCorners({ data, width, height }, area);
  return corners && (corners.map(({ x, y }) => ({ x: x / scale, y: y / scale })) as Corners);
}

/** Uma faixa da carta, pronta para virar entrada dos modelos. */
type Strip = {
  width: number;
  height: number;
  whole: () => Uint8ClampedArray;
  /** Só uma linha de texto, na horizontal. */
  line: (line: Line, width: number, height: number) => Uint8ClampedArray;
};

/** O detector só aceita lados múltiplos de 32. */
const stripHeight = (width: number, ratio: number) =>
  Math.max(32, Math.round((width * ratio) / 32) * 32);

/** A faixa na posição da moldura, sem corrigir a perspectiva. */
function crop(image: ImageBitmap, guide: Area, band: Band): Strip {
  const area = {
    x: guide.x + band.left * guide.width,
    y: guide.y + band.top * guide.height,
    width: band.width * guide.width,
    height: band.height * guide.height,
  };
  const width = band.pixels;
  const height = stripHeight(width, area.height / area.width);
  return {
    width,
    height,
    whole() {
      const canvas = openCanvas(width, height);
      canvas.drawImage(image, area.x, area.y, area.width, area.height, 0, 0, width, height);
      return canvas.getImageData(0, 0, width, height).data;
    },
    line(line, lineWidth, lineHeight) {
      const canvas = openCanvas(lineWidth, lineHeight);
      canvas.scale(lineWidth / line.width, lineHeight / line.height);
      canvas.translate(line.width / 2, line.height / 2);
      canvas.rotate(-line.angle);
      canvas.translate(-line.x, -line.y);
      canvas.scale(width / area.width, height / area.height);
      canvas.drawImage(image, -area.x, -area.y);
      return canvas.getImageData(0, 0, lineWidth, lineHeight).data;
    },
  };
}

/** A faixa vista de frente. O canvas não corrige perspectiva, então cada ponto é buscado no quadro. */
function flatten(image: ImageBitmap, corners: Corners, band: Band): Strip {
  const place = placeOnCard(corners);
  const width = band.pixels;
  const height = stripHeight(width, band.height / band.width / CARD_RATIO);
  const at = (x: number, y: number) =>
    place(band.left + (x / width) * band.width, band.top + (y / height) * band.height);

  const ends = [at(0, 0), at(width, 0), at(width, height), at(0, height)];
  const left = Math.max(0, Math.floor(Math.min(...ends.map(({ x }) => x))));
  const top = Math.max(0, Math.floor(Math.min(...ends.map(({ y }) => y))));
  const right = Math.min(image.width, Math.ceil(Math.max(...ends.map(({ x }) => x))) + 1);
  const bottom = Math.min(image.height, Math.ceil(Math.max(...ends.map(({ y }) => y))) + 1);
  const [columns, rows] = [Math.max(1, right - left), Math.max(1, bottom - top)];
  const canvas = openCanvas(columns, rows);
  canvas.drawImage(image, -left, -top);
  const source = canvas.getImageData(0, 0, columns, rows).data;

  const sample = (
    outWidth: number,
    outHeight: number,
    toStrip: (x: number, y: number) => [number, number],
  ) => {
    const pixels = new Uint8ClampedArray(outWidth * outHeight * 4);
    for (let y = 0, out = 0; y < outHeight; y++) {
      for (let x = 0; x < outWidth; x++, out += 4) {
        const point = at(...toStrip(x + 0.5, y + 0.5));
        const [fromX, fromY] = [point.x - left - 0.5, point.y - top - 0.5];
        if (fromX < 0 || fromY < 0 || fromX >= columns - 1 || fromY >= rows - 1) continue;
        const [column, row] = [Math.floor(fromX), Math.floor(fromY)];
        const [partX, partY] = [fromX - column, fromY - row];
        const first = (row * columns + column) * 4;
        const below = first + columns * 4;
        for (let channel = 0; channel < 3; channel++) {
          pixels[out + channel] =
            (source[first + channel]! * (1 - partX) + source[first + channel + 4]! * partX) *
              (1 - partY) +
            (source[below + channel]! * (1 - partX) + source[below + channel + 4]! * partX) * partY;
        }
      }
    }
    return pixels;
  };
  return {
    width,
    height,
    whole: () => sample(width, height, (x, y) => [x, y]),
    line({ x, y, angle, ...line }, lineWidth, lineHeight) {
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
      return sample(lineWidth, lineHeight, (outX, outY) => {
        const along = (outX / lineWidth - 0.5) * line.width;
        const across = (outY / lineHeight - 0.5) * line.height;
        return [x + along * cos - across * sin, y + along * sin + across * cos];
      });
    },
  };
}

async function readBand(strip: Strip): Promise<string[]> {
  const { detector, recognizer, characters } = models!;
  const { width, height } = strip;
  const found = await runModel(detector, width, height, DETECTOR_COLORS, strip.whole());
  const texts: string[] = [];
  for (const line of findLines(found.data as Float32Array, width, height)) {
    const size = lineSize(line);
    const pixels = strip.line(line, size, LINE_HEIGHT);
    const output = await runModel(recognizer, size, LINE_HEIGHT, RECOGNIZER_COLORS, pixels);
    const [, steps, classes] = output.dims as [number, number, number];
    const { text, score } = decodeText(output.data as Float32Array, steps, classes, characters);
    if (score >= MIN_SCORE && text.trim()) texts.push(text.trim());
  }
  return texts;
}

function openCanvas(width: number, height: number) {
  const canvas = new OffscreenCanvas(width, height).getContext("2d", { willReadFrequently: true })!;
  canvas.imageSmoothingQuality = "high";
  return canvas;
}

const lineSize = ({ width, height }: Line) =>
  Math.min(MAX_LINE_WIDTH, Math.max(LINE_HEIGHT, Math.round((width / height) * LINE_HEIGHT)));

/** Média e desvio com que cada modelo foi treinado, na ordem azul, verde e vermelho. */
type Colors = { mean: number[]; deviation: number[] };
const DETECTOR_COLORS = { mean: [0.485, 0.456, 0.406], deviation: [0.229, 0.224, 0.225] };
const RECOGNIZER_COLORS = { mean: [0.5, 0.5, 0.5], deviation: [0.5, 0.5, 0.5] };

/** Tudo fica em memória; nada é guardado (REQ-SCA-03). */
async function runModel(
  session: ort.InferenceSession,
  width: number,
  height: number,
  { mean, deviation }: Colors,
  pixels: Uint8ClampedArray,
) {
  const area = width * height;
  const input = new Float32Array(3 * area);
  for (let pixel = 0; pixel < area; pixel++) {
    for (let channel = 0; channel < 3; channel++) {
      const value = pixels[pixel * 4 + 2 - channel]! / 255;
      input[channel * area + pixel] = (value - mean[channel]!) / deviation[channel]!;
    }
  }
  const result = await session.run({
    [session.inputNames[0]!]: new ort.Tensor("float32", input, [1, 3, height, width]),
  });
  return result[session.outputNames[0]!]!;
}
