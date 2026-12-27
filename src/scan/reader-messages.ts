import type { Area } from "./corners";
import type { CardText } from "./text";

// O que o app e o leitor, em outra thread, dizem um ao outro. Fica à parte porque o build não termina
// se o leitor importar o arquivo que o abre.

/** Um quadro inteiro da câmera e onde a moldura está nele. */
export type Frame = { image: ImageBitmap; guide: Area };

export type ReadOptions = {
  footer: boolean;
  /** Procurar os cantos da carta; sem isso, ela é lida no lugar da moldura. */
  corners: boolean;
};

export type ReaderRequest = { type: "load" } | ({ type: "read"; id: number } & Frame & ReadOptions);
export type Reading = {
  text: CardText;
  /** Os cantos foram achados, e o texto saiu da carta já endireitada. */
  corners: boolean;
};

export type ReaderReply =
  | { type: "progress"; done: number }
  | { type: "ready" }
  | { type: "failed" }
  | { type: "text"; id: number; reading: Reading }
  | { type: "unreadable"; id: number };
