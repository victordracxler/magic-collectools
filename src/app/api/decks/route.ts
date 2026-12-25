import { collectionRoute, readBody } from "@/server/collection/route";
import { createDeck, deckInput, listDecks } from "@/server/decks/decks";

export const GET = collectionRoute(async (_request, user) =>
  Response.json(await listDecks(user.id)),
);

export const POST = collectionRoute(async (request, user) =>
  Response.json(await createDeck(user.id, await readBody(request, deckInput)), { status: 201 }),
);
