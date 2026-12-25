# Change: deck-cards-outside-collection

## Why

Hoje um deck só aceita cartas que estão na coleção. O dono do projeto não cadastra tudo o que usa, como terrenos básicos,
e também quer montar um deck com cartas que ainda não tem, vendo quais são. Entrega [MVP].

## What Changes

- [MVP] Adicionar ao deck qualquer carta da base, mesmo sem tê-la na coleção.
- [MVP] Marcar no deck, na lista e na grade, as cartas que a pessoa não tem. Terrenos básicos não
  recebem a marca.
- [MVP] Dizer, no alto do deck, quantas cartas estão fora da coleção.
- [MVP] Usar sozinho a cópia da coleção no lugar da carta de fora, quando a pessoa passar a tê-la.
- [MVP] Ao remover da coleção uma carta que está em um deck, mantê-la nele como carta de fora.
- [MVP] Ao adicionar uma carta de fora, poder cadastrá-la também na coleção, no mesmo passo. Sem essa escolha, a carta existe
  só no deck, e nada é criado na coleção.

## Capabilities

### New Capabilities

Nenhuma.

### Modified Capabilities

- `decks`: muda REQ-DEC-13 (de onde adicionar cartas) e entra REQ-DEC-16 (cartas fora da coleção).
- `collection`: muda REQ-COL-05 (remover item com alocações).

## Impact

- **Origem:** pedido do dono do projeto em 25/12/2026 · HU-DEC-03. O PDF só prevê alocar o que se possui (RN-DEC-03).
- **Depende da `decks-allocation`,** que precisa ir para a `main` antes.
- **Dados:** uma tabela nova; as que existem não mudam.
- **Código:** `src/server/decks/`, `src/server/collection/items.ts`, `src/app/api/decks/`, `src/lib/deck-view.ts` e `src/components/decks/`.
- **Requisitos que continuam valendo sem mudança:**
  - REQ-IMP-04: a carta que a pessoa não tem não vira alocação nem item da coleção por conta do app; só ela pode
    dizer que a tem. A `import-decklists` poderá usar esta
    marca para as faltantes.
  - REQ-DEC-04: o aviso de falta de cópias trata só do que está na coleção.
- **Fora desta change:**
  - comparar uma lista desejada com a coleção (REQ-DEC-09) e a wishlist, ambas [Pós-MVP];
  - filtros na busca em todas as cartas (`global-search`);
  - decidir se estas cartas entram no valor total do deck, o que cabe à `pricing-ligamagic`.
