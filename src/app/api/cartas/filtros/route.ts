import { listFilterOptions } from "@/server/cards/filter-options";
import { readReadiness } from "@/server/cards/search";
import { withUser } from "@/server/session";

/** Edições e subtipos de todas as cartas, para os filtros da busca. */
export const GET = withUser(async () => {
  if (!(await readReadiness()).cards) {
    return Response.json({ code: "CARDS_NOT_READY" }, { status: 503 });
  }
  return Response.json(await listFilterOptions());
});
