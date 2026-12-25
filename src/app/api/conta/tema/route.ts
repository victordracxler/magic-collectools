import { withUser } from "@/server/session";
import { readTheme, saveTheme, themeInput } from "@/server/theme";

export const GET = withUser(async (_request, { id }) =>
  Response.json({ theme: await readTheme(id) }),
);

/** Responde com o tema que ficou valendo, que pode ser uma escolha mais recente de outro aparelho. */
export const PUT = withUser(async (request, { id }) => {
  const body = themeInput.safeParse(await request.json().catch(() => undefined));
  if (!body.success) return Response.json({ code: "INVALID_INPUT" }, { status: 400 });

  await saveTheme(id, body.data);
  return Response.json({ theme: await readTheme(id) });
});
