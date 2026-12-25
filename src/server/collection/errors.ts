import "server-only";

const STATUS = {
  INVALID_INPUT: 400,
  FINISH_UNAVAILABLE: 400,
  LANGUAGE_UNAVAILABLE: 400,
  CARD_NOT_FOUND: 404,
  ITEM_NOT_FOUND: 404,
  LOCATION_NOT_FOUND: 404,
  LOCATION_EXISTS: 409,
  DECK_NOT_FOUND: 404,
  DECK_EXISTS: 409,
  CARD_NOT_IN_DECK: 404,
  COMMANDER_LIMIT: 409,
  COMMANDER_UNAVAILABLE: 409,
} as const;

export type CollectionErrorCode = keyof typeof STATUS;

/** Regra da coleção ou dos decks que impediu a operação; as rotas a devolvem como código. */
export class CollectionError extends Error {
  readonly status: number;

  constructor(readonly code: CollectionErrorCode) {
    super(code);
    this.status = STATUS[code];
  }
}
