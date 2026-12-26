import { z } from "zod";

import { listPrintings, readReadiness } from "@/server/cards/search";
import { withUser } from "@/server/session";

type Context = { params: Promise<{ oracleId: string }> };

/** Edições de uma carta, com idiomas e acabamentos. */
export const GET = withUser(async (_request, _user, { params }: Context) => {
  if (!(await readReadiness()).cards)
    return Response.json({ code: "CARDS_NOT_READY" }, { status: 503 });

  const oracleId = z.guid().safeParse((await params).oracleId);
  const printings = oracleId.success ? await listPrintings(oracleId.data) : [];
  if (printings.length === 0) return Response.json({ code: "CARD_NOT_FOUND" }, { status: 404 });

  return Response.json(printings);
});
