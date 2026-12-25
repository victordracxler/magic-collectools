# Change: global-search

## Why

O usuário precisa encontrar qualquer carta de Magic — mesmo as que ainda não tem — e
adicioná-la à coleção e/ou a um deck sem trocar de tela, além de localizar rapidamente uma
carta entre as suas 642. A busca é a porta de entrada para cadastro manual e, no futuro,
para a wishlist.

## What Changes

- Busca global na base completa de cartas (Scryfall), com filtros de nome, edição, tipo,
  cor, custo de mana e raridade, combináveis entre si.
- Adição a partir do resultado, escolhendo impressão, quantidade, foil, condição e idioma;
  adição a deck segue alocação com aviso, sem bloqueio.
- Modo "só na minha coleção", com os atributos do item (quantidade, foil, local, decks);
  funciona offline a partir dos dados locais.
- Resultados da busca global indicam o que o usuário já possui (quantidade e decks).
- Na comparação de cartas, os filtros da busca global também em "Todas as cartas"; a escolha da origem já vem da
  `card-comparison`.

## Impact

- Specs afetadas: `search` (nova), `collection`, `decks` (adição pela busca), `card-comparison`
  (REQ-CMP-06, sobre a spec criada na change `card-comparison`).
- Origem: PDF cap. 8 · HU-BUS-01..03 · RN-BUS-01..06 · CA-BUS-01..04.
- Fora desta change: "busca avançada" (citada sem detalhamento no rascunho — não é requisito;
  se desejada, entra como change futura).
