/**
 * As áreas do app que já têm tela, na ordem da navegação (REQ-IFC-01). Cada change acrescenta a sua
 * linha quando entrega a tela. `label` é a chave do texto em `Header`; `mobile` diz se a área fica
 * na barra do celular ou em "Mais" (REQ-PLA-13).
 */
export const AREAS = [
  { href: "/colecao", label: "collection", mobile: "bar" },
  { href: "/decks", label: "decks", mobile: "bar" },
  { href: "/buscar", label: "search", mobile: "bar" },
  { href: "/comparar", label: "compare", mobile: "more" },
  { href: "/locais", label: "locations", mobile: "more" },
] as const satisfies { href: string; label: string; mobile: "bar" | "more" }[];

/** Endereço da comparação com estas cartas, na ordem das colunas. */
export const comparisonPath = (cardIds: string[]) =>
  cardIds.length > 0 ? `/comparar?cartas=${cardIds.join(",")}` : "/comparar";

/** Vale também para as páginas de dentro da área. */
export const isCurrentArea = (href: string, pathname: string) =>
  pathname === href || pathname.startsWith(`${href}/`);
