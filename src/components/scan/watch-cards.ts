import { identifyCard } from "@/lib/scan-client";
import { createViewer, grabFrame } from "@/scan/camera";
import { createPace, type Outcome } from "@/scan/pace";
import type { Reader } from "@/scan/reader";
import type { CardText } from "@/scan/text";
import type { IdentifiedCard } from "@/server/cards/identify";

export type SeenCard = {
  card: IdentifiedCard;
  /** Do primeiro quadro em que a carta foi reconhecida até a confirmação, em ms. */
  time: number;
  text: CardText;
};

/** Uma leitura, para quem testa saber quanto o aparelho trabalhou. */
export type ReadReport = {
  text: CardText;
  /** Quanto o leitor levou, em ms. */
  cost: number;
  known: boolean;
};

/** Quadros sem carta até considerar que ela saiu; um só pode ser um tremor. */
const FRAMES_AWAY = 2;
/** Quadros com o rodapé até desistir de achar a edição. */
const MAX_FOOTERS = 3;
/** Intervalo entre as miniaturas que dizem se a cena mudou. */
const LOOK_MS = 100;

/**
 * Lê a câmera até `signal` parar, e avisa de cada carta vista em dois quadros. Só para o primeiro
 * teste com cartas reais (tarefa 2.4): a contagem definitiva virá em `src/scan/session.ts`.
 */
export async function watchCards({
  video,
  guide,
  reader,
  signal,
  onRead,
  onCard,
  onConnection,
}: {
  video: HTMLVideoElement;
  guide: HTMLElement;
  reader: Reader;
  signal: AbortSignal;
  onRead: (report: ReadReport) => void;
  onCard: (seen: SeenCard) => void;
  onConnection: (ok: boolean) => void;
}) {
  let candidate = null as { oracleId: string; since: number; footers: number } | null;
  let counted = null as string | null;
  let away = 0;
  let useCorners = true;
  const look = createViewer(video, guide);
  const pace = createPace();

  function decide(card: IdentifiedCard | null, text: CardText, start: number): Outcome {
    if (!card) {
      away++;
      if (away < FRAMES_AWAY && (candidate || counted)) return "confirming";
      candidate = null;
      counted = null;
      return text.title.length > 0 ? "unknown" : "empty";
    }
    away = 0;
    if (card.oracleId === counted) return "counted";
    if (candidate?.oracleId !== card.oracleId) {
      candidate = { oracleId: card.oracleId, since: start, footers: 0 };
      return "confirming";
    }
    candidate.footers++;
    if (!card.sure && candidate.footers < MAX_FOOTERS) return "confirming";
    onCard({ card, text, time: performance.now() - candidate.since });
    counted = card.oracleId;
    candidate = null;
    return "counted";
  }

  while (!signal.aborted) {
    const start = performance.now();
    if (video.videoWidth === 0 || !pace.shouldRead(look(), start)) {
      await new Promise((resolve) => setTimeout(resolve, LOOK_MS));
      continue;
    }
    const { text, corners } = await reader.read(await grabFrame(video, guide), {
      footer: candidate !== null,
      corners: useCorners,
    });
    if (signal.aborted) return;
    const cost = performance.now() - start;

    const card = text.title.length > 0 ? await identify(text, onConnection) : null;
    if (signal.aborted) return;
    // Cantos errados podem estragar uma leitura que daria certo: o quadro seguinte vai pela moldura.
    const misled = corners && card === null;
    useCorners = !misled;
    onRead({ text, cost, known: card !== null });
    const outcome = decide(card, text, start);
    pace.finish(misled ? "confirming" : outcome, performance.now(), cost);
  }
}

async function identify(text: CardText, onConnection: (ok: boolean) => void) {
  const result = await identifyCard(text);
  onConnection(result.ok);
  return result.ok ? result.data.card : null;
}
