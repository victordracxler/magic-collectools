import { filtersToParams, type CardFilters, type FilterOptions } from "@/lib/card-filters";
import type { Snapshot } from "@/lib/offline/snapshot";
import type { ComparedCard } from "@/server/cards/comparison";
import type { OwnedMatch, Printing } from "@/server/cards/search";
import type { ItemInput } from "@/server/collection/items";

/** Avisa a página que a coleção mudou, para a cópia offline se atualizar. */
export const COLLECTION_CHANGED = "colecao-alterada";

/** Em falha, `code` é o da API ou `NETWORK`, quando não houve resposta que se entenda. */
export type Result<T> = { ok: true; data: T } | { ok: false; code: string; decks?: string[] };

export type StorageLocation = { id: string; name: string };

export async function call<T>(path: string, init?: RequestInit): Promise<Result<T>> {
  try {
    const response = await fetch(path, init);
    const body = await response.json();
    if (response.ok) return { ok: true, data: body as T };
    return { ok: false, code: String(body.code ?? "NETWORK"), decks: body.decks };
  } catch {
    return { ok: false, code: "NETWORK" };
  }
}

/** Uma gravação. Se der certo, a cópia da coleção no aparelho se atualiza. */
export async function change<T>(method: string, path: string, body?: object) {
  const result = await call<T>(path, {
    method,
    ...(body && { headers: { "content-type": "application/json" }, body: JSON.stringify(body) }),
  });
  if (result.ok) window.dispatchEvent(new Event(COLLECTION_CHANGED));
  return result;
}

export const listCollection = () => call<Snapshot>("/api/colecao");

/** `page` começa em 1; cada uma continua a anterior. */
export function searchCards({
  name,
  filters,
  page = 1,
}: {
  name: string;
  filters: CardFilters;
  page?: number;
}) {
  const params = filtersToParams(filters);
  if (name.trim()) params.set("nome", name);
  if (page > 1) params.set("pagina", String(page));
  return call<{ cards: OwnedMatch[]; total: number }>(`/api/cartas?${params}`);
}

/** Os dados de uma carta e o que a pessoa tem dela; a imagem é a da impressão `cardId`. */
export const getCard = ({ oracleId, cardId }: { oracleId: string; cardId: string }) =>
  call<ComparedCard>(`/api/cartas/${oracleId}?${new URLSearchParams({ impressao: cardId })}`);

export const listFilterOptions = () => call<FilterOptions>("/api/cartas/filtros");

export const listPrintings = (oracleId: string) =>
  call<Printing[]>(`/api/cartas/${oracleId}/impressoes`);

export const addItem = (item: ItemInput) =>
  change<{ id: string; quantity: number }>("POST", "/api/colecao/itens", item);

export const updateItem = (id: string, changes: Partial<ItemInput>) =>
  change<{
    id: string;
    merged: boolean;
    overAllocated: { deck: string; quantity: number }[];
  }>("PATCH", `/api/colecao/itens/${id}`, changes);

/** Sem `confirmed`, um item com cópias em decks não é removido: volta `HAS_ALLOCATIONS`. */
export const removeItem = (id: string, { confirmed }: { confirmed: boolean }) =>
  change<{ removed: true }>(
    "DELETE",
    `/api/colecao/itens/${id}${confirmed ? "?confirmado=1" : ""}`,
  );

export const createLocation = (name: string) =>
  change<StorageLocation>("POST", "/api/locais", { name });

export const renameLocation = (id: string, name: string) =>
  change<StorageLocation>("PATCH", `/api/locais/${id}`, { name });

export const removeLocation = (id: string) =>
  change<{ removed: true }>("DELETE", `/api/locais/${id}`);
