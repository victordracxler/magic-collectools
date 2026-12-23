# Tarefas: collection-management-ui

> **Adiada para depois do MVP em 22/12/2026. Não implementar.** Para retomar: o dono do projeto pede, responde P1 a P3 e aprova o design, com a data no topo do `design.md`. Depende da `interface-foundation` e da `collection-binder`.

## 1. Alteração de local em lote

- [ ] 1.1 **Criar a operação de servidor (REQ-COL-13).**
  - Arquivos: alterar `src/server/collection/items.ts`; criar `src/app/api/colecao/itens/lote/route.ts`; alterar `tests/integration/collection.test.ts`.
  - Teste que falha primeiro: mover vários itens muda somente `locationId`; “Sem local” remove o vínculo; itens alocados mantêm as alocações; três itens iguais de três locais diferentes, movidos juntos, viram um só, com cópias e alocações somadas; um ID inexistente ou de outra conta, ou um local de outra conta, rejeita o lote inteiro, sem alteração parcial; mover 642 itens de uma vez conclui.
  - Verificar: `npm run test:integration` passa.

- [ ] 1.2 **Permitir a seleção e a mudança de local na interface (REQ-COL-13) [P1, P2, P3].**
  - Arquivos: criar `src/components/collection/bulk-location-editor.tsx`; alterar `src/components/collection/collection-browser.tsx`, `collection-table.tsx`, `collection-grid.tsx`, `src/messages/pt-BR.json` e `tests/e2e/collection.spec.ts`.
  - Teste que falha primeiro: a seleção começa como na P1, na lista e na grade; trocar de aba ou filtro segue a P2; com a coleção agrupada, vale a P3, e a tela informa quantos itens vão mudar; confirmar atualiza os itens; não há ação em lote para outros atributos nem remoção; itens juntados geram aviso; uma falha é informada; sem conexão, aparece "Requer conexão" (REQ-PLA-04); no celular, a barra de ações não cobre a navegação.
  - Verificar: `npm run build && npm run test:e2e` passa em PC e celular.

## 2. Verificação final

- [ ] 2.1 Conferir cada cenário do REQ-COL-13 e rodar todas as verificações do `AGENTS.md`. Verificar: lista no PR com o teste de cada um e `openspec validate --all` sem erros.
