# Tasks: decks-allocation

> Segue o design aprovado em 25/12/2026. As marcas [P1] a [P11] remetem às decisões em `design.md`.
>
> **Como executar:** pela etapa `openspec-apply-change`, uma tarefa por vez: escrever o teste citado, vê-lo falhar,
> implementar o mínimo, vê-lo passar e fazer um commit. Antes do PR, rodar todas as verificações do `AGENTS.md`. Textos
> visíveis ficam em `src/messages/pt-BR.json`.

## 1. Design e plano

- [x] 1.1 Escrever `design.md`, revisar a proposta, o delta e este plano, e ajustar `pricing-ligamagic`, `import-decklists`, `import-manabox-csv` e `openspec/project.md`. Verificado: `openspec validate --all` sem erros.
- [x] 1.2 **Aprovação do design pelo dono do projeto**, com P1 a P11 respondidas. Verificado: aprovação e data no topo de `design.md`.

## 2. Dados e regras

- [x] 2.1 **Completar o modelo e somar as alocações por deck (REQ-DEC-01, 02, 06 e 10) [P3, P4, P7].**
  - Arquivos: alterar `prisma/schema.prisma`; gerar a migration `decks` e escrever à mão o `CHECK` das partes e do comandante e o preenchimento de `nameKey`; alterar `src/server/collection/items.ts`, `src/server/collection/write.ts`, `tests/support/collection.ts`, `tests/support/cards.ts`, `tests/integration/collection.test.ts` e `tests/integration/comparison.test.ts`.
  - Não fazer junto com outra change que mude o `schema.prisma`. O teste "separa dois decks de mesmo nome", em `comparison.test.ts`, deixa de valer com o nome único e passa a usar dois nomes.
  - Teste que falha primeiro: o banco recusa dois decks com o mesmo `nameKey` na conta, parte desconhecida e comandante no sideboard; com 2 cópias nas principais e 1 no sideboard do mesmo deck, `listItems()`, a comparação e os avisos de reduzir e remover citam o deck uma vez, com 3; juntar dois itens soma cada parte em separado e mantém o comandante.
  - Verificar: `npm run test:integration` e `./scripts/testar-compose.sh` passam; a migration roda em um banco com dois decks de mesmo nome criados à mão.

- [x] 2.2 **Criar, editar, listar e excluir decks (REQ-DEC-01, 08 e 11) [P2, P7].**
  - Arquivos: criar `src/lib/decks.ts`, `src/lib/decks.test.ts`, `src/server/decks/decks.ts`, `src/app/api/decks/route.ts`, `src/app/api/decks/[id]/route.ts` e `tests/integration/decks.test.ts`; alterar `src/server/collection/errors.ts` e, para reaproveitar a limpeza do nome, `src/server/collection/locations.ts`.
  - Interface: `FORMATS`, `toFormat(text: string): string` e `isCommander(format: string): boolean`, em `src/lib/decks.ts`; `listDecks`, `createDeck`, `updateDeck` e `removeDeck`, todas com `userId` primeiro; códigos `DECK_NOT_FOUND` e `DECK_EXISTS`.
  - Teste que falha primeiro: unidade, "commander", "COMMANDER" e "EDH" viram Commander, e "Premodern" fica como foi escrito; integração, "dragoes" é recusado quando já há "Dragões", mas outra conta pode usá-lo, e um deck pode mudar só as maiúsculas do próprio nome; formato vazio responde 400; sair de Commander retira a marca dos comandantes e mantém as cartas; excluir apaga as alocações e mantém itens e locais; deck de outra conta responde 404 e continua intacto; sem sessão, 401.
  - Verificar: `npm test` e `npm run test:integration` passam.

- [x] 2.3 **Alocar com aviso, sem bloqueio (REQ-DEC-02 a 05, 10, 11 e 13) [P3, P4].**
  - Arquivos: criar `src/server/decks/cards.ts`, `src/app/api/decks/[id]/cartas/route.ts` e `src/app/api/decks/[id]/cartas/[itemId]/route.ts`; alterar `src/server/collection/errors.ts` e `tests/integration/decks.test.ts`.
  - Interface: `addCard(userId, deckId, { itemId, quantity, board }): Promise<{ quantity: number; shortage: Shortage | null }>`; `Shortage = { owned: number; allocated: number; otherDecks: { name: string; quantity: number }[] }`; `updateCard` e `removeCard` recebem também a parte; códigos `CARD_NOT_IN_DECK`, `COMMANDER_LIMIT` e `COMMANDER_UNAVAILABLE`.
  - Teste que falha primeiro: com 1 cópia já em um deck, inclusive no sideboard, adicionar a outro grava e devolve `shortage` com o nome do primeiro (**CA-DEC-01**); passar do possuído em um só deck avisa sem citar outros; com cópias livres, `shortage` é nulo; adicionar de novo soma; dez adições simultâneas não perdem nenhuma; mover 1 de 4 deixa 3 e 1; aumentar também avisa, e diminuir não; o terceiro comandante é recusado, assim como um em deck Modern ou no sideboard, e mover o comandante para o sideboard retira a marca; quantidade 0 responde 400; item ou deck de outra conta responde 404, e nada muda.
  - Verificar: `npm run test:integration` passa.

- [x] 2.4 **Montar os dados da página do deck (REQ-DEC-12) [P6].**
  - Arquivos: criar `src/lib/deck-view.ts` e `src/lib/deck-view.test.ts`; alterar `src/server/decks/decks.ts`, `src/server/collection/items.ts` e `tests/integration/decks.test.ts`.
  - Interface: `getDeck(userId, id)`, com nome, formato e cartas; `DeckCard = { card: OfflineCard; typeLine: string | null; board; quantity; commander }`; `groupByType(cards: DeckCard[])`, com o total de cada grupo. `listItems()` passa a aceitar um deck como filtro, para as duas telas montarem a carta do mesmo jeito.
  - Teste que falha primeiro: unidade, "Artifact Land" fica em terrenos, "Artifact Creature" em criaturas, "Instant // Land" em mágicas instantâneas, e sem tipo, em outras; comandantes e sideboard saem dos grupos; grupo vazio não aparece; integração, a carta vem no idioma da cópia, com a quantidade do deck e não a da coleção; deck de outra conta não é encontrado.
  - Verificar: `npm test` e `npm run test:integration` passam. Medir `getDeck()` com 100 cartas e registrar aqui; a meta é 300 ms.
  - Medido em 25/12/2026, com 642 itens na coleção e 4 decks de 100 cartas, 20 vezes: `getDeck()` com mediana de 9 ms e pior caso de 37 ms; `listDecks()`, 18 ms e 29 ms.

- [x] 2.5 **Guardar a legalidade e a identidade de cor das cartas (REQ-DEC-15) [P10].**
  - Arquivos: alterar `prisma/schema.prisma`; gerar a migration `legalidade_das_cartas`; alterar `src/server/cards/scryfall.ts`, `src/server/cards/scryfall.test.ts`, `src/server/cards/sync.ts`, `tests/support/scryfall-cards.json` e `tests/integration/cards.test.ts`.
  - Interface: `CardRow` ganha `legalities: Partial<Record<Format, "legal" | "not_legal" | "banned" | "restricted">>`, só com os sete formatos do app, e `colorIdentity: string[]`; `CARD_FIELDS_VERSION` aumenta em 1.
  - Teste que falha primeiro: unidade, só os sete formatos são guardados, e uma carta sem cor tem identidade vazia, não nula; integração, uma base da versão anterior é recarregada e ganha os dois campos, e a coleção e os decks não mudam.
  - Verificar: `npm test`, `npm run test:integration` e `./scripts/testar-compose.sh` passam. Rodar uma carga real no banco de desenvolvimento e registrar aqui o tempo e o tamanho da tabela antes e depois.
  - Medido em 25/12/2026, em uma cópia do banco de desenvolvimento, para não alterar o banco que o app no ar estava usando: carga de 543.221 cartas em 151 s. Tabela com índices: 291 MB antes e 393 MB depois; logo após a carga, 580 MB, até o PostgreSQL reaproveitar o espaço das linhas antigas. Nenhuma carta ficou sem os dados novos, e as 14 com limite próprio usam frases que a 2.6 reconhece.

- [x] 2.6 **Conferir as regras do formato (REQ-DEC-14 e 15) [P8, P9, P10].**
  - Arquivos: criar `src/lib/deck-rules.ts` e `src/lib/deck-rules.test.ts`; alterar `src/server/decks/decks.ts` e `tests/integration/decks.test.ts`.
  - Interface: `checkDeck(format: string, cards: RuleCard[]): { status: "ok" | "incomplete" | "illegal" | "unchecked"; problems: Problem[]; missingData: boolean }`; cada `Problem` traz um código e as cartas ou os números, e a tela o traduz; `listDecks` e `getDeck` devolvem o resultado.
  - Teste que falha primeiro: unidade, cada cenário de REQ-DEC-14 e 15, e mais: 99 e 101 cartas em Commander; 59, 60 e 80 em Modern; 15 e 16 no sideboard; Commander sem comandante fica incompleto; 2 cópias de uma restrita em Vintage, uma em cada parte; carta não permitida no formato; duas edições somam; limite próprio não libera carta banida; sideboard não conta em Commander; ilegal prevalece sobre incompleto e mantém os dois motivos; sem os dados, `missingData` é verdadeiro e nenhuma carta é apontada como banida; integração, banir uma carta na base muda a situação do deck sem gravar nada nele.
  - Verificar: `npm test` e `npm run test:integration` passam.

## 3. Telas

- [x] 3.1 **Listar e criar decks, com "Decks" na navegação (REQ-DEC-01, REQ-IFC-01 e REQ-PLA-13) [P2, P7].**
  - Arquivos: criar `src/app/(app)/decks/page.tsx`, `src/components/decks/deck-list.tsx`, `src/components/decks/deck-form.tsx`, `src/lib/deck-client.ts` e `tests/e2e/decks.spec.ts`; alterar `src/lib/navigation.ts`, `src/lib/navigation.test.ts`, `src/components/app-navigation.tsx`, `src/messages/pt-BR.json` e `tests/e2e/navigation.spec.ts`, que hoje confere que "Decks" não aparece.
  - Teste que falha primeiro: no PC, "Decks" vem depois de "Coleção"; no celular, fica à esquerda do scan, que continua no centro; sem decks, a página convida a criar o primeiro; criar com um formato da lista e com "Outro" leva ao deck; nome repetido mostra o erro no campo e mantém o que foi digitado; sem conexão, não deixa criar e diz o motivo.
  - Verificar: `npm run build && npm run test:e2e` passa em PC e celular.

- [x] 3.2 **Ver, editar e excluir o deck (REQ-DEC-08, 11 e 12) [P6].**
  - Arquivos: criar `src/app/(app)/decks/[id]/page.tsx`, `src/components/decks/deck-page.tsx` e `src/components/decks/deck-cards.tsx`; alterar `src/components/collection/use-view-mode.ts`, `src/messages/pt-BR.json` e `tests/e2e/decks.spec.ts`.
  - Teste que falha primeiro: abre em lista, com os grupos e as quantidades; a grade mostra as imagens nos mesmos grupos, e a escolha vale ao reabrir sem mudar a da coleção; principais e sideboard têm contagens separadas; renomear e trocar o formato aparecem na hora; excluir pergunta antes, diz que as cartas ficam na coleção e volta à lista de decks; deck de outra conta ou inexistente mostra a mesma página de não encontrado; em 360 px, nada rola para o lado.
  - Verificar: `npm run build && npm run test:e2e` passa em PC e celular, e capturas nos dois temas vão no PR.

- [x] 3.3 **Adicionar cartas na página do deck (REQ-DEC-04 e 13) [P5].**
  - Arquivos: criar `src/components/decks/deck-card-picker.tsx` e `src/components/decks/shortage.tsx`; alterar `src/components/decks/deck-page.tsx`, `src/messages/pt-BR.json` e `tests/e2e/decks.spec.ts`.
  - Teste que falha primeiro: buscar em português acha a carta, com edição, acabamento e cópias livres; depois de adicionar, a janela continua aberta, o foco volta à busca e a carta já está no deck; só pelo teclado dá para adicionar duas seguidas; com 1 cópia em outro deck, o aviso diz quanto há, quanto está alocado e o nome dele, e a carta está gravada (**CA-DEC-01**); dois toques seguidos gravam uma vez; coleção vazia convida a cadastrar.
  - Verificar: `npm run build && npm run test:e2e` passa em PC e celular.

- [x] 3.4 **Ajustar uma carta do deck e designar o comandante (REQ-DEC-02, 10 e 11) [P3, P4].**
  - Arquivos: criar `src/components/decks/deck-card-detail.tsx`; alterar `src/components/decks/deck-page.tsx`, `src/messages/pt-BR.json` e `tests/e2e/decks.spec.ts`.
  - Teste que falha primeiro: em um deck Commander, designar mostra a carta como comandante no alto do deck (**CA-DEC-02**), e uma segunda também; a terceira explica o limite; em um deck Modern, a opção não existe; mover para o sideboard muda as duas contagens; aumentar além do possuído avisa e grava; retirar tira do deck, e a coleção não muda; carta retirada em outra aba gera aviso e atualiza a página.
  - Verificar: `npm run build && npm run test:e2e` passa em PC e celular.

- [x] 3.5 **Adicionar a um deck pelo detalhe da carta e ver os decks dela (REQ-DEC-06 e 13) [P5].**
  - Arquivos: criar `src/components/decks/add-to-deck.tsx`; alterar `src/components/collection/item-detail.tsx`, `src/messages/pt-BR.json`, `tests/e2e/decks.spec.ts` e `tests/e2e/offline.spec.ts`.
  - Teste que falha primeiro: com dois decks criados pela tela e quantidades diferentes, o detalhe mostra os dois com as quantidades (**CA-DEC-03**); adicionar pelo detalhe atualiza "Onde está" e avisa quando faltam cópias; sem decks, oferece criar o primeiro; sem internet, os decks da carta aparecem, e adicionar fica indisponível.
  - Verificar: `npm run build && npm run test:e2e` passa em PC e celular.

- [x] 3.6 **Mostrar "Incompleto", "Ilegal" e os motivos (REQ-DEC-14 e 15) [P8].**
  - Arquivos: criar `src/components/decks/deck-status.tsx`; alterar `src/components/decks/deck-list.tsx`, `src/components/decks/deck-page.tsx`, `src/messages/pt-BR.json`, `tests/support/cards.ts` e `tests/e2e/decks.spec.ts`.
  - Teste que falha primeiro: a etiqueta aparece na lista de decks e no detalhe; os motivos citam as cartas pelo nome da tela; adicionar uma carta repetida grava e muda a etiqueta na hora, e retirá-la a desfaz; o aviso de falta de cópias e o do formato aparecem juntos sem se confundir; "Premodern" não tem etiqueta e diz que não é conferido; com a base sem os dados novos, a tela diz o que não foi conferido; a data dos dados está visível; a etiqueta é lida por leitores de tela e tem contraste suficiente nos dois temas.
  - Verificar: `npm run build && npm run test:e2e` passa em PC e celular, e capturas nos dois temas vão no PR.

- [x] 3.7 **Marcar as cartas com problema na lista e na grade (REQ-DEC-14).** Pedido do dono do projeto em 25/12/2026.
  - Arquivos: alterar `src/lib/deck-rules.ts`, `src/lib/deck-view.ts`, `src/server/decks/decks.ts`, `src/components/ui/card-pocket.tsx`, `src/components/decks/deck-status.tsx`, `src/components/decks/deck-cards.tsx`, `src/components/decks/deck-page.tsx`, `src/messages/pt-BR.json` e os testes deles.
  - Teste que falha primeiro: unidade, cada carta traz os próprios motivos, e uma correta não traz nenhum; integração, a carta banida é marcada nas duas partes, mas não no sideboard de Commander; tela, só a carta com problema é marcada, na lista e na grade, e o motivo continua no alto; corrigir o deck retira a marca.
  - Verificar: `npm test`, `npm run test:integration` e `npm run build && npm run test:e2e` passam em PC e celular.

## 4. Verificação final

- [x] 4.1 **Conferir na tela os avisos que a `collection-core` só comprovou por teste.** Com decks criados pela tela: reduzir a coleção abaixo do alocado (CA-COL-01) e ver o deck como local da carta (CA-COL-02). Verificar: testes em `tests/e2e/decks.spec.ts` passam em PC e celular.
- [x] 4.2 **Montar um deck de verdade.** O dono do projeto cria um dos seus decks no PC e o confere no celular, pelo `./scripts/celular.sh`, inclusive se a etiqueta do formato está certa. Verificar: resultado e data registrados aqui.
  - PC: conferido pelo dono do projeto em 25/12/2026, com tudo certo.
  - Celular: conferido pelo dono do projeto em 25/12/2026, com tudo certo.
- [x] 4.3 Conferir cada cenário do delta e de REQ-DEC-03 a 06 e 08 contra o que foi entregue, e atualizar o README e `openspec/project.md`. Verificar: lista no PR com o teste de cada um, `openspec validate --all` sem erros e revisão de segredos.
  - Conferido em 25/12/2026: lista abaixo, README, `openspec/project.md`, `openspec validate --all` e segredos. A lista está em https://github.com/victordracxler/magic-collectools/pull/46.

### Cenários conferidos

Para copiar no PR (tarefa 4.3).

| Cenário | Teste |
|---|---|
| REQ-DEC-01 · Formato informado | e2e "sem decks, convida a criar o primeiro; o formato da lista leva ao deck" |
| REQ-DEC-01 · Formato fora da lista | e2e "em “Outro”, o deck mostra o formato escrito" |
| REQ-DEC-01 · Nome já usado | e2e "nome repetido mostra o erro no campo e mantém o que foi digitado"; integração "não repete o nome na conta, mas outra conta pode usá-lo" |
| REQ-DEC-02 · Designar, dois e terceiro comandante | e2e "CA-DEC-02: dois comandantes aparecem no alto, e o terceiro explica o limite" |
| REQ-DEC-02 · Deck de outro formato | e2e "em Modern, não há opção de comandante" |
| REQ-DEC-03 e 04 · Uma cópia em dois decks e nome do outro deck | integração "CA-DEC-01: sem cópia livre, grava e avisa citando o outro deck"; e2e "CA-DEC-01: avisa quanto há, quanto está alocado e onde, com a carta já gravada" |
| REQ-DEC-05 · Hábito pessoal não vira bloqueio | os dois testes de CA-DEC-01: a carta é gravada sem confirmação |
| REQ-DEC-06 · Carta em dois decks | e2e "CA-DEC-03: com dois decks criados pela tela, mostra as quantidades em cada um" |
| REQ-DEC-08 · Excluir preserva a coleção | integração "excluir apaga as alocações e mantém os itens e os locais"; e2e "excluir pergunta antes e mantém as cartas na coleção" |
| REQ-DEC-10 · Mover para o sideboard | integração "move 1 de 4 e deixa 3 e 1; mover o resto junta tudo na outra parte"; e2e "mover para o sideboard muda as duas contagens" |
| REQ-DEC-10 · Sideboard ocupa a cópia | integração "a cópia no sideboard de outro deck também está ocupada" |
| REQ-DEC-10 · Comandante vai para o sideboard | integração "o comandante que vai para o sideboard deixa de ser comandante" |
| REQ-DEC-11 · Retirar carta | integração "retirar tira só daquela parte, e a coleção não muda"; e2e "retirar tira do deck, avisa, e a coleção não muda" |
| REQ-DEC-11 · Trocar o formato | integração "ao sair de Commander, as cartas ficam e nenhuma é mais comandante" |
| REQ-DEC-12 · Lista por tipo e trocar para imagens | e2e "abre em lista por tipo; a grade vale ao reabrir, sem mudar a da coleção" |
| REQ-DEC-12 · Deck de outra conta | e2e "deck de outra conta e deck que não existe mostram a mesma página" |
| REQ-DEC-13 · Várias em sequência | e2e "continua aberta, com o foco na busca e a carta já no deck" |
| REQ-DEC-13 · A partir da carta | e2e "CA-DEC-03: com dois decks criados pela tela, mostra as quantidades em cada um" |
| REQ-DEC-13 · Ainda sem decks | e2e "sem decks, oferece criar o primeiro e continua na carta" |
| REQ-DEC-14 · Deck em montagem | e2e "com 62 cartas, está incompleto e faltam 38" |
| REQ-DEC-14 · Cartas demais | unidade "Commander pede exatamente 100, com os comandantes" |
| REQ-DEC-14 · Corrigir o deck | unidade "Commander pede exatamente 100, com os comandantes"; e2e "adicionar uma repetida grava e muda a etiqueta na hora; retirá-la a desfaz" |
| REQ-DEC-14 · Carta com problema marcada | e2e "a carta com problema é marcada na lista e na grade, com o motivo ainda no alto"; integração "marca a carta com problema nas duas partes, mas não no sideboard de Commander" |
| REQ-DEC-14 · Formato sem regras conhecidas | e2e "“Premodern” não tem etiqueta e diz que não é conferido" |
| REQ-DEC-15 · Básico repetido | unidade "terrenos básicos se repetem à vontade, inclusive os nevados e Wastes" |
| REQ-DEC-15 · Não básico repetido | unidade "duas edições de um terreno não básico somam" |
| REQ-DEC-15 · Limite escrito na carta | unidade "o limite escrito na carta vale no lugar do comum" |
| REQ-DEC-15 · Limite somado com o sideboard | unidade "em Modern, principais e sideboard somam: 3 e 2 passam das 4" |
| REQ-DEC-15 · Carta banida | e2e "banida, fora das cores e sem comandante têm motivos próprios"; integração "confere pela outra edição a carta cujo registro saiu da base" |
| REQ-DEC-15 · Fora das cores | unidade "só a carta fora das cores dos dois comandantes é apontada" |
| REQ-DEC-15 · Dados ainda não carregados | e2e "sem os dados novos na base, diz o que ainda não foi conferido" |

## Workflow follow-up

- Arquivar após o merge, pela etapa `openspec-archive-change`; o delta altera REQ-DEC-01 e 02 e acrescenta REQ-DEC-10 a 15.
