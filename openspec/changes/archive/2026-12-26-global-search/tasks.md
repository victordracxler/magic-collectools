# Tasks: global-search

> Segue o design aprovado em 26/12/2026. Cada tarefa: escrever o teste citado, vê-lo falhar, implementar o mínimo e vê-lo passar.
> As marcas [P1] a [P10] remetem às decisões em `design.md`. Textos visíveis ficam em `src/messages/pt-BR.json`.
>
> A ordem importa: a tela "Adicionar carta" só sai na 4.3, quando Buscar já faz tudo o que ela faz.

## 1. Design e plano

- [x] 1.1 **Aprovação do design pelo dono do projeto**, com P1 a P10 respondidas. Verificado: aprovação e data no topo de `design.md`.
- [x] 1.2 Ajustar a proposta e os deltas às escolhas e detalhar as tarefas. Verificado: `openspec validate --all` sem erros.

## 2. Base e regras

- [x] 2.1 **Guardar a cor e o valor de mana das cartas (REQ-BUS-02) [P3, P9].**
  - Arquivos: `prisma/schema.prisma`, a migration `cor_e_custo_das_cartas`, `src/server/cards/scryfall.ts`, `src/server/cards/scryfall.test.ts`, `src/server/cards/sync.ts`, `tests/support/scryfall-cards.json`, `tests/support/cards.ts` e `tests/integration/cards.test.ts`.
  - Não fazer junto com outra change que mude o `schema.prisma`, como a `home-page`.
  - Teste que falha primeiro: unidade, a cor vem da carta ou, se só as faces a têm, da soma delas; uma carta reversível usa o valor de mana da primeira face; um custo ½ é aceito; uma carta sem custo e colorida tem cor. Integração, uma base da versão anterior é recarregada e passa a ter os dois campos, sem mudar a coleção nem os decks.
  - Verificar: `npm test`, `npm run test:integration` e `./scripts/testar-compose.sh`; na base real, a carga termina e nenhuma carta fica sem valor de mana.
  - Feito em 26/12/2026: na base real, a carga terminou em 112 s, com 543.221 impressões, nenhuma sem valor de mana ou cor.
- [x] 2.2 **Definir os filtros e aplicá-los às cartas da coleção (REQ-BUS-02 e 04) [P3, P5, P6, P9].**
  - Arquivos: criar `src/lib/card-filters.ts`, `src/lib/card-filters.test.ts` e `tests/support/card-filter-cases.ts`, a tabela de casos que a 2.3 reaproveita.
  - Teste que falha primeiro: cada linha da tabela de filtros do design, com vermelho e verde nos dois modos de cor e "Incolor" sozinho; "Plant" não acha "Power-Plant"; uma carta de duas faces é achada pelo tipo de qualquer uma; só mínimo, só máximo e os dois; várias raridades; filtros combinados; ir ao endereço e voltar dá os mesmos filtros, e um valor inválido no endereço é ignorado.
  - Verificar: `npm test`.
- [x] 2.3 **Buscar em todas as cartas com filtros (REQ-BUS-01 e 02, CA-BUS-01) [P2, P5, P6].**
  - Arquivos: `src/server/cards/search.ts`, `src/app/api/cartas/route.ts`, `src/lib/collection-client.ts`, `src/components/cards/use-card-search.ts` e `tests/integration/cards.test.ts`. A resposta passa de lista a `{ cards, total }`, e quem a usa hoje é ajustado aqui.
  - Teste que falha primeiro: a tabela da 2.2 dá o mesmo resultado no banco; edição, cor e raridade juntas trazem só o que atende às três, com raridade e edição na mesma impressão; a imagem é de uma impressão que atende aos filtros; uma edição sem cartas em inglês funciona; cada carta aparece uma vez; a segunda página continua a primeira, sem repetir; sem filtro nem 3 letras responde 400, e um nome mais curto que isso também, mesmo com filtro; antes da recarga, cor da carta e custo respondem que estão em preparação, e os outros filtros funcionam.
  - Verificar: `npm run test:integration`; os testes atuais da busca por nome continuam passando.
- [x] 2.4 **Dizer o que a pessoa já tem em cada resultado (REQ-BUS-06, CA-BUS-04) [P2].**
  - Arquivos: `src/server/cards/search.ts`, `src/server/cards/comparison.ts`, de onde sai a soma de cópias e decks para uso comum, `src/app/api/cartas/route.ts`, `tests/integration/cards.test.ts` e `tests/integration/comparison.test.ts`.
  - Teste que falha primeiro: 1 e 2 cópias em duas edições dão 3; 2 cópias, uma em um deck, trazem o nome dele e a quantidade; um deck com a carta de fora também aparece; cópias e decks de outra conta nunca vêm.
  - Verificar: `npm run test:integration`.
- [x] 2.5 **Listar edições e subtipos para escolher (REQ-BUS-02) [P6].**
  - Arquivos: criar `src/server/cards/filter-options.ts` e `src/app/api/cartas/filtros/route.ts`; alterar `src/lib/collection-client.ts`, `tests/support/cards.ts` e `tests/integration/cards.test.ts`.
  - Teste que falha primeiro: "Dragon" vem com "Dragão", pelo nome mais frequente entre as cartas de um só subtipo; um subtipo sem tradução vem só em inglês; a lista muda depois de uma carga nova; a rota exige sessão.
  - Verificar: `npm run test:integration`; na base real, a primeira resposta e a seguinte, com os tempos anotados aqui.
  - Tempos em 26/12/2026, na base real (1.008 edições e 718 subtipos): as respostas seguintes, de 4 a 29 ms. A primeira depois
    de cada carga ou de o app subir, 150 ms com o disco em memória e até 1,4 s sem isso.
- [x] 2.6 **Levar os dados dos filtros na cópia do aparelho (REQ-BUS-05) [P4].**
  - Arquivos: `src/lib/offline/snapshot.ts`, com `SNAPSHOT_VERSION` maior, `src/server/collection/items.ts`, `src/app/api/colecao/route.ts`, `src/lib/offline/store.test.ts` e `tests/integration/collection.test.ts`.
  - Teste que falha primeiro: cada item traz tipo em inglês, cores, identidade, valor de mana e raridade da sua impressão; os nomes em português dos subtipos da coleção vão junto; uma cópia da versão anterior é ignorada até sincronizar.
  - Verificar: `npm test` e `npm run test:integration`; com 642 itens, `GET /api/colecao` continua abaixo de 300 ms.
  - Tempo em 26/12/2026, com 642 itens: de 25 a 111 ms, e 303 ms na primeira leitura, com o disco frio. A primeira resposta
    depois de o app subir também espera a lista da 2.5.

## 3. A tela Buscar

- [x] 3.1 **Buscar pelo nome em todas as cartas (REQ-BUS-01 e 06, REQ-IFC-01 e REQ-PLA-13) [P2].**
  - Arquivos: criar `src/app/(app)/buscar/page.tsx` e `src/components/search/`; alterar `src/lib/navigation.ts`, `src/lib/navigation.test.ts`, `src/components/app-navigation.tsx`, `tests/e2e/navigation.spec.ts` e criar `tests/e2e/search.spec.ts`.
  - Teste que falha primeiro: "Buscar" vem entre Decks e Comparar no PC e à direita do scan no celular, que continua no centro; uma carta que a pessoa não tem aparece uma só vez; a que ela tem mostra "2 na coleção · 1 em" e o nome do deck; o nome em espanhol acha a carta, mostrada em inglês; sem nome, a tela pede um; "Mostrar mais" acrescenta cartas e mantém o foco; recarregar e voltar mantêm a busca; passar o mouse na foto a amplia sem cobrir o nome; a base em preparação é avisada.
  - Verificar: `npm run build && npm run test:e2e`, em PC e celular, a partir de 360 px e nos dois temas.
- [x] 3.2 **Filtrar os resultados (REQ-BUS-02, CA-BUS-01) [P3, P5, P6, P8, P9].**
  - Arquivos: criar `src/components/ui/suggest-field.tsx` e `src/components/cards/card-filters.tsx`; alterar `src/components/search/` e `tests/e2e/search.spec.ts`.
  - Teste que falha primeiro: no PC, os filtros ficam ao lado e continuam à vista ao rolar; no celular, "Filtros" os abre e diz quantos estão ativos; edição, cor e raridade juntas trazem só o que atende às três; trocar entre cor da carta e identidade muda o resultado; "Incolor" desmarca as cores, e o contrário; "Dragão" e "Dragon" escolhem o mesmo subtipo; um texto fora da lista não vira filtro; mínimo maior que o máximo é apontado no campo; "Limpar" volta ao começo; tudo funciona só com o teclado, e o leitor de tela anuncia as sugestões e o total.
  - Verificar: `npm run build && npm run test:e2e`, em PC e celular.
- [x] 3.3 **Buscar só na minha coleção (REQ-BUS-04, CA-BUS-03) [P2, P4].**
  - Arquivos: `src/components/search/`, `src/components/collection/group-items.tsx`, `src/components/collection/item-detail.tsx` e `tests/e2e/search.spec.ts`.
  - Teste que falha primeiro: nenhum resultado é uma carta que a pessoa não tem; trocar a origem mantém nome e filtros; criatura e verde trazem só as criaturas verdes dela, com quantidade, acabamento, local e decks; sem filtro, aparece a coleção inteira; tocar abre o detalhe atual, com editar, adicionar a um deck e comparar; a coleção vazia convida a buscar em todas.
  - Verificar: `npm run build && npm run test:e2e`, em PC e celular.

## 4. Adicionar pela busca

- [x] 4.1 **Abrir a carta e cadastrá-la na coleção, em sequência (REQ-BUS-03 e REQ-COL-01) [P10].**
  - Arquivos: criar `src/app/api/cartas/[oracleId]/route.ts`, com os dados que `getComparison()` já monta; alterar `src/components/search/`, `src/components/collection/add-card.tsx`, de onde saem os campos da cópia para uso comum, `tests/integration/cards.test.ts` e `tests/e2e/search.spec.ts`.
  - Teste que falha primeiro: a janela mostra imagem, custo, tipo, texto e o que a pessoa tem, com "Adicionar à coleção", "Adicionar a um deck" e "Comparar"; salvar fecha a janela, confirma na busca e deixa o foco no nome, com o texto selecionado; condição, idioma e local continuam na carta seguinte; com uma edição no filtro, ela já vem escolhida, e sem isso a pessoa escolhe; dois toques gravam uma vez; em falha, o que foi preenchido continua.
  - Verificar: `npm run test:integration` e `npm run build && npm run test:e2e`, em PC e celular.
- [x] 4.2 **Adicionar a um deck pela busca (REQ-BUS-03, CA-BUS-02, REQ-DEC-13) [P1].**
  - Arquivos: `src/components/search/`, `src/components/decks/add-to-deck.tsx`, `src/components/decks/add-with-copy.tsx`, `tests/integration/decks.test.ts` e `tests/e2e/search.spec.ts`.
  - Teste que falha primeiro: uma carta que a pessoa não tem entra como "Fora da coleção", e a coleção não muda; com "Adicionar também à minha coleção", que começa desligada, entra nos dois; com cópias livres, o deck as usa; pela origem "Minha coleção", um item sem cópias livres é gravado, e o aviso nomeia o outro deck; sem nenhum deck, a janela oferece criar o primeiro.
  - Verificar: `npm run test:integration` e `npm run build && npm run test:e2e`, em PC e celular.
- [x] 4.3 **Trocar "Adicionar carta" por Buscar (REQ-BUS-03 e REQ-COL-01) [P10].**
  - Arquivos: `src/app/(app)/colecao/adicionar/page.tsx`, que passa a redirecionar; `src/components/collection/collection-browser.tsx`, `src/components/collection/locations.tsx`, `src/components/cards/card-picker.tsx`, `src/components/decks/deck-card-picker.tsx`, `README.md`, `tests/e2e/collection.spec.ts` e os outros testes que abrem `/colecao/adicionar`; remover `src/components/collection/add-card.tsx` e os textos que sobrarem.
  - Teste que falha primeiro: "Adicionar carta", na coleção, nos locais e nas duas janelas com a coleção vazia, abre Buscar com o foco no nome; o endereço antigo leva a Buscar.
  - Antes de remover: listar aqui cada teste do bloco "adicionar cartas" de `collection.spec.ts` e o que o substitui em `search.spec.ts`. Nenhum comportamento some sem estar na lista.
  - Verificar: `npm run lint && npm run typecheck && npm test` e `npm run build && npm run test:e2e`.
  - O bloco "adicionar cartas" de `collection.spec.ts` e o que o substitui em `search.spec.ts`:

    | Teste que saiu | Substituto |
    |---|---|
    | busca em português, escolhe a edição, cria um local e mantém os dados para a próxima | em sequência: cria um local, volta ao nome e mantém os dados para a próxima |
    | a busca continua na tela para trocar de carta a qualquer momento | Voltar vai do cadastro à carta e dela à busca; o nome selecionado, no teste da sequência. A lista por cima do formulário deixou de existir: o cadastro agora é uma janela |
    | o erro ao trocar de carta some depois de salvar a atual | se as edições ou os dados não vierem, avisa, e outra carta abre sem o erro |
    | os resultados da busca mostram a foto de cada carta | os resultados mostram a foto e, sem imagem, continuam com o nome |
    | passar o mouse na foto do resultado mostra a carta ampliada | passar o mouse na foto a amplia ao lado, sem cobrir o nome |
    | nome em outro idioma acha a carta, mostrada só em inglês (P12) | o mesmo nome |
    | dois toques seguidos em Adicionar gravam uma vez | o mesmo nome |
    | enquanto abre uma carta, não deixa escolher outra | Não se aplica: a janela abre na hora, por cima dos resultados |
    | edição que só existe em idioma raro já vem com ele escolhido | o mesmo nome |
    | criar o local não desfaz o que mudou durante a espera | o mesmo nome |
    | local digitado e não criado impede salvar e diz o que fazer | local não criado e quantidade inválida impedem salvar e dizem o que fazer |
    | recusa quantidade inválida e não busca com menos de 3 letras | o anterior e "com menos de 3 letras e sem filtro, pede um dos dois e não busca" |
    | avisa que a base de cartas está sendo preparada | o mesmo nome |
    | sem conexão, não deixa adicionar e diz o motivo | o mesmo nome |

## 5. Os mesmos filtros nos outros lugares

- [x] 5.1 **Filtrar ao escolher cartas para comparar (REQ-CMP-06).**
  - Arquivos: `src/components/cards/card-picker.tsx` e `tests/e2e/comparison.spec.ts`.
  - Teste que falha primeiro: filtrar por criatura em "Todas as cartas" e comparar uma carta da coleção com outra que a pessoa não tem; os filtros valem também em "Minha coleção" e continuam ao trocar a origem; uma carta já escolhida segue sem poder repetir.
  - Verificar: `npm run build && npm run test:e2e`, em PC e celular.
- [x] 5.2 **Filtrar na janela "Adicionar ao deck" (REQ-DEC-13) [P7].**
  - Arquivos: `src/components/decks/deck-card-picker.tsx` e `tests/e2e/decks.spec.ts`.
  - Teste que falha primeiro: criatura e custo até 2, sem nome, trazem cartas que podem ser adicionadas; os filtros continuam depois de cada carta e ao trocar a origem; adicionar várias em sequência funciona como hoje.
  - Verificar: `npm run build && npm run test:e2e`, em PC e celular.
- [x] 5.3 **Filtrar sem internet (REQ-BUS-05) [P4].**
  - Arquivos: `src/components/offline/offline-collection.tsx`, `src/components/search/` e `tests/e2e/offline.spec.ts`.
  - Teste que falha primeiro: sem conexão, tipo, subtipo em português, cor, custo e raridade trazem as mesmas cartas que "Minha coleção" traz com internet; abrir `/buscar` leva à coleção do aparelho; com Buscar aberta e a conexão perdida, "Todas as cartas" diz que precisa de internet e aponta para ela.
  - Verificar: `npm run build && npm run test:e2e`, em PC e celular.

## 6. Verificação final

- [x] 6.1 **Medir na base real (REQ-NF-01).** Repetir as consultas da tabela do design pela API, com o banco recém-iniciado e já aquecido, e anotar os tempos aqui. Se alguma passar de 300 ms, criar o índice das impressões em inglês e medir de novo. Verificar: tabela com os tempos nas duas situações.
  - Medido em 26/12/2026, em uma cópia da base real, com 543.221 impressões. Com o banco reiniciado e os arquivos dele fora do
    cache do sistema, uma busca só com filtros lia a tabela inteira e levava 1.240 ms. Por isso o índice das impressões em
    inglês foi criado (`card_english_idx`, 17 MB): a mesma consulta caiu para 71 ms.
  - Pela API, já com o índice. Na coluna "Banco frio", as consultas rodaram na ordem da tabela, e as primeiras deixam em memória
    parte do que as outras leem.

    | Consulta | Banco frio | Aquecido |
    |---|---|---|
    | Listas de edições e subtipos, uma vez a cada carga | 1.353 ms | 151 ms; depois, 7 a 15 ms |
    | Edição e raridade | 106 ms | 19 a 41 ms |
    | Raridade e tipo | 127 ms | 41 a 44 ms |
    | Tipo e identidade, a partir do resultado 3.000 | 143 ms | 50 a 70 ms |
    | Nome, raridade, tipo e identidade | 368 ms | 79 a 104 ms |
    | Só tipo | 118 ms | 67 a 96 ms |
    | Só cor da carta | 75 ms | 45 a 63 ms |
    | Só custo | 83 ms | 47 a 54 ms |
    | Só raridade | 67 ms | 43 a 60 ms |
    | Só subtipo | 54 ms | 44 a 52 ms |
    | Só nome ("the") | 187 ms | 119 a 144 ms |

  - **Ainda acima de 300 ms,** só com o banco frio: a primeira leitura das listas e a primeira busca com nome e filtros. Uma ou
    duas letras do nome com um filtro amplo levavam de 280 a 420 ms; desde o mínimo de 3 letras, essa busca não é mais feita.
- [x] 6.2 Conferir cada cenário dos quatro deltas e CA-BUS-01 a 04 contra o que foi entregue, revisar o README e `openspec/project.md`, reler o diff em busca de segredos e rodar todas as verificações do `AGENTS.md`. Verificar: lista no PR com o teste de cada cenário e `openspec validate --all` sem erros.
  - Cenários dos deltas e o teste de cada um. `cards` é `tests/integration/cards.test.ts`; `casos` é a tabela
    `tests/support/card-filter-cases.ts`, usada na unidade e no banco; os outros são os `.spec.ts` de `tests/e2e`.

    | Requisito | Cenário | Teste |
    |---|---|---|
    | REQ-BUS-01 | Carta que o usuário não tem; carta com muitas edições | `search`: cada carta aparece uma vez |
    | REQ-BUS-01 | Nome curto com um filtro | `search`: com um filtro, um nome com menos de 3 letras não busca; `cards` |
    | REQ-BUS-02, CA-BUS-01 | Filtros combinados | `search`: edição, cor e raridade juntas; `casos` |
    | REQ-BUS-02 | Cor da carta e identidade; duas cores nos dois modos | `search`: cor da carta e identidade; `casos` |
    | REQ-BUS-02 | Subtipo em português | `search`: o subtipo se escolhe em português ou em inglês |
    | REQ-BUS-02 | Faixa de custo | `search`: custo com mínimo e máximo; `casos` |
    | REQ-BUS-02 | Dados em preparação | `cards`; `search`: filtro em preparação é avisado |
    | REQ-BUS-03, CA-BUS-02 | Adicionar ao deck a partir da busca | `search`: uma carta que não tem entra como fora da coleção |
    | REQ-BUS-03 | Deck e coleção de uma vez | `search`: cadastrar também na coleção grava nos dois |
    | REQ-BUS-03 | Item da coleção sem cópias livres | `search`: um item sem cópias livres é gravado |
    | REQ-BUS-03 | Cadastrar várias em sequência | `search`: em sequência |
    | REQ-BUS-04, CA-BUS-03 | Busca só na coleção; filtrar a coleção | `search`: traz só as cartas que a pessoa tem |
    | REQ-BUS-05 | Busca offline | `offline`: sem rede, abre a coleção, busca e mostra uma carta |
    | REQ-BUS-05 | Filtrar sem internet | `offline`: sem rede, os filtros trazem as mesmas cartas |
    | REQ-BUS-06, CA-BUS-04 | Carta já possuída | `search`: cada carta aparece uma vez |
    | REQ-BUS-06 | Cópias em edições diferentes | `cards` |
    | REQ-DEC-13 | Várias em sequência; a partir da carta; ainda sem decks; todas as cartas | `decks`: adicionar cartas da página do deck, do detalhe e de fora da coleção |
    | REQ-DEC-13 | Filtrar na página do deck | `decks`: filtra sem nome |
    | REQ-CMP-06 | Carta que não possui; só as da coleção | `comparison`: em todas as cartas |
    | REQ-CMP-06 | Filtrar as candidatas | `comparison`: filtra nas duas origens |
    | REQ-COL-01 | Adicionar carta completa | `search`: em sequência |
    | REQ-COL-01 | Nome em outro idioma; foto no resultado; ampliar a foto | `search`, um teste para cada |
- [x] 6.3 O dono do projeto cadastra três cartas seguidas por Buscar, monta parte de um deck com os filtros e filtra a coleção sem internet, no PC e no celular. Verificar: resultado e data registrados aqui.
  - PC: testado pelo dono do projeto em 26/12/2026 e aprovado para seguir.
  - Celular: testado pelo dono do projeto em 26/12/2026, com tudo certo.
