import type { CardText } from "@/scan/text";
import type { IdentifiedCard } from "@/server/cards/identify";

import { call } from "./collection-client";

/** Mais que isto não é uma carta, e o servidor recusa. */
const MAX_LINES = 20;
const MAX_LETTERS = 200;
const limit = (lines: string[]) =>
  lines.slice(0, MAX_LINES).map((line) => line.slice(0, MAX_LETTERS));

/** Envia só o texto lido. `card` é nulo se ele não for de nenhuma carta. */
export const identifyCard = ({ title, footer }: CardText) =>
  call<{ card: IdentifiedCard | null }>("/api/scan/identificar", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ title: limit(title), footer: limit(footer) }),
  });
