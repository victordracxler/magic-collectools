import "server-only";

import { z } from "zod";

import { normalizeText } from "@/lib/search";

/** Tira também espaços de largura zero, que fariam dois nomes iguais na tela serem diferentes. */
const cleanName = (name: string) => name.replace(/[\s\p{Cc}\u200b\u2060]+/gu, " ").trim();

/** Nome escrito pela pessoa, já limpo. */
export const nameInput = (max: number) =>
  z.string().transform(cleanName).pipe(z.string().min(1).max(max));

/** O que dois nomes iguais têm em comum. Um nome só de acentos ou "^" ficaria vazio. */
export const toNameKey = (name: string) => normalizeText(name) || name;
