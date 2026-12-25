import { collectionRoute, readBody, readId, type IdContext } from "@/server/collection/route";
import { addCard, deckCardInput } from "@/server/decks/cards";

export const POST = collectionRoute(async (request, user, context: IdContext) => {
  const id = await readId(context, "DECK_NOT_FOUND");
  return Response.json(await addCard(user.id, id, await readBody(request, deckCardInput)), {
    status: 201,
  });
});
