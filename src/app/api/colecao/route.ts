import { SNAPSHOT_VERSION, type Snapshot } from "@/lib/offline/snapshot";
import { findSubtypeNames } from "@/server/cards/filter-options";
import { listItems } from "@/server/collection/items";
import { withUser } from "@/server/session";

/** Coleção inteira; é também a cópia para uso offline. */
export const GET = withUser(async (_request, user) => {
  const cards = await listItems(user.id);
  const snapshot: Snapshot = {
    version: SNAPSHOT_VERSION,
    userId: user.id,
    syncedAt: new Date().toISOString(),
    cards,
    subtypeNames: await findSubtypeNames(cards),
  };
  return Response.json(snapshot, { headers: { "Cache-Control": "no-store" } });
});
