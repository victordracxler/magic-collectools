import type { CardText } from "./text";

// O que o app e o leitor, em outra thread, dizem um ao outro. Fica à parte porque o build não termina
// se o leitor importar o arquivo que o abre.

/**
 * Folga de cada lado da moldura na imagem que vai para o leitor, em proporção dela. É grande porque as
 * pessoas aproximam a carta até passar da moldura, e o rodapé fica fora da tela.
 */
export const FRAME_MARGIN = { x: 0.1, y: 0.22 };

export type ReaderRequest =
  | { type: "load" }
  /** `card` é a área da moldura, com a folga. */
  | { type: "read"; id: number; card: ImageBitmap; footer: boolean };
export type ReaderReply =
  | { type: "progress"; done: number }
  | { type: "ready" }
  | { type: "failed" }
  | { type: "text"; id: number; text: CardText }
  | { type: "unreadable"; id: number };
