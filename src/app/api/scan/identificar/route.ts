import { cardTextInput, identifyCard } from "@/server/cards/identify";
import { readReadiness } from "@/server/cards/search";
import { collectionRoute, readBody } from "@/server/collection/route";

/** Recebe só o texto lido na carta. É POST para ele não ficar no endereço nem no log. */
export const POST = collectionRoute(async (request) => {
  const text = await readBody(request, cardTextInput);
  if (!(await readReadiness()).cards) {
    return Response.json({ code: "CARDS_NOT_READY" }, { status: 503 });
  }
  return Response.json({ card: await identifyCard(text) });
});
