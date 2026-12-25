import type { Board } from "@/lib/decks";
import type { DeckCardChange, DeckCardInput, Shortage } from "@/server/decks/cards";
import type { DeckInput, DeckSummary } from "@/server/decks/decks";

import { call, change } from "./collection-client";

// Toda gravação passa por `change`: os decks de cada carta fazem parte da cópia sem internet.

export type SavedDeck = Pick<DeckSummary, "id" | "name" | "format">;

export const listDecks = () => call<DeckSummary[]>("/api/decks");

export const createDeck = (deck: DeckInput) => change<SavedDeck>("POST", "/api/decks", deck);

export const updateDeck = (id: string, changes: Partial<DeckInput>) =>
  change<SavedDeck>("PATCH", `/api/decks/${id}`, changes);

export const removeDeck = (id: string) => change<{ removed: true }>("DELETE", `/api/decks/${id}`);

export const addCard = (deckId: string, card: DeckCardInput) =>
  change<{ quantity: number; shortage: Shortage | null }>(
    "POST",
    `/api/decks/${deckId}/cartas`,
    card,
  );

export const updateCard = (deckId: string, itemId: string, changes: DeckCardChange) =>
  change<{ shortage: Shortage | null }>("PATCH", `/api/decks/${deckId}/cartas/${itemId}`, changes);

export const removeCard = (deckId: string, itemId: string, board: Board) =>
  change<{ removed: true }>("DELETE", `/api/decks/${deckId}/cartas/${itemId}?parte=${board}`);
