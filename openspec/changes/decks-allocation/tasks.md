# Tasks: decks-allocation

## Pré-requisitos

- Implementar depois da `interface-foundation`, da `card-comparison` e da
  `collection-management-ui`, nessa ordem; a `collection-core` já está pronta. A
  `interface-foundation` entrega a navegação do PC (REQ-IFC-01) e a barra fixa no celular
  (REQ-PLA-13), usadas pela tarefa 3.3, e a `collection-management-ui`, o detalhe da carta
  (REQ-COL-11/12), usado pela 2.3.

## Pendência de design

- Decidir no design desta change se a alocação em lote deve reaproveitar a seleção múltipla
  da `collection-management-ui`. A edição em lote do REQ-COL-13 continua limitada ao local
  de guarda; esta pendência não inclui a alocação em lote no escopo das tarefas abaixo.

## 1. Modelo e criação

- [ ] 1.1 Completar o modelo de deck com comandante e visibilidade, com Prisma + migration. `Deck` (usuário, nome, formato) e `Allocation` (deck, item, quantidade) já nascem em `collection-core` (decisão P1 do design dela).
- [ ] 1.2 Criar deck com nome e formato; designar comandante em Commander.

## 2. Alocação com aviso, sem bloqueio

- [ ] 2.1 Adicionar cartas ao deck por quantidade, a partir da coleção.
- [ ] 2.2 Ao alocar sem cópias livres, exibir aviso com posses, alocações e os outros decks — e concluir a alocação (CA-DEC-01).
- [ ] 2.3 Listar os decks da carta e suas quantidades no painel lateral do PC e no detalhe
      completo do celular entregues pela `collection-management-ui` (REQ-DEC-06 / CA-DEC-03).
  - Arquivos: `src/components/collection/item-detail.tsx`, `src/messages/pt-BR.json` e
    `tests/e2e/collection.spec.ts`. Reutilizar o campo `decks` de `GET /api/colecao`.
  - Teste que falha primeiro: abrir o detalhe de uma carta alocada a dois decks com
    quantidades diferentes e conferir o nome e a quantidade de cada deck no PC e no celular.
  - Verificar: `npm run build && npm run test:e2e`.

## 3. Totais, exclusão e navegação

- [ ] 3.1 Exibir o valor total estimado de cada deck.
- [ ] 3.2 Excluir deck desaloca as cartas sem excluir itens da coleção.
- [ ] 3.3 Acrescentar “Decks” à navegação do PC e à barra do celular (REQ-IFC-01 e
      REQ-PLA-13), mantendo o scan no centro.
  - Arquivos: `src/lib/navigation.ts`, `src/messages/pt-BR.json` e
    `tests/e2e/navigation.spec.ts`.
  - Teste que falha primeiro: no PC e no celular, “Decks” abre a lista de decks; na barra, o
    botão de scan permanece no centro.
  - Verificar: `npm run build && npm run test:e2e` em PC e celular.

## 4. Validação

- [ ] 4.1 Testar o cenário de 1 cópia em dois decks: aviso nomeia o primeiro deck e a carta é gravada no segundo (CA-DEC-01).
- [ ] 4.2 Conferir na tela, com decks criados pelo usuário, os avisos que `collection-core` só comprovou por teste: reduzir a coleção abaixo do alocado (CA-COL-01) e mostrar o deck como local da carta (CA-COL-02).
- [ ] 4.3 Rodar `openspec validate`.
