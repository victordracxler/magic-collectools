import { getCard } from "@/server/cards/comparison";
import { readReadiness } from "@/server/cards/search";
import { withUser } from "@/server/session";

type Context = { params: Promise<{ oracleId: string }> };

/** Uma carta, com o texto e o que a pessoa tem dela; `?impressao=` escolhe de qual é a imagem. */
export const GET = withUser(async (request, user, { params }: Context) => {
  if (!(await readReadiness()).cards) {
    return Response.json({ code: "CARDS_NOT_READY" }, { status: 503 });
  }
  const printing = new URL(request.url).searchParams.get("impressao");
  const card = await getCard(user.id, (await params).oracleId, printing);
  return card ? Response.json(card) : Response.json({ code: "CARD_NOT_FOUND" }, { status: 404 });
});
