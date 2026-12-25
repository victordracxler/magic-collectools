/** Um trecho de texto ou o código de um símbolo do Scryfall, como `2`, `G` ou `G/U`. */
export type ManaPart = string | { symbol: string };

/** Separa os símbolos do texto de uma carta. Chave sem par, ou vazia, continua como texto. */
export const splitMana = (text: string): ManaPart[] =>
  // Com o grupo na expressão, `split` alterna texto e símbolo.
  text
    .split(/\{([^{}\s]+)\}/)
    .map((part, index) => (index % 2 === 1 ? { symbol: part } : part))
    .filter((part) => part !== "");

/** As partes de um símbolo: um híbrido, como `G/U`, se paga com qualquer uma delas. */
export const symbolParts = (symbol: string) => symbol.toUpperCase().split("/");
