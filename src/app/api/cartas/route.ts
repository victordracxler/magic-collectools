import { canSearchAll, filtersFromParams, needsNewData } from "@/lib/card-filters";
import { addOwned, readReadiness, searchCards, toSearchText } from "@/server/cards/search";
import { withUser } from "@/server/session";

const MAX_PAGE = 10_000;

/**
 * Cartas por parte do nome, em inglês ou impresso, e pelos filtros da busca: `?nome=`, os parâmetros de
 * `filtersToParams` e `?pagina=`.
 */
export const GET = withUser(async (request, user) => {
  const params = new URL(request.url).searchParams;
  const name = toSearchText(params.get("nome") ?? "");
  const filters = filtersFromParams(params);
  if (!canSearchAll(name, filters)) {
    return Response.json({ code: "NAME_TOO_SHORT" }, { status: 400 });
  }
  const ready = await readReadiness();
  if (!ready.cards) return Response.json({ code: "CARDS_NOT_READY" }, { status: 503 });
  if (!ready.filters && needsNewData(filters)) {
    return Response.json({ code: "FILTERS_NOT_READY" }, { status: 503 });
  }

  const page = Math.trunc(Number(params.get("pagina"))) || 1;
  const { cards, total } = await searchCards({
    name,
    filters,
    page: Math.min(Math.max(page, 1), MAX_PAGE),
  });
  return Response.json({ cards: await addOwned(user.id, cards), total });
});
