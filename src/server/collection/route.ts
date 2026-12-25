import "server-only";

import { z } from "zod";

import { withUser, type CurrentUser } from "../session";
import { CollectionError, type CollectionErrorCode } from "./errors";

/** Como `withUser`, e transforma as regras que impediram a operação em resposta. */
export function collectionRoute<Rest extends unknown[]>(
  handler: (request: Request, user: CurrentUser, ...rest: Rest) => Promise<Response>,
) {
  return withUser(async (request, user, ...rest: Rest) => {
    try {
      return await handler(request, user, ...rest);
    } catch (error) {
      if (!(error instanceof CollectionError)) throw error;
      return Response.json({ code: error.code }, { status: error.status });
    }
  });
}

export async function readBody<Schema extends z.ZodType>(request: Request, schema: Schema) {
  const body = schema.safeParse(await request.json().catch(() => undefined));
  if (!body.success) throw new CollectionError("INVALID_INPUT");
  return body.data;
}

export type IdContext = { params: Promise<{ id: string }> };

export const readId = async ({ params }: IdContext, notFound: CollectionErrorCode) =>
  toId((await params).id, notFound);

/** Um id malformado não existe, então responde como os demais inexistentes. */
export function toId(value: string, notFound: CollectionErrorCode) {
  const id = z.guid().safeParse(value);
  if (!id.success) throw new CollectionError(notFound);
  return id.data;
}
