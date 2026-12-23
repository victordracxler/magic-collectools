# Tarefas: collection-binder

> Segue o design aprovado em 22/12/2026 e só começa depois de concluída a `interface-foundation`. As marcas [P1] a [P5] remetem às decisões em `design.md`.
>
> Em cada tarefa, escrever primeiro o teste indicado, vê-lo falhar, implementar o mínimo e vê-lo passar. As telas de referência estão em `docs/interface/`. Textos visíveis ficam em `src/messages/pt-BR.json`.

## 1. Folha da coleção

- [x] 1.1 **Mostrar miniaturas na lista e argolas na folha (REQ-COL-09).**
  - Arquivos: alterar `src/components/collection/collection-table.tsx`, `collection-grid.tsx`, `collection-browser.tsx`, `src/components/offline/offline-collection.tsx`, `tests/e2e/collection.spec.ts` e `tests/e2e/offline.spec.ts`.
  - Teste que falha primeiro: cada linha da lista mostra a carta inteira e os dois nomes, quando a cópia é em outro idioma, também sem internet; com 642 itens, a grade rola até a última carta sem botões de página, da esquerda para a direita, e só as imagens próximas da tela são pedidas; as argolas não são anunciadas por leitores de tela; agrupar, filtrar, ordenar e limpar filtros continuam funcionando nas duas visões.
  - Verificar: `npm run build && npm run test:e2e` passa, e capturas das duas visões vão no PR (as capturas entram quando o PR for aberto).

- [x] 1.2 **Mostrar os locais como abas (REQ-COL-16) [P1, P2].**
  - Arquivos: criar `src/components/ui/tabs.tsx`; alterar `src/components/collection/collection-browser.tsx`, `collection-filters.tsx`, `src/components/offline/offline-collection.tsx`, `src/messages/pt-BR.json`, `tests/e2e/collection.spec.ts` e `tests/e2e/offline.spec.ts`.
  - Teste que falha primeiro: a aba de uma caixa mostra só os itens dela e mantém os outros filtros; um endereço com filtro de local abre na aba certa; um local vazio não tem aba, com e sem internet; mover a última carta do local escolhido mantém a aba; com 15 locais, a última aba é alcançável por toque e teclado, a página não rola para o lado e "Tudo" continua visível.
  - Verificar: `npm run build && npm run test:e2e` passa em PC e celular.

## 2. Detalhe da carta

- [x] 2.1 **Mostrar o detalhe ao lado da coleção (REQ-COL-11) [P3, P4].**
  - Arquivos: alterar `src/components/collection/collection-browser.tsx`, `group-dialog.tsx`, `item-detail.tsx`, `src/components/offline/offline-collection.tsx`, `src/messages/pt-BR.json`, `tests/e2e/collection.spec.ts` e `tests/e2e/offline.spec.ts`.
  - Teste que falha primeiro: com 1.200 px, escolher um item na lista ou na grade mantém a coleção visível e abre o detalhe ao lado; uma carta agrupada mostra as edições e permite abrir uma e voltar; escolher outra carta com uma edição não salva segue a P4; os avisos após salvar aparecem no painel; sem internet, o painel não oferece editar nem remover.
  - Verificar: `npm run build && npm run test:e2e` passa em PC.

- [x] 2.2 **Abrir o detalhe completo em telas estreitas (REQ-COL-12 e 16; CA-COL-02) [P5].** Refeita em 23/12/2026 sem o painel rápido (decisão 4).
  - Arquivos: alterar `src/components/collection/collection-browser.tsx`, `group-dialog.tsx`, `item-detail.tsx`, `src/components/offline/offline-collection.tsx`, `src/messages/pt-BR.json`, `tests/e2e/collection.spec.ts` e `tests/e2e/offline.spec.ts`.
  - Teste que falha primeiro: no celular e com 1.199 px, um toque em uma carta mostra a imagem em destaque e edição, acabamento, condição, idioma, quantidade e local; a aba do local leva aos itens guardados ali; a carta agrupada segue a P5; sem imagem no idioma da cópia, aparece a em inglês da mesma impressão; o deck vem antes do local; sem preço disponível, nada aparece no lugar dele; sem internet, tudo isso funciona só para leitura.
  - Verificar: `npm run build && npm run test:e2e` passa em celular, com o alto do detalhe em cor lisa.

- [x] 2.3 **Pôr a arte da carta ao fundo do detalhe completo.**
  - As regras de uso foram conferidas em 22/12/2026 (decisão 5 do `design.md`).
  - Arquivos: alterar `src/lib/card-image.ts`, `src/lib/card-image.test.ts`, `src/components/collection/item-detail.tsx`, `tests/e2e/collection.spec.ts` e `tests/e2e/offline.spec.ts`.
  - Teste que falha primeiro: unidade, o endereço da arte é derivado do da imagem `normal`; ponta a ponta, a arte só é pedida ao abrir o detalhe completo, nunca pela lista, pela grade ou pelo painel das edições; a carta inteira continua visível por cima; virar uma carta de duas faces troca a arte; leitores de tela ignoram o fundo; sem internet, sem imagem ou se a arte falhar, fica a cor lisa, e a arte não entra na cópia do aparelho.
  - Verificar: `npm test` passa, e `npm run build && npm run test:e2e` passa em celular, inclusive sem internet.

## 3. Verificação final

- [x] 3.1 **Conferir no aparelho.** O dono do projeto abre o app pelo `./scripts/celular.sh` e consulta cartas pelas abas e pelo detalhe. Verificar: resultado e data registrados aqui.
  - Em 23/12/2026, o dono do projeto testou no celular e pediu que o toque na carta abrisse direto o detalhe completo (decisão 4). Com o ajuste no ar, testou de novo e aprovou: "Ficou bom".
- [x] 3.2 Conferir cada cenário de REQ-COL-11, 12 e 16 contra o que foi entregue e rodar todas as verificações do `AGENTS.md`. Verificar: lista no PR com o teste de cada um e `openspec validate --all` sem erros.
  - Em 23/12/2026: todos os cenários têm teste, menos "Preço disponível no detalhe completo", que depende da `pricing-ligamagic`; por enquanto, um teste confere que nada aparece no lugar do preço. A lista vai na descrição do PR.
  - Verificações do `AGENTS.md` sem falhas: lint, formato, tipos, 114 testes de unidade, 110 de integração, 264 ponta a ponta, `testar-compose.sh`, `openspec validate --all` e gitleaks.
