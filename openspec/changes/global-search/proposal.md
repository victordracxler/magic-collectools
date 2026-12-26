# Change: global-search

## Why

O usuário precisa encontrar qualquer carta de Magic — mesmo as que ainda não tem — e
adicioná-la à coleção e/ou a um deck sem trocar de tela, além de localizar rapidamente uma
carta entre as suas 642. A busca é a porta de entrada para cadastro manual e, no futuro,
para a wishlist.

## What Changes

Tudo é [MVP].

- Tela Buscar, na navegação do PC e do celular, sobre a base completa de cartas (Scryfall), com filtros de
  nome, edição, tipo e subtipo, cor da carta ou identidade, custo de mana e raridade, combináveis entre si.
- Uma linha por carta, com o que o usuário já possui: quantidade, somando as edições, e decks.
- Adição a partir do resultado, escolhendo impressão, quantidade, acabamento, condição, idioma e local. A tela
  "Adicionar carta" sai, e Buscar passa a ser o caminho do cadastro pelo nome.
- Adição a deck pelas regras que já existem: carta que o usuário não tem entra como "Fora da coleção"
  (REQ-DEC-16); item da coleção sem cópias livres gera aviso, sem bloqueio (REQ-DEC-04).
- Modo "Minha coleção", com os mesmos filtros, também sem internet, a partir dos dados do aparelho.
- Os mesmos filtros na comparação de cartas e na janela "Adicionar ao deck".

## Impact

- **Specs afetadas:** `search` (REQ-BUS-01 a 06), `collection` (REQ-COL-01), `decks` (REQ-DEC-13) e `card-comparison`
  (REQ-CMP-06).
- **Divergência resolvida:** REQ-BUS-03 dizia que a carta adicionada a um deck entra sozinha na coleção, e REQ-DEC-16,
  mais novo, que não. Vale o segundo, por decisão do dono do projeto em 26/12/2026.
- **Dados:** duas colunas novas em `Card`, com recarga da base (cerca de 220 MB), e cópia do aparelho em formato novo.
- **Origem:** PDF cap. 8 · HU-BUS-01..03 · RN-BUS-01..06 · CA-BUS-01..04 · decisões do dono do projeto em 26/12/2026.
- **Fora desta change:**
  - "busca avançada" (citada sem detalhamento no rascunho — não é requisito; se desejada, entra como change futura);
  - mudar os filtros da página Coleção;
  - preços nos resultados (`pricing-ligamagic`).
