# Tasks: collection-core

> Segue o design aprovado em 22/12/2026; as marcas [P1] a [P12] remetem às decisões em `design.md`.
> Os grupos 2 a 5 correspondem aos PRs 2 a 5 de P9, cada um em sua branch
> (`change/collection-core-cartas`, `-itens`, `-telas` e `-offline`) e deixando `main` funcionando. Os ajustes
> pedidos no teste das telas (5.5 a 5.16) entraram no grupo 5, e parte deles saiu em PRs posteriores ao PR 5.
>
> **Como executar:** pela etapa `openspec-apply-change`, uma tarefa por vez. Em cada uma: escrever o teste
> citado, vê-lo falhar, implementar o mínimo, vê-lo passar e fazer um commit. Marcar a tarefa só depois da
> verificação. Antes de cada PR, rodar todas as verificações do `AGENTS.md`.

## Restrições que valem para todas

- Nenhuma dependência nova. Prisma 7.10.1, Next 16.5.3 e as demais versões continuam como estão.
- Textos visíveis em `src/messages/pt-BR.json`; erros da API como código, traduzidos na tela.
- Toda consulta parte do usuário da sessão. Item ou local de outra conta responde 404, como se não existisse.
- Nenhum campo de preço pago, em tabela, rota ou tela.
- Testes de unidade ficam ao lado do código; os de integração, em `tests/integration`, com o banco real.

## Situações que merecem atenção

A spec não as cita, mas são as mais prováveis de incomodar quem usa. Cada uma tem teste na tarefa indicada.

| Situação | O que se espera | Tarefa |
|---|---|---|
| Buscar um nome com `%`, `_` ou `\` | São letras comuns, e não curingas | 2.4 |
| Número de colecionador com letra ou símbolo (`12a`, `123★`) | É aceito e entra na ordem certa: 2, 12, 12a, 100 | 2.1 e 4.1 |
| Carta com duas faces | Nome completo, e frente e verso visíveis | 2.1 e 4.4 |
| Tocar duas vezes em "Adicionar" | Só uma adição | 4.3 |
| Editar um item já removido ou juntado em outra aba | Aviso claro e lista atualizada, sem recriar o item | 4.4 |

## 1. PR 1: design e plano

- [x] 1.1 Escrever `design.md` e alinhar `proposal.md` e o delta de `collection`. Verificado: `openspec validate --all` sem erros.
- [x] 1.2 **Aprovação do design pelo dono do projeto**, com P1 a P9 respondidas. Verificado: aprovação e data no topo de `design.md`.
- [x] 1.3 Refazer este plano e ajustar as changes que dependem desta (`decks-allocation`, `import-manabox-csv` e `global-search`) e as pendências em `openspec/project.md`. Verificado: cada CA e cada requisito da change tem uma tarefa que o comprova.
- [x] 1.4 Registrar a decisão P10, com os dados de jogo para a futura comparação de cartas. Verificado: decisão e data em `design.md`, medição feita na base real e tarefas 2.1 a 2.3 ajustadas.

## 2. PR 2: base de cartas

- [x] 2.1 **Ler uma carta do Scryfall [P10].**
  - Arquivos: criar `src/lib/cards.ts`, `src/server/cards/scryfall.ts` e `src/server/cards/scryfall.test.ts`.
  - Interface: `FINISHES = ["nonfoil", "foil", "etched"]`, `CONDITIONS = ["M", "NM", "SP", "MP", "HP", "D"]` e `LANGUAGES` (`pt`, `en`, `es`, `fr`, `de`, `it`, `ja`, `ko`, `ru`, `zhs`, `zht`), com os tipos `Finish`, `Condition` e `Language`; `parseCard(line: string): CardRow | null`, com os campos de `Card` do design; `CardFace = { name; manaCost?; typeLine?; text?; power?; toughness?; loyalty?; defense? }`, em `src/lib/cards.ts`.
  - Teste que falha primeiro: carta comum em português guarda nome em inglês e impresso; carta de duas faces guarda `A // B` e as duas imagens; imagem `missing` ou `placeholder` vira `null`; número `123★` é mantido; carta que não é de papel devolve `null`; o texto de busca fica sem acento e em minúsculas; `faces` tem uma entrada em carta comum e duas em carta de duas faces, cada uma com seu custo e texto; em português traz o texto impresso e, se ele faltar, não traz `text`; em outros idiomas, `faces` é `null`; poder `*` é mantido como texto.
  - Verificar: `npm test` passa, com linhas reais do Scryfall reduzidas aos campos usados.
- [x] 2.2 **Criar as tabelas `Card` e `CardSync`.**
  - Arquivos: `prisma/schema.prisma`, nova migration `cartas` e `tests/integration/cards.test.ts`.
  - Na migration: `CREATE EXTENSION IF NOT EXISTS pg_trgm`, índice GIN no texto de busca, índice em `oracleId` e unicidade em edição, número e idioma. `faces` é um campo JSON opcional.
  - Teste que falha primeiro: gravar duas cartas de mesma edição, número e idioma é recusado pelo banco.
  - Verificar: `npm run test:integration` passa, e gerar outra migration em seguida resulta em uma vazia.
- [x] 2.3 **Sincronizar a base (REQ-INF-05).**
  - Arquivos: criar `src/server/cards/sync.ts` e `tests/support/scryfall.ts`; alterar `src/instrumentation-node.ts`, `src/server/env.ts` e seu teste, `.env.example`, `docker-compose.yml`, `tests/support/env.ts` e `scripts/testar-compose.sh`.
  - Interface: `syncCards(options?: { apiUrl?: string; now?: Date }): Promise<"loaded" | "current" | "busy">`; `startCardSync(): void`, chamada na inicialização, que confere uma vez por dia e tenta de novo em 1 hora após uma falha; `CARD_FIELDS_VERSION = 1`; variável `CARDS_SYNC` (`on` ou `off`, com `on` como padrão).
  - `tests/support/scryfall.ts` serve a lista de arquivos e um `.jsonl.gz` pequeno em um servidor local.
  - Teste que falha primeiro, em `tests/integration/cards.test.ts`: a primeira carga grava tudo e registra a data; repetir antes de 7 dias não baixa de novo; depois de 7 dias, com arquivo novo, atualiza a carta alterada, inclusive se só o texto de regras mudou, e mantém a que saiu do arquivo; mudar `CARD_FIELDS_VERSION` força a carga; download cortado no meio não registra a data, e a tentativa seguinte completa; duas chamadas juntas fazem uma só carga; uma trava vencida há mais de 2 minutos é assumida.
  - Verificar: `npm run test:integration` e `./scripts/testar-compose.sh` passam sem acessar o Scryfall. Rodar uma carga real uma vez e registrar no PR a quantidade de cartas, o tempo e o tamanho no banco.
- [x] 2.4 **Buscar cartas por nome e listar edições.**
  - Arquivos: criar `src/server/cards/search.ts`, `src/app/api/cartas/route.ts` e `src/app/api/cartas/[oracleId]/impressoes/route.ts`; alterar `src/server/session.ts`, para `withUser()` repassar os parâmetros da rota, e `tests/integration/cards.test.ts`.
  - Interface: `searchCards(name: string): Promise<{ oracleId; name; printedName }[]>`, com até 20 resultados e os nomes que começam pelo texto primeiro; `listPrintings(oracleId: string): Promise<{ cardId; setCode; setName; collectorNumber; releasedAt; finishes; languages; imageUrl }[]>`, da mais nova para a mais antiga, com `cardId` sendo a impressão de base.
  - Teste que falha primeiro: `relamp` acha "Relâmpago" e o nome em inglês acha a mesma carta; `%` e `_` não funcionam como curingas; uma edição em inglês e português aparece uma vez, com os dois idiomas; menos de 3 letras responde 400 `NAME_TOO_SHORT`; antes da primeira carga, 503 `CARDS_NOT_READY`; sem sessão, 401; carta inexistente, 404 `CARD_NOT_FOUND`.
  - Verificar: `npm run test:integration` passa, e a busca na base real responde em até 200 ms, com o tempo registrado no PR.

## 3. PR 3: itens, locais e regras

- [x] 3.1 **Criar as tabelas da coleção [P1, P5].**
  - Arquivos: `prisma/schema.prisma`, nova migration `colecao` e `tests/integration/collection.test.ts`.
  - Modelos: `Location`, `CollectionItem`, `Deck` (usuário, nome e formato) e `Allocation`. Na migration, escrever à mão `NULLS NOT DISTINCT` no índice único do item e `CHECK (quantity > 0)` no item e na alocação. Apagar um item ou um deck apaga as alocações dele.
  - Teste que falha primeiro: dois itens iguais sem local são recusados pelo banco, assim como quantidade 0.
  - Verificar: `npm run test:integration` passa, gerar outra migration resulta em uma vazia e nenhuma coluna guarda preço (CA-COL-03).
- [x] 3.2 **Adicionar itens (REQ-COL-01 e 02).**
  - Arquivos: criar `src/server/collection/items.ts` e `src/app/api/colecao/itens/route.ts`; alterar `tests/integration/collection.test.ts`.
  - Interface: `addItem(userId: string, input: ItemInput): Promise<{ id: string; quantity: number }>`; `ItemInput = { cardId; quantity; finish; condition?; language; locationId? }`, com `condition` valendo `NM` quando ausente, quantidade de 1 a 9999 e, em `language`, um dos `LANGUAGES` ou qualquer outro em que a impressão exista (P11).
  - Teste que falha primeiro: sem condição, grava NM; adicionar um idêntico soma; mudar acabamento, condição, idioma ou local cria outro item; dez adições simultâneas do mesmo item resultam em um item com 10; informar a carta em português ou em inglês da mesma impressão resulta no mesmo item; acabamento que a impressão não tem responde 400 `FINISH_UNAVAILABLE`; uma edição que só existe em phyrexiano é aceita nesse idioma (P11), e um idioma desconhecido responde 400 `LANGUAGE_UNAVAILABLE`; local de outra conta responde 404.
  - Verificar: `npm run test:integration` passa.
- [x] 3.3 **Gerenciar locais de guarda (REQ-COL-06) [P2].**
  - Arquivos: criar `src/server/collection/locations.ts`, `src/app/api/locais/route.ts`, `src/app/api/locais/[id]/route.ts` e `tests/integration/locations.test.ts`.
  - Interface: `listLocations(userId)`, `createLocation(userId, name)`, `renameLocation(userId, id, name)` e `removeLocation(userId, id)`; nome de 1 a 60 caracteres, sem espaços nas pontas.
  - Teste que falha primeiro: "Pasta azul" e "pasta Azul " são o mesmo local, com 409 `LOCATION_EXISTS`; duas contas podem ter locais de mesmo nome; renomear aparece em todos os itens; excluir deixa os itens sem local e junta os que ficarem iguais, com quantidades e alocações somadas.
  - Verificar: `npm run test:integration` passa.
- [x] 3.4 **Editar itens (REQ-COL-04 e 10).**
  - Arquivos: criar `src/app/api/colecao/itens/[id]/route.ts`; alterar `src/server/collection/items.ts` e `tests/integration/collection.test.ts`.
  - Interface: `updateItem(userId, id, changes: Partial<ItemInput>): Promise<{ id: string; merged: boolean; overAllocated: { deck: string; quantity: number }[] }>`.
  - Teste que falha primeiro: com 3 cópias e 2 alocadas, reduzir para 1 salva e devolve o deck afetado (**CA-COL-01**); a soma considera alocações em vários decks; quantidade 0 responde 400 e nada muda; editar até ficar igual a outro junta quantidades e alocações e devolve `merged: true`; item de outra conta responde 404 e continua intacto.
  - Verificar: `npm run test:integration` passa, com CA-COL-01 citado no nome do teste.
- [x] 3.5 **Remover itens (REQ-COL-05).**
  - Arquivos: os mesmos da 3.4.
  - Interface: `removeItem(userId, id, options: { confirmed: boolean }): Promise<{ removed: true } | { removed: false; decks: string[] }>`; na rota, a confirmação vem em `?confirmado=1`.
  - Teste que falha primeiro: item alocado sem confirmação responde 409 `HAS_ALLOCATIONS` com os nomes dos decks e nada muda; confirmado, some junto com as alocações, e os decks continuam; item de outra conta responde 404.
  - Verificar: `npm run test:integration` passa.
- [x] 3.6 **Entregar a coleção real em `GET /api/colecao` (REQ-COL-07 e 08).**
  - Arquivos: criar `src/lib/card-image.ts` e seu teste; alterar `src/server/collection/items.ts`, `src/app/api/colecao/route.ts`, `src/lib/offline/snapshot.ts`, `src/lib/offline/store.test.ts`, `tests/e2e/offline.spec.ts` e `tests/integration/collection.test.ts`.
  - Interface: `SNAPSHOT_VERSION = 2`; `OfflineCard = { id; scryfallId; oracleId; name; printedName; setCode; setName; collectorNumber; quantity; finish; condition; language; location: { id; name } | null; decks: { name; quantity }[]; imageUrl; imageBackUrl; addedAt }`; `listItems(userId): Promise<OfflineCard[]>`; `pickImages(localized, base)` e `largeImage(url)`.
  - Teste que falha primeiro: cópia em português sem imagem própria traz nome em português e imagem em inglês; idioma que não existe no Scryfall usa a impressão de base; sem nenhuma imagem, `null`; a resposta só tem itens da conta da sessão; nenhuma chave da resposta fala em preço (CA-COL-03).
  - Verificar: `npm test`, `npm run test:integration` e `npm run test:e2e` passam, e com 642 itens a resposta leva até 300 ms no servidor, com o tempo registrado no PR.

## 4. PR 4: telas

- [x] 4.1 **Filtrar e ordenar no navegador (REQ-COL-09).**
  - Arquivos: criar `src/lib/collection-view.ts` e `src/lib/collection-view.test.ts`.
  - Interface: `type CollectionView = { name; set; finish; condition; language; locationId; sort: "nome" | "edicao" | "quantidade" | "inclusao"; direction: "asc" | "desc" }`; `applyView(cards: OfflineCard[], view: CollectionView): OfflineCard[]`; `viewFromParams(params: URLSearchParams)` e `viewToParams(view)`.
  - Teste que falha primeiro: filtros combinados atendem a todos; o nome procura no inglês e no impresso, sem acento; "Sem local" é um filtro; na mesma edição, os números ficam 2, 12, 12a, 100; parâmetro desconhecido no endereço é ignorado; 642 itens são filtrados em até 100 ms.
  - Verificar: `npm test` passa.
- [x] 4.2 **Mostrar a coleção em tabela, lista e grade (REQ-COL-09) [P3].**
  - Arquivos: criar `src/components/collection/collection-browser.tsx`, `collection-table.tsx`, `collection-grid.tsx` e `collection-filters.tsx`, `tests/support/cards.ts` e `tests/e2e/collection.spec.ts`; alterar `src/app/(app)/colecao/page.tsx`, `playwright.config.ts` e `src/messages/pt-BR.json`.
  - `tests/support/cards.ts` grava as cartas de exemplo e o registro de carga no banco `_e2e` antes dos testes, pelo cliente do Prisma, e cria itens e decks para uma conta.
  - Linhas fora da tela usam `content-visibility`, e as imagens da grade, `loading="lazy"`.
  - Teste que falha primeiro, em desktop e celular: a coleção abre em tabela no PC e em lista no celular; alternar para a grade mantém o filtro; recarregar mantém a escolha e os filtros; carta sem imagem mostra nome e edição na grade; coleção vazia convida a adicionar.
  - Verificar: `npm run build && npm run test:e2e` passa, e capturas das três visões vão no PR.
- [x] 4.3 **Adicionar cartas pela tela (REQ-COL-01).**
  - Arquivos: criar `src/app/(app)/colecao/adicionar/page.tsx`, `src/components/collection/add-card.tsx`, `src/components/collection/item-fields.tsx` e `src/lib/collection-client.ts`; alterar `tests/e2e/collection.spec.ts` e `src/messages/pt-BR.json`.
  - Interface: `item-fields.tsx` tem os campos usados também na edição, inclusive criar um local na hora; `collection-client.ts` chama as rotas, devolve o código de erro e emite o evento `colecao-alterada` após cada alteração.
  - Teste que falha primeiro: buscar em português, escolher a edição, criar um local e salvar mostra a carta na coleção; condição, idioma e local continuam preenchidos para a próxima; só aparecem os acabamentos da impressão; dois toques seguidos em "Adicionar" gravam uma vez; `CARDS_NOT_READY` mostra "Preparando a base de cartas"; sem conexão, o botão fica desabilitado com "Requer conexão".
  - Verificar: `npm run test:e2e` passa, em desktop e celular.
- [x] 4.4 **Detalhe, edição e remoção (REQ-COL-04, 05, 06, 07 e 10) [P4].**
  - Arquivos: criar `src/components/collection/item-detail.tsx`; alterar `collection-browser.tsx`, `tests/e2e/collection.spec.ts` e `src/messages/pt-BR.json`.
  - A edição envia só os campos alterados: a soma pode passar de 9999, que é o limite por envio.
  - A imagem usa `largeImage()` e volta à `normal`, já guardada no aparelho, se não carregar.
  - Teste que falha primeiro: carta alocada mostra o deck como local e, sem alocação, a pasta ou caixa (**CA-COL-02**); reduzir abaixo do alocado salva e avisa o deck (**CA-COL-01**); de 1 para 0 pergunta, e cancelar mantém 1; remover item alocado cita os decks antes de confirmar; edição que junta itens avisa; carta de duas faces mostra o verso; item removido em outra aba gera aviso e atualiza a lista.
  - Verificar: `npm run test:e2e` passa, com CA-COL-01 e CA-COL-02 citados nos nomes dos testes.
- [x] 4.5 **Tela de locais [P2].**
  - Arquivos: criar `src/app/(app)/locais/page.tsx` e `src/components/collection/locations.tsx`; alterar `src/app/(app)/layout.tsx`, `tests/e2e/collection.spec.ts` e `src/messages/pt-BR.json`.
  - Teste que falha primeiro: renomear um local aparece na coleção; excluir pede confirmação, diz quantos itens ficam sem local e os mantém na coleção; nome repetido mostra erro no campo.
  - Verificar: `npm run test:e2e` passa, em desktop e celular.

## 5. PR 5: offline com dados reais e aceite

- [x] 5.1 **Atualizar a cópia do aparelho após cada alteração.**
  - Arquivos: alterar `src/components/offline/collection-sync.tsx`, `src/lib/offline/sync.ts` e `tests/e2e/offline.spec.ts`.
  - O componente escuta `colecao-alterada`; se já houver uma sincronização em curso, faz outra em seguida. As imagens de frente e verso são baixadas.
  - Teste que falha primeiro: adicionar uma carta e ficar sem rede logo após a sincronização mostra a carta em `/offline`; duas alterações seguidas deixam a cópia com a última; remover um item apaga a imagem que ninguém mais usa.
  - Verificar: `npm run test:e2e` passa.
- [x] 5.2 **Consulta offline completa (REQ-PLA-04 e 05).**
  - Arquivos: alterar `src/components/offline/offline-collection.tsx`, `tests/e2e/offline.spec.ts` e `src/messages/pt-BR.json`.
  - Usa `applyView()` na busca e mostra nome impresso, edição, acabamento, condição, idioma, local, decks e verso, sem nenhuma ação de edição.
  - Teste que falha primeiro: sem rede, buscar pelo nome em português e pelo nome em inglês acha a mesma carta, e o detalhe mostra o local e a imagem.
  - Verificar: `npm run test:e2e` passa.
- [x] 5.3 **Aceite no celular com dados reais (CA-PLA-01).** O dono do projeto instala o app pelo `./scripts/celular.sh`, cadastra cartas suas, ativa o modo avião, abre a coleção, vê uma carta com imagem e a encontra pela busca. Verificar: resultado e data registrados aqui; sem isso, a tarefa fica aberta. **Resultado: aprovado pelo dono do projeto em 22/12/2026, no celular Android dele.**
- [x] 5.5 **Mostrar só português e inglês no resultado da busca [P12].**
  - Arquivos: alterar `src/server/cards/search.ts`, `tests/integration/cards.test.ts`, `tests/support/cards.ts` e `tests/e2e/collection.spec.ts`.
  - Teste que falha primeiro: o nome em espanhol acha a carta, que aparece só em inglês, mesmo que exista em português; as achadas em português ou inglês vêm antes, inclusive quando as de outros idiomas passam de 20.
  - Verificar: `npm run test:integration` e `npm run test:e2e` passam, e a busca com 3 letras continua em até 200 ms com a base real.
- [x] 5.6 **Nome em inglês abaixo da carta na grade.**
  - Arquivos: alterar `src/components/collection/collection-grid.tsx` e `tests/e2e/collection.spec.ts`.
  - Teste que falha primeiro: carta em português mostra o nome em inglês abaixo da imagem, em desktop e celular.
  - Verificar: `npm run test:e2e` passa.
- [x] 5.7 **Grade também na consulta sem internet.**
  - Arquivos: criar `src/components/collection/view-mode-toggle.tsx`; alterar `offline-collection.tsx`, `collection-browser.tsx` e `tests/e2e/offline.spec.ts`.
  - Teste que falha primeiro: quem deixou a coleção em grade a vê em grade sem rede, com as imagens; dá para buscar, abrir a carta e voltar à lista.
  - Verificar: `npm run test:e2e` passa, em desktop e celular.
- [x] 5.8 **Trocar a edição de uma carta pela tela (REQ-COL-10).** Lacuna achada na conferência final: a rota já aceitava, mas a tela da tarefa 4.4 não oferecia.
  - Arquivos: criar `src/components/collection/printing-picker.tsx`; alterar `add-card.tsx`, `item-detail.tsx`, `item-fields.tsx` e `tests/e2e/collection.spec.ts`.
  - Teste que falha primeiro: trocar a edição grava a nova e ajusta o acabamento que ela não tem; cancelar a escolha não muda nada; carta de uma só edição não oferece a troca.
  - Verificar: `npm run test:e2e` passa, em desktop e celular.
- [x] 5.9 **Busca sempre visível na tela de adicionar,** no lugar do botão "Trocar de carta".
  - Arquivos: alterar `src/components/collection/add-card.tsx`, `src/messages/pt-BR.json` e `tests/e2e/collection.spec.ts`.
  - Teste que falha primeiro: com uma carta escolhida, tocar na busca reabre os resultados sem perder o que foi preenchido; digitar substitui o texto anterior; escolher outra carta troca a atual.
  - Verificar: `npm run test:e2e` passa, em desktop e celular.
- [x] 5.10 **Texto da carta em inglês no detalhe (REQ-COL-14).**
  - Arquivos: alterar `src/server/collection/items.ts`, `src/lib/offline/snapshot.ts`, `src/components/collection/card-info.tsx`, `item-detail.tsx`, `offline-collection.tsx`, `src/messages/pt-BR.json` e os testes da coleção e do modo sem internet.
  - Teste que falha primeiro: cópia em português traz o texto em inglês; carta de duas faces traz o de cada uma; sem a impressão em inglês, vale a edição em inglês mais nova; sem internet, o texto também aparece.
  - Verificar: `npm run test:integration` e `npm run test:e2e` passam, e a coleção continua respondendo em até 300 ms.
- [x] 5.11 **Ordenar pelo nome em inglês (REQ-COL-09).**
  - Arquivos: alterar `src/lib/collection-view.ts`, `src/lib/collection-view.test.ts`, `src/messages/pt-BR.json` e `tests/e2e/collection.spec.ts`.
  - Teste que falha primeiro: cópias em português seguem a ordem do nome em inglês, na ordem por nome e no desempate das outras.
  - Verificar: `npm test` e `npm run test:e2e` passam.
- [x] 5.12 **Detalhe da carta: fechar sempre visível e fundo parado.**
  - Arquivos: alterar `src/app/globals.css`, `src/components/collection/ui.tsx`, `item-detail.tsx`, `card-info.tsx`, `offline-collection.tsx`, `tests/e2e/collection.spec.ts` e `tests/e2e/offline.spec.ts`.
  - Teste que falha primeiro: com o detalhe aberto, deslizar não rola a lista de trás; o botão de fechar tem até 44 px e continua visível ao rolar o detalhe até o fim.
  - Verificar: `npm run test:e2e` passa, em desktop e celular.
- [x] 5.13 **Ampliar a imagem no detalhe (REQ-COL-07).**
  - Arquivos: alterar `src/components/collection/card-info.tsx`, `src/messages/pt-BR.json`, `tests/e2e/collection.spec.ts` e `tests/e2e/offline.spec.ts`.
  - Teste que falha primeiro: tocar na foto abre a face à mostra em tamanho maior; fechar volta ao detalhe, que continua aberto; carta sem imagem não oferece ampliar; sem internet, usa a imagem guardada.
  - Verificar: `npm run test:e2e` passa, em desktop e celular.
- [x] 5.14 **Agrupar edições da mesma carta (REQ-COL-15).**
  - Arquivos: criar `src/components/collection/group-dialog.tsx`; alterar `src/lib/collection-view.ts` e o teste dele, `use-view-mode.ts`, `view-mode-toggle.tsx`, `collection-browser.tsx`, `collection-table.tsx`, `collection-grid.tsx`, `offline-collection.tsx`, `src/messages/pt-BR.json`, `tests/e2e/collection.spec.ts` e `tests/e2e/offline.spec.ts`.
  - Teste que falha primeiro: duas edições viram uma carta com o total de cópias; a ordem por quantidade usa o total; abrir o grupo leva a cada item e volta; a escolha sobrevive a recarregar e vale sem internet.
  - Verificar: `npm test` e `npm run test:e2e` passam, em desktop e celular.
- [x] 5.15 **Foto da carta nos resultados da busca (REQ-COL-01).**
  - Arquivos: alterar `src/server/cards/search.ts`, `src/lib/card-image.ts` e o teste dele, `src/components/collection/add-card.tsx`, `tests/integration/cards.test.ts` e `tests/e2e/collection.spec.ts`.
  - Teste que falha primeiro: o resultado traz a imagem mais nova no idioma do nome mostrado, ou a do outro idioma se faltar; nunca a de um terceiro idioma nem a de registro substituído; carta sem imagem continua no resultado; depois de Esc, tocar na busca reabre a lista.
  - Verificar: `npm run test:integration` e `npm run test:e2e` passam, e a busca com 3 letras continua em até 200 ms com a base real.
- [x] 5.16 **Foto ampliada ao passar o mouse nos resultados da busca (REQ-COL-01).**
  - Arquivos: alterar `src/components/collection/add-card.tsx` e `tests/e2e/collection.spec.ts`.
  - Teste que falha primeiro: com o mouse sobre a foto, a carta aparece maior, inteira na janela e sem cobrir o nome, também no último resultado; some quando o mouse sai; com toque, não aparece.
  - Verificar: `npm run test:e2e` passa.
- [x] 5.4 **Conferência final da change.** Verificar: lista no PR com cada requisito e o teste que o comprova; nenhum valor ou campo de preço pago em tela, rota ou banco (CA-COL-03); outra conta não vê a coleção (REQ-COL-08); README atualizado com a base de cartas e `CARDS_SYNC`; `openspec validate --all` e gitleaks sem achados.

## Workflow follow-up

- Arquivar após o aceite da 5.3 e o merge do último PR, pela etapa `openspec-archive-change`. O delta foi
  incorporado à spec de `collection` em 22/12/2026, então o arquivamento usa `--skip-specs`. Antes, conferir se o
  delta não mudou desde então; se mudou, sincronizar de novo.
- Seguir para `decks-allocation`, que confere na tela os avisos de CA-COL-01 e CA-COL-02 com decks reais.
