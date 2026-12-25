# Change: card-rulings

## Why

O texto de uma carta nem sempre basta para saber como ela funciona. A Wizards publica esclarecimentos oficiais, os
*rulings*, mas hoje é preciso sair do app e procurar a carta em outro site para lê-los. Esta change os traz para o
detalhe da carta. Entrega [Pós-MVP].

## What Changes

- [Pós-MVP] Mostrar, no detalhe de uma carta da coleção, os rulings oficiais dela, com o texto em inglês e a data de
  cada um, também sem internet.
- [Pós-MVP] Oferecer um link que busca a carta no Gatherer, o site oficial da Wizards.
- [Pós-MVP] Carregar os rulings do Scryfall em lote, em um passo separado da base de cartas.

## Capabilities

### New Capabilities

Nenhuma.

### Modified Capabilities

- `collection`: dois requisitos novos no detalhe da carta, REQ-COL-17 (rulings) e REQ-COL-18 (link oficial). Nenhum
  requisito atual muda.

## Impact

- **Origem:** pedido do dono do projeto em 25/12/2026. Não consta do PDF; apoia-se no cap. 5 (HU-COL-02), sobre
  consultar a coleção. Não há RN nem CA próprios.
- **Código:** a carga em `src/server/cards/`, `src/server/collection/items.ts`, a cópia offline em `src/lib/offline/`,
  o detalhe em `src/components/collection/` e `src/messages/pt-BR.json`.
- **Dados:** uma tabela nova e duas colunas em `CardSync`, com migration. A base de cartas não é baixada de novo.
- **Dependências:** nenhum pacote novo e nenhuma change em andamento.
- **Antes de publicar o app:** a pendência "Regras de uso do Scryfall", em `openspec/project.md`, passa a valer também
  para os rulings.
- **Fora desta change:**
  - rulings na comparação, na busca e em cartas fora da coleção;
  - tradução dos rulings;
  - notas do próprio Scryfall, que não são oficiais;
  - regras completas do jogo, cartas banidas e legalidade por formato.
