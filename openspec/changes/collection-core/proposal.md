# Change: collection-core

## Why

A coleção é o coração do produto: sem o registro fiel das cópias físicas (quantidade, edição,
foil, condição, idioma, local de guarda), decks, scan, preços e importação não têm sobre o
que operar. Esta change entrega o CRUD completo da coleção no PC e no celular. Entrega [MVP].

## What Changes

- Base de cartas do Scryfall no banco do app, sincronizada em lote e sem passo manual. Inclui custo de
  mana, texto de regras e atributos, que a futura comparação de cartas vai usar.
- CRUD de itens da coleção com todos os atributos (quantidade, edição, acabamento, condição com
  padrão Near Mint, idioma, local de guarda), a partir de uma busca simples por nome, com a foto de
  cada carta no resultado.
- Coleção em tabela ou em grade de imagens, com filtros, ordenação e opção de agrupar as edições da
  mesma carta.
- Detalhe da carta com o texto em inglês e a foto ampliada ao toque.
- Locais de guarda como lista do próprio usuário, que pode criar, renomear e excluir.
- Itens distintos por atributo; quantidades somadas quando idênticos, inclusive após uma edição.
- Quantidade nunca negativa; ao chegar a zero, o app pergunta se remove o item. Reduzir abaixo do
  alocado avisa quais decks são afetados, sem bloquear.
- Remoção de item com alocações exige confirmação e remove as alocações.
- Modelo mínimo de decks e alocações, só para as regras acima e sem telas.
- Imagem oficial em alta qualidade (Scryfall), com fallback para inglês quando não houver imagem
  no idioma da cópia.
- Coleção real disponível para consulta sem internet, também em lista ou grade.
- Coleção privada por padrão.
- **Sem campo de preço pago em nenhum lugar do sistema.**

## Impact

- Specs alteradas: `collection` (REQ-COL-01, 02, 04, 06 e 07 modificados; REQ-COL-09, 10, 14 e 15 novos).
- Requisitos entregues como já estão nas specs permanentes: REQ-COL-03, 05 e 08, REQ-INF-05,
  REQ-NF-01 e, com dados reais, REQ-PLA-04 e 05 (CA-PLA-01).
- Origem: PDF cap. 5 · HU-COL-01..04 · RN-COL-01..08 · CA-COL-01..03; cap. 16 · RN-INF-05.
- Fora desta change: comparação de cartas, telas de decks e alocação manual, scan, preços, filtros da busca global,
  importação, exportação, amigos.
