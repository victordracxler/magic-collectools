# Tasks: card-rulings

> Segue o design aprovado em 25/12/2026. **As tarefas de código só começam depois das changes do MVP [P6].** As marcas
> [P1] a [P6] remetem às decisões em `design.md`.
>
> **Como executar:** pela etapa `openspec-apply-change`, uma tarefa por vez: escrever o teste citado, vê-lo falhar,
> implementar o mínimo, vê-lo passar e fazer um commit. Antes do PR, rodar todas as verificações do `AGENTS.md`.

## 1. Design e plano

- [x] 1.1 Escrever `proposal.md`, `design.md`, o delta e este plano. Verificado: `openspec validate --all` sem erros.
- [x] 1.2 **Aprovação do design pelo dono do projeto**, com P1 a P6 respondidas. Verificado: aprovação e data no topo de `design.md`.
- [x] 1.3 Incluir a change nas listas de `openspec/project.md` e do README, e "ruling" no glossário de `openspec/project.md`. Verificado: a change aparece em "Changes planejadas depois do MVP", na matriz e na árvore de pastas do README.

## 2. Dados

- [ ] 2.1 **Carregar os rulings do Scryfall (REQ-COL-17) [P2].**
  - Arquivos: criar `src/server/cards/bulk.ts`, `src/server/cards/rulings.ts`, `tests/integration/rulings.test.ts` e a migration `rulings`; alterar `prisma/schema.prisma`, `src/server/cards/sync.ts`, `src/server/cards/sync.test.ts`, `tests/support/scryfall.ts` e `tests/support/collection.ts`.
  - Interface: `Ruling = { date: string; text: string }`, em `src/lib/cards.ts`; `syncRulings(options?): Promise<SyncResult>`, com as mesmas opções de `syncCards()`.
  - Teste que falha primeiro: grava só os da Wizards, sem repetidos e do mais recente para o mais antigo, mantendo a ordem do arquivo em datas iguais; não baixa de novo antes de 7 dias nem quando o arquivo é o mesmo; um ruling que saiu do arquivo sai do banco; download cortado, arquivo vazio, sem rulings da Wizards ou com muitos defeitos mantém os anteriores; quem perdeu a trava não grava; com a base de cartas em dia, carrega só os rulings; em `startCardSync()`, a falha de um passo não impede o outro.
  - Verificar: `npm test` e `npm run test:integration` passam. Rodar uma carga real no banco de desenvolvimento e registrar aqui o total, o tempo e o pico de memória.

- [ ] 2.2 **Levar os rulings e o link ao detalhe e à cópia offline (REQ-COL-17 e 18) [P1, P3].**
  - Arquivos: criar `src/lib/gatherer.ts` e `src/lib/gatherer.test.ts`; alterar `src/server/collection/items.ts`, `src/lib/offline/snapshot.ts`, `tests/integration/collection.test.ts` e os exemplos de `OfflineCard` em `src/lib/collection-view.test.ts`, `src/lib/offline/store.test.ts` e `tests/e2e/offline.spec.ts`.
  - Interface: `gathererSearchUrl(card: { name: string; typeLine: string | null }): string`; `OfflineCard.rulings: { gathererUrl: string; items: Ruling[] } | null`; `SNAPSHOT_VERSION` aumenta em 1.
  - Teste que falha primeiro: unidade, "Fire // Ice" usa o nome completo, "Altar of Bhaal // Bone Offering" usa só a primeira parte, e acento, aspas, vírgula e `&` chegam intactos ao endereço; integração, cópias em português e em inglês, de edições diferentes, trazem os mesmos rulings, e carta sem rulings traz `null`.
  - Verificar: `npm test` e `npm run test:integration` passam. Medir a resposta de `GET /api/colecao` com 642 cartas, antes e depois, e registrar aqui.

## 3. Tela

- [ ] 3.1 **Mostrar os rulings no detalhe (REQ-COL-17 e 18) [P1, P4].**
  - Arquivos: alterar `src/components/collection/card-info.tsx`, `src/components/collection/item-detail.tsx`, `src/messages/pt-BR.json`, `tests/support/collection.ts` e `tests/e2e/collection.spec.ts`.
  - Interface: `CardRulings({ card }: { card: OfflineCard })`, depois de `CardText` nos dois modos do detalhe.
  - Teste que falha primeiro: a seção vem fechada, com o total; abre por toque e por teclado e mostra textos, datas, idioma e fonte; volta fechada ao trocar de carta; sem rulings, não aparece; o link tem o endereço esperado e abre em outra aba; com o texto mais longo, nada rola para o lado em 360 px nem no painel do PC.
  - Verificar: `npm run build && npm run test:e2e` passa em PC e celular, e capturas nos dois temas vão no PR.

- [ ] 3.2 **Ler os rulings sem internet (REQ-COL-17 e 18) [P3].**
  - Arquivos: alterar `src/components/collection/card-info.tsx` e `tests/e2e/offline.spec.ts`.
  - Teste que falha primeiro: sem rede, a seção mostra os rulings guardados, e o link vira texto com o aviso de que requer conexão; ao reconectar, o link volta.
  - Verificar: `npm run build && npm run test:e2e` passa em PC e celular.

## 4. Verificação final

- [ ] 4.1 **Conferir o link no Gatherer real, à mão.** Uma pessoa abre no navegador, sem script, porque os termos da Wizards proíbem a coleta automática, o endereço de 30 cartas com rulings, com ao menos duas de cada tipo: comum, dividida, de virar, dupla face, aventura, promocional, com acento e com aspas. Verificar: registrar aqui quantas aparecem no resultado e quais não. Se um tipo inteiro falhar, rever a decisão 5 do design antes do PR.
- [ ] 4.2 **Conferir no aparelho.** O dono do projeto abre uma carta sua com rulings pelo `./scripts/celular.sh`, com e sem internet, e toca no link. Verificar: resultado e data registrados aqui.
- [ ] 4.3 Conferir cada cenário do delta contra o que foi entregue e rodar todas as verificações do `AGENTS.md`. Verificar: lista no PR com o teste de cada um e `openspec validate --all` sem erros.

## Workflow follow-up

- Arquivar após o merge, pela etapa `openspec-archive-change`; o delta acrescenta REQ-COL-17 e REQ-COL-18 à spec `collection`.
