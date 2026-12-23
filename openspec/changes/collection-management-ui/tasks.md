# Tarefas: collection-management-ui

> **Pré-requisitos:** a aprovação do design inteiro, registrada com a data no topo do `design.md`, com P1 a P3 respondidas, e a `interface-foundation` concluída. As telas da `collection-core` já estão prontas.
>
> Em cada tarefa, escrever primeiro o teste indicado, confirmar que falha, implementar o mínimo e verificar novamente. As telas de referência estão em `docs/interface/`. Textos visíveis ficam em `src/messages/pt-BR.json`.

## 1. Alteração de local em lote

- [ ] 1.1 **Criar operação de servidor para alterar o local dos itens selecionados (REQ-COL-13).**
  - Arquivos: alterar `src/server/collection/items.ts`; criar `src/app/api/colecao/itens/lote/route.ts`; alterar `tests/integration/collection.test.ts`.
  - Teste que falha primeiro: mover vários itens para um local muda somente `locationId`; selecionar “Sem local” remove o vínculo; itens alocados mantêm alocações e continuam mostrando o deck como local prioritário; quando itens ficam idênticos, quantidades e alocações são somadas, inclusive ao mover de uma vez três itens iguais de três locais diferentes, sem perder nenhuma cópia; um ID inexistente, de outra conta ou local de outra conta rejeita o lote inteiro, sem alteração parcial.
  - Verificar: `npm run test:integration` passa.

- [ ] 1.2 **Permitir seleção e edição de local na interface (REQ-COL-13) [P3].**
  - Arquivos: criar `src/components/collection/bulk-location-editor.tsx`; alterar `src/components/collection/collection-browser.tsx`, `collection-table.tsx`, `collection-grid.tsx`, `src/messages/pt-BR.json` e `tests/e2e/collection.spec.ts`.
  - Teste que falha primeiro: selecionar vários itens na lista ou grade exibe a ação de local em lote; com a coleção agrupada e filtrada, selecionar uma carta inclui só os itens dela que atendem aos filtros e informa quantos são; confirmar um destino atualiza os itens e a seleção; a interface não oferece quantidade, acabamento, condição, idioma ou remoção como ação em lote; itens juntados geram aviso; uma falha de gravação é informada e não é apresentada como sucesso; sem conexão, a ação fica desabilitada com "Requer conexão" (REQ-PLA-04); no celular, a barra de ações não cobre a navegação.
  - Verificar: `npm run build && npm run test:e2e` passa em PC e celular.

## 2. Coleção no Fichário

- [ ] 2.1 **Abrir a coleção em grade (REQ-COL-09).**
  - Arquivos: alterar `src/components/collection/use-view-mode.ts`, `tests/e2e/collection.spec.ts` e `tests/e2e/offline.spec.ts`.
  - Teste que falha primeiro: em um aparelho sem escolha guardada, a coleção e a consulta sem internet abrem em grade; depois de escolher a lista e recarregar, abrem em lista.
  - Verificar: `npm run build && npm run test:e2e` passa em PC e celular.

- [ ] 2.2 **Mostrar a lista com miniaturas e a coleção na folha (REQ-COL-09) [P4].**
  - Arquivos: alterar `src/components/collection/collection-table.tsx`, `collection-grid.tsx`, `collection-browser.tsx`, `src/components/offline/offline-collection.tsx` e `tests/e2e/collection.spec.ts`.
  - Teste que falha primeiro: cada linha da lista mostra a imagem da carta inteira e os dois nomes, quando a cópia é em outro idioma; agrupar, filtrar, ordenar e limpar filtros continuam funcionando nas duas visões; com 642 itens, a grade rola até a última carta sem botões de página, na ordem escolhida e da esquerda para a direita, e só as imagens próximas da tela são pedidas.
  - Verificar: `npm run build && npm run test:e2e` passa, e capturas das duas visões vão no PR.

- [ ] 2.3 **Mostrar os locais como abas (REQ-COL-16) [P1, P2].**
  - Arquivos: criar `src/components/ui/tabs.tsx`; alterar `src/components/collection/collection-browser.tsx`, `collection-filters.tsx`, `src/components/offline/offline-collection.tsx`, `src/messages/pt-BR.json`, `tests/e2e/collection.spec.ts` e `tests/e2e/offline.spec.ts`.
  - Teste que falha primeiro: escolher a aba de uma caixa mostra só os itens dela e mantém os outros filtros; um endereço com filtro de local abre na aba certa; com 15 locais, a última aba é alcançável por toque e teclado, a página não rola para o lado e "Tudo" continua visível; as abas funcionam sem internet.
  - Verificar: `npm run build && npm run test:e2e` passa em PC e celular.

## 3. Detalhe responsivo da carta

- [ ] 3.1 **Exibir o detalhe ao lado da coleção no PC (REQ-COL-11).**
  - Arquivos: alterar `src/components/collection/collection-browser.tsx`, `group-dialog.tsx`, `item-detail.tsx`, `src/messages/pt-BR.json` e `tests/e2e/collection.spec.ts`.
  - Teste que falha primeiro: selecionar um item na lista ou grade mantém a coleção visível e abre o detalhe em painel lateral; uma carta agrupada mostra as edições no painel e permite abrir uma e voltar; a edição individual continua disponível sem ser confundida com edição em lote.
  - Verificar: `npm run build && npm run test:e2e` passa em viewport de PC.

- [ ] 3.2 **Abrir painel rápido e detalhe completo no celular (REQ-COL-12).**
  - Arquivos: alterar `src/components/collection/collection-browser.tsx`, `src/components/collection/item-detail.tsx`, `src/messages/pt-BR.json` e `tests/e2e/collection.spec.ts`.
  - Teste que falha primeiro: tocar em uma carta abre o painel rápido; “Ver carta” mostra a imagem oficial em destaque e edição, acabamento, condição, idioma, quantidade e local; a aba do local leva aos itens guardados ali; a imagem em inglês da mesma impressão é usada quando a localizada não existe; o deck continua prioritário como local; preço só aparece quando disponível e com fonte e data.
  - Verificar: `npm run build && npm run test:e2e` passa em viewport de celular, com o topo em cor lisa.

- [ ] 3.3 **Pôr a arte da carta ao fundo do detalhe no celular.**
  - Só começa depois de uma pessoa conferir as regras de imagem do Scryfall e o resultado ser registrado, com a data, na decisão 5 do `design.md`. Se o recorte não for permitido, a tarefa é concluída com esse registro, e a cor lisa fica.
  - Arquivos: alterar `src/components/collection/item-detail.tsx`, `tests/e2e/collection.spec.ts` e `tests/e2e/offline.spec.ts`.
  - Teste que falha primeiro: o topo usa a mesma imagem já carregada, sem pedir outra à rede; a carta inteira continua visível por cima; o fundo é ignorado por leitores de tela; sem imagem, fica a cor lisa.
  - Verificar: `npm run build && npm run test:e2e` passa em viewport de celular, inclusive sem internet.

## 4. Verificação integrada

- [ ] 4.1 **Conferir o comportamento completo e os artefatos.**
  - Arquivos: `openspec/changes/collection-management-ui/` e todos os arquivos alterados pelas tarefas anteriores.
  - Teste que falha primeiro: verificar os cenários de REQ-COL-09, REQ-COL-11..13 e REQ-COL-16 no navegador; confirmar que a comparação continua conforme `card-comparison`, sem entrada global nem ação de adicionar a deck nesta change.
  - Verificar: `npm run lint && npm run format:check && npm run typecheck && npm test && npm run test:integration && npm run build && npm run test:e2e` e `npx --yes @fission-ai/openspec@2.4.2 validate --all` passam.
