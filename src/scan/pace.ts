// Quando vale a pena ler. O leitor usa muito processador: sem isto, o celular esquenta mesmo parado.

/** O que a última leitura deu. */
export type Outcome =
  /** A carta já foi registrada: não há o que fazer até a imagem mudar. */
  | "counted"
  /** Falta outro quadro para decidir. */
  | "confirming"
  /** Há texto, mas não é o nome de nenhuma carta. */
  | "unknown"
  | "empty";

/** Diferença média de luz entre duas imagens, de 0 a 255, até a qual são a mesma cena. */
const SAME_SCENE = 10;
/** Tempo máximo esperando a imagem parar: segurando o celular, ela nunca para de todo. */
const MAX_SETTLE_MS = 600;
/** Com a cena igual, quanto esperar para tentar de novo: o foco pode ter melhorado. */
const RETRY_MS = { unknown: 500, empty: 1000 };

export type Pace = {
  /** `view` é uma miniatura em tons de cinza do que está na moldura. */
  shouldRead: (view: Uint8Array, now: number) => boolean;
  /** Descansa ao menos o que a leitura levou, a não ser no meio de uma confirmação. */
  finish: (outcome: Outcome, now: number, cost: number) => void;
};

export function createPace(): Pace {
  let previous: Uint8Array | null = null;
  let read: { view: Uint8Array; outcome: Outcome; at: number } | null = null;
  let restUntil = 0;
  let movingSince: number | null = null;

  /** Verdadeiro enquanto a imagem muda, até o limite de espera. */
  function isSettling(view: Uint8Array, now: number) {
    const moving = previous !== null && difference(previous, view) > SAME_SCENE;
    previous = view;
    if (!moving) movingSince = null;
    else movingSince ??= now;
    return movingSince !== null && now - movingSince < MAX_SETTLE_MS;
  }

  return {
    shouldRead(view, now) {
      const settling = isSettling(view, now);
      if (read?.outcome !== "confirming") {
        if (settling || now < restUntil) return false;
        if (read && difference(read.view, view) <= SAME_SCENE) {
          if (read.outcome === "counted" || now - read.at < RETRY_MS[read.outcome]) return false;
        }
      }
      read = { view, outcome: "confirming", at: now };
      movingSince = null;
      return true;
    },
    finish(outcome, now, cost) {
      if (read) read = { ...read, outcome, at: now };
      restUntil = now + cost;
    },
  };
}

function difference(a: Uint8Array, b: Uint8Array) {
  let sum = 0;
  for (let index = 0; index < a.length; index++) sum += Math.abs(a[index]! - b[index]!);
  return sum / a.length;
}
