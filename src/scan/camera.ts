import type { Area } from "./corners";
import type { Frame } from "./reader-messages";

// Todo o acesso à câmera fica aqui (REQ-PLA-10).

/** `missing` vale também para navegador sem câmera ou página sem HTTPS. */
export type CameraProblem = "denied" | "missing" | "busy";

export class CameraError extends Error {
  constructor(readonly problem: CameraProblem) {
    super(problem);
  }
}

export function toCameraProblem(error: unknown): CameraProblem {
  const name = error instanceof DOMException ? error.name : "";
  if (name === "NotAllowedError" || name === "SecurityError") return "denied";
  if (name === "NotFoundError" || name === "OverconstrainedError") return "missing";
  return "busy";
}

/** Liga a câmera traseira e a mostra em `video`. Devolve a função que a desliga. */
export async function openCamera(video: HTMLVideoElement): Promise<() => void> {
  if (!navigator.mediaDevices?.getUserMedia) throw new CameraError("missing");
  let stream: MediaStream | undefined;
  const close = () => {
    stream?.getTracks().forEach((track) => track.stop());
    video.srcObject = null;
  };
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      // O rodapé tem letras de 2 mm: abaixo de 1.080 pontos de largura, elas se perdem.
      video: {
        facingMode: { ideal: "environment" },
        width: { ideal: 1920 },
        height: { ideal: 1080 },
      },
    });
    video.srcObject = stream;
    await video.play();
    return close;
  } catch (error) {
    close();
    throw new CameraError(toCameraProblem(error));
  }
}

type Size = { width: number; height: number };

/**
 * A parte do vídeo que está dentro da moldura. O vídeo cobre a área da tela, cortado no que sobra, e a
 * moldura fica no centro dela.
 */
export function guideArea(video: Size, view: Size, guide: Size): Area {
  const scale = Math.max(view.width / video.width, view.height / video.height);
  const width = guide.width / scale;
  const height = guide.height / scale;
  return { x: (video.width - width) / 2, y: (video.height - height) / 2, width, height };
}

const areaOf = (video: HTMLVideoElement, guide: HTMLElement) =>
  guideArea(
    { width: video.videoWidth, height: video.videoHeight },
    { width: video.clientWidth, height: video.clientHeight },
    { width: guide.offsetWidth, height: guide.offsetHeight },
  );

/**
 * O quadro atual, só em memória (REQ-SCA-03). Vai inteiro, até o que a tela não mostra: uma carta perto
 * demais tem o rodapé ali.
 */
export const grabFrame = async (video: HTMLVideoElement, guide: HTMLElement): Promise<Frame> => ({
  guide: areaOf(video, guide),
  image: await createImageBitmap(video),
});

const VIEW = { width: 24, height: 32 };

/** Miniatura em tons de cinza do que está na moldura, só para perceber que a cena mudou. */
export function createViewer(video: HTMLVideoElement, guide: HTMLElement): () => Uint8Array {
  const canvas = document.createElement("canvas");
  Object.assign(canvas, VIEW);
  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  return () => {
    const { x, y, width, height } = areaOf(video, guide);
    context.drawImage(video, x, y, width, height, 0, 0, VIEW.width, VIEW.height);
    const { data } = context.getImageData(0, 0, VIEW.width, VIEW.height);
    return Uint8Array.from(
      { length: VIEW.width * VIEW.height },
      (_, pixel) => (data[pixel * 4]! + 2 * data[pixel * 4 + 1]! + data[pixel * 4 + 2]!) / 4,
    );
  };
}
