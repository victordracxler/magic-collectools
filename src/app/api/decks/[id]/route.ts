import { collectionRoute, readBody, readId, type IdContext } from "@/server/collection/route";
import { deckInput, removeDeck, updateDeck } from "@/server/decks/decks";

export const PATCH = collectionRoute(async (request, user, context: IdContext) => {
  const id = await readId(context, "DECK_NOT_FOUND");
  const changes = await readBody(request, deckInput.partial());
  return Response.json(await updateDeck(user.id, id, changes));
});

export const DELETE = collectionRoute(async (_request, user, context: IdContext) => {
  await removeDeck(user.id, await readId(context, "DECK_NOT_FOUND"));
  return Response.json({ removed: true });
});
