import "server-only";

import { cache } from "react";
import { z } from "zod";

import { asTheme, THEMES } from "@/lib/theme";

import { getDb } from "./db";

/** `elapsedMs` é há quanto tempo a escolha foi feita: o relógio do aparelho pode estar errado. */
export const themeInput = z.object({ theme: z.enum(THEMES), elapsedMs: z.number() });

/** O tema escolhido na conta, ou `null` se a pessoa nunca escolheu. Uma consulta por pedido. */
export const readTheme = cache(async (userId: string) => {
  const { theme } = await getDb().user.findUniqueOrThrow({
    where: { id: userId },
    select: { theme: true },
  });
  return asTheme(theme);
});

/** Guarda a escolha se ela não for anterior à salva. */
export async function saveTheme(userId: string, { theme, elapsedMs }: z.infer<typeof themeInput>) {
  const now = Date.now();
  const themeChosenAt = new Date(now - Math.min(Math.max(elapsedMs, 0), now));
  // A comparação vai na própria gravação, para dois aparelhos ao mesmo tempo não se atropelarem.
  await getDb().user.updateMany({
    where: { id: userId, OR: [{ themeChosenAt: null }, { themeChosenAt: { lte: themeChosenAt } }] },
    data: { theme, themeChosenAt },
  });
}
