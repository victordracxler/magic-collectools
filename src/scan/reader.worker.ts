/// <reference lib="webworker" />
import * as ort from "onnxruntime-web/wasm";

import { ASSET_SIZES, loadAssets } from "./assets";
import { FRAME_MARGIN, type ReaderReply, type ReaderRequest } from "./reader-messages";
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

/**
 * Onde o texto fica, em proporção da carta, com folga para ela não estar bem no lugar. O rodapé tem
 * mais: é ele que sai da moldura quando a carta está perto demais.
 */
const BANDS = {
  title: { left: -0.03, top: -0.02, width: 1.06, height: 0.16, pixels: 640 },
  footer: { left: -0.08, top: 0.85, width: 1.16, height: 0.36, pixels: 896 },
};
type Band = (typeof BANDS)[keyof typeof BANDS];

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
      const { id, card, footer } = data;
      try {
        const title = await readBand(card, BANDS.title);
        reply({
          type: "text",
          id,
          text: { title, footer: footer ? await readBand(card, BANDS.footer) : [] },
        });
      } finally {
        card.close();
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

async function readBand(card: ImageBitmap, band: Band): Promise<string[]> {
  const { detector, recognizer, characters } = models!;
  // A imagem traz a carta com uma margem em volta.
  const scale = {
    x: card.width / (1 + 2 * FRAME_MARGIN.x),
    y: card.height / (1 + 2 * FRAME_MARGIN.y),
  };
  const area = {
    x: (band.left + FRAME_MARGIN.x) * scale.x,
    y: (band.top + FRAME_MARGIN.y) * scale.y,
    width: band.width * scale.x,
    height: band.height * scale.y,
  };
  const width = band.pixels;
  // O detector só aceita lados múltiplos de 32.
  const height = Math.max(32, Math.round((width * area.height) / area.width / 32) * 32);

  const found = await runModel(detector, width, height, DETECTOR_COLORS, (canvas) =>
    canvas.drawImage(card, area.x, area.y, area.width, area.height, 0, 0, width, height),
  );
  const texts: string[] = [];
  for (const line of findLines(found.data as Float32Array, width, height)) {
    const size = lineSize(line);
    const output = await runModel(recognizer, size, LINE_HEIGHT, RECOGNIZER_COLORS, (canvas) => {
      canvas.scale(size / line.width, LINE_HEIGHT / line.height);
      canvas.translate(line.width / 2, line.height / 2);
      canvas.rotate(-line.angle);
      canvas.translate(-line.x, -line.y);
      canvas.scale(width / area.width, height / area.height);
      canvas.drawImage(card, -area.x, -area.y);
    });
    const [, steps, classes] = output.dims as [number, number, number];
    const { text, score } = decodeText(output.data as Float32Array, steps, classes, characters);
    if (score >= MIN_SCORE && text.trim()) texts.push(text.trim());
  }
  return texts;
}

const lineSize = ({ width, height }: Line) =>
  Math.min(MAX_LINE_WIDTH, Math.max(LINE_HEIGHT, Math.round((width / height) * LINE_HEIGHT)));

/** Média e desvio com que cada modelo foi treinado, na ordem azul, verde e vermelho. */
type Colors = { mean: number[]; deviation: number[] };
const DETECTOR_COLORS = { mean: [0.485, 0.456, 0.406], deviation: [0.229, 0.224, 0.225] };
const RECOGNIZER_COLORS = { mean: [0.5, 0.5, 0.5], deviation: [0.5, 0.5, 0.5] };

/** Desenha a entrada em memória e roda o modelo; nada é guardado (REQ-SCA-03). */
async function runModel(
  session: ort.InferenceSession,
  width: number,
  height: number,
  { mean, deviation }: Colors,
  draw: (canvas: OffscreenCanvasRenderingContext2D) => void,
) {
  const canvas = new OffscreenCanvas(width, height).getContext("2d", { willReadFrequently: true })!;
  canvas.imageSmoothingQuality = "high";
  draw(canvas);
  const pixels = canvas.getImageData(0, 0, width, height).data;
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
