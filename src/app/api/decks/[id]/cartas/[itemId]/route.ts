import { CollectionError } from "@/server/collection/errors";
import { collectionRoute, readBody, toId } from "@/server/collection/route";
import { boardInput, deckCardChange, removeCard, updateCard } from "@/server/decks/cards";

type CardContext = { params: Promise<{ id: string; itemId: string }> };

async function readIds({ params }: CardContext) {
  const { id, itemId } = await params;
  return [toId(id, "DECK_NOT_FOUND"), toId(itemId, "CARD_NOT_IN_DECK")] as const;
}

export const PATCH = collectionRoute(async (request, user, context: CardContext) => {
  const ids = await readIds(context);
  return Response.json(await updateCard(user.id, ...ids, await readBody(request, deckCardChange)));
});

/** `?parte=main` ou `?parte=side`: a mesma carta pode estar nas duas partes. */
export const DELETE = collectionRoute(async (request, user, context: CardContext) => {
  const ids = await readIds(context);
  const board = boardInput.safeParse(new URL(request.url).searchParams.get("parte"));
  if (!board.success) throw new CollectionError("INVALID_INPUT");
  await removeCard(user.id, ...ids, board.data);
  return Response.json({ removed: true });
});
