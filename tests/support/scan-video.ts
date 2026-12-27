import type { Page } from "@playwright/test";

export type DrawnCard = {
  title: string;
  footer?: string[];
  /** Inclinação, em graus. */
  tilt?: number;
  /** Tamanho em relação à moldura. */
  scale?: number;
  /** Quanto está abaixo do centro, em proporção da altura. */
  drop?: number;
  /** Da cor da mesa, sem borda à vista. */
  hidden?: boolean;
};

declare global {
  interface Window {
    showCard: (card: DrawnCard | null) => void;
    cameraTracks: MediaStreamTrack[];
  }
}

/**
 * Troca a câmera por um vídeo de cartas desenhadas aqui: o repositório não leva imagens oficiais. O
 * resto do caminho, do vídeo ao texto, é o de verdade. Chame antes de abrir a página.
 */
export const fakeCamera = (page: Page) =>
  page.addInitScript(() => {
    const [width, height] = [1080, 1920];
    // Do tamanho da moldura da tela: 88% da altura visível, em uma área de 4 por 5.
    const card = { width: 850, height: 1188 };
    let shown: DrawnCard | null = null;
    window.showCard = (next) => void (shown = next);
    window.cameraTracks = [];

    const canvas = document.createElement("canvas");
    Object.assign(canvas, { width, height });
    const context = canvas.getContext("2d")!;
    const draw = () => {
      context.fillStyle = shown?.hidden ? "#d9d2c0" : "#6b5a4c";
      context.fillRect(0, 0, width, height);
      if (shown) {
        const { title, footer = [], tilt = 0, scale = 1, drop = 0, hidden } = shown;
        context.save();
        context.translate(width / 2, height / 2 + drop * card.height);
        context.rotate((tilt * Math.PI) / 180);
        context.scale(scale, scale);
        context.translate(-card.width / 2, -card.height / 2);
        context.fillStyle = hidden ? "#d9d2c0" : "#15130f";
        context.fillRect(0, 0, card.width, card.height);
        context.fillStyle = "#d9d2c0";
        context.fillRect(40, 40, card.width - 80, 1050);
        context.fillStyle = "#7d8f72";
        context.fillRect(60, 135, card.width - 120, 480);
        context.fillStyle = "#15130f";
        context.font = "600 46px serif";
        context.fillText(title, 65, 100);
        context.fillStyle = hidden ? "#15130f" : "#ffffff";
        context.font = "500 24px sans-serif";
        footer.forEach((line, index) => context.fillText(line, 50, 1122 + index * 30));
        context.restore();
      }
      requestAnimationFrame(draw);
    };
    draw();

    navigator.mediaDevices.getUserMedia = async () => {
      const stream = canvas.captureStream(30);
      window.cameraTracks.push(...stream.getTracks());
      return stream;
    };
  });
