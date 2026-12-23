# Design: collection-core

> **Status: aprovado pelo dono do projeto em 22/12/2026,** com a opção A em P5 a P8 e os cinco PRs de P9.
> P10, para preparar a comparação de cartas, P11, sobre idiomas raros, e P12, sobre os idiomas da busca, foram
> acrescentadas por ele no mesmo dia (ver [Decisões do dono do projeto](#decisões-do-dono-do-projeto)). Os
> ajustes que ele pediu ao testar as telas estão nas seções 5 e 6 e em P12, cada um com a data.

## Context

O motivo e o escopo estão em `proposal.md`; os requisitos, nos deltas desta change e em
`openspec/specs/{collection,infra,platform}`. O que condiciona a solução:

- **Já existem** as contas, `withUser()` e `requireUser()`, a página `/colecao` vazia, `GET /api/colecao`
  sem cartas e a cópia offline, com snapshot e download de imagens.
- **Não há nenhuma carta no banco.** Toda carta exibida precisa corresponder a uma impressão da base do
  Scryfall (REQ-INF-05), e nenhuma change previa essa base. Sem ela não há nome, edição nem imagem.
- **Decks só têm design na `decks-allocation`,** mas REQ-COL-04, 05 e 06 dependem de alocações.
- **Scan, importação e busca global** vão gravar itens pelas mesmas regras.

### O que foi medido

Arquivo `all_cards` do Scryfall de 22/12/2026, lido em fluxo no computador do dono do projeto, com
PostgreSQL 16 no Docker:

| Medida | Resultado |
|---|---|
| Download compactado | 219 MB |
| Cartas de papel, em todos os idiomas | 543.216 |
| Impressões distintas (edição + número) | 111.145 |
| Ler e filtrar o arquivo | 27 s, com pico de 336 MB de memória |
| Gravar tudo na primeira vez, com índices | 31 s |
| Repetir sem mudanças | 23 s |
| Tamanho no banco, com índices | 278 MB |
| Busca por parte do nome | 2 a 12 ms |
| Cartas em português | 38.896, das quais 9.786 sem imagem própria |
| Dessas 9.786, com imagem em inglês | 9.411 |
| Cartas em português que têm regras | 38.404, das quais 31.161 com o texto em português |
| Das 7.243 sem esse texto, com a mesma impressão em inglês | 6.883 |
| Custo, texto e atributos de todos os idiomas, no banco | 160 MB a mais |

Cada idioma de uma impressão tem o próprio `scryfall_id`.

Na implementação, a mesma carga feita pelo app em produção, já com `faces`, levou 108 s, incluindo o download,
e ocupou 312 MB no banco. O processo chegou a 1 GB de memória, porque o Node adia a limpeza quando há folga:
uma amostra de 80 mil linhas passou com o heap limitado a 200 MB. Durante a carga, `/api/health` respondeu em
até 58 ms.

## Goals / Non-Goals

**Goals:**

- Adicionar, ver, filtrar, ordenar, editar e remover itens, no PC e no celular.
- Um só conjunto de funções para gravar itens, que scan, importação e busca global reutilizam.
- Base de cartas que se instala e se atualiza sozinha, sem passo manual (CA-INF-01).
- Coleção real disponível sem internet (CA-PLA-01).

**Non-Goals:**

- Telas de decks e alocação manual (ver P5).
- Filtros da busca global, preços, importação e exportação.
- A tela de comparar cartas, que terá change própria. Aqui só entram os dados de que ela precisa (P10).
- Mudar só parte das cópias de um item de uma vez. Para mover 1 de 4 cópias, reduz-se o item e
  adiciona-se outro.
- Desfazer edição ou remoção.

## Decisions

### 1. Base de cartas: cópia local, sincronizada pelo próprio app

Ao iniciar, e depois uma vez por dia, o servidor confere se há arquivo novo no Scryfall. Ele baixa o
arquivo quando a última carga tem 7 dias ou mais, quando nunca houve carga ou quando os campos que
guardamos mudaram (um número de versão no código).

- **Processamento em fluxo:** descompacta, lê linha a linha e grava em lotes de 2.000, com
  `INSERT ... ON CONFLICT` a partir de JSON. Linhas iguais não são regravadas. Não exige pacote novo.
- **Versionada:** `CardSync` guarda a data do arquivo carregado, gravada só no fim. Uma carga
  interrompida é refeita do início, sem prejuízo, porque os lotes podem ser repetidos.
- **Uma por vez:** a linha de `CardSync` funciona como trava, renovada a cada lote. Se o app parar no meio,
  ela vence em 2 minutos e a carga recomeça. Quem perde a trava para sem gravar mais nada.
- **Tolera defeitos isolados:** um registro incompleto é pulado, com aviso no log. Acima de 100, a carga
  falha, porque o formato do arquivo deve ter mudado.
- **Nada é apagado:** uma carta que saia do Scryfall continua no banco, porque pode estar em uma coleção.
  Se ele trocar o registro de uma impressão por outro, o antigo é marcado como substituído (`replaced`) e sai
  da busca. Sem isso, os dois disputariam a mesma edição, número e idioma, e a carga pararia. Por isso esse
  índice único ignora os substituídos e é escrito à mão na migration (ajuste feito na implementação).
- **Falha não derruba o app:** a causa vai para o log e há nova tentativa em 1 hora. Até a primeira
  carga terminar, a tela de adicionar mostra "Preparando a base de cartas".
- **`CARDS_SYNC=off`** desliga a sincronização. Testes e CI usam isso, com poucas cartas gravadas pelo
  próprio teste; a sincronização é testada contra um servidor local com um arquivo pequeno.

**Alternativas:**
- *Serviço separado no Compose:* isola a memória da carga, mas acrescenta uma imagem e não funciona com
  `npm run dev`. É o caminho se a carga atrapalhar o uso.
- *Consultar a API a cada busca:* dispensa a base, mas contraria REQ-INF-05 e para se o Scryfall parar.
- *Só inglês e português:* ocuparia menos da metade, mas uma carta em japonês apareceria com a imagem em
  inglês mesmo havendo a japonesa, contra REQ-COL-07.

### 2. Modelo de dados

| Tabela | Conteúdo |
|---|---|
| `Card` | Uma linha por `scryfall_id`: `oracleId`, idioma, nome em inglês e impresso, edição, número, data, raridade, tipo, acabamentos, situação da imagem, endereços da imagem (frente e verso), texto de busca, dados de jogo (`faces`) e se foi substituída (`replaced`) |
| `CardSync` | Data do arquivo carregado, versão dos campos e trava |
| `Location` | Local de guarda de um usuário; nome único por usuário, sem diferenciar acento e maiúscula |
| `CollectionItem` | Usuário, impressão, quantidade, acabamento, condição, idioma, local (opcional) e datas |
| `Deck` | Usuário, nome e formato (ver P5) |
| `Allocation` | Deck, item e quantidade; um registro por par |

**A impressão do item é a de base, e o idioma é um campo à parte.** `CollectionItem.cardId` aponta para a
carta em inglês daquela edição e número, ou para a única que existir. Para exibir, procura-se a carta de
mesma edição e número no idioma da cópia, e dela vêm nome, imagem e `scryfall_id`. O motivo: cartas em
português costumam entrar no Scryfall depois das inglesas. Se o item apontasse para a carta do idioma,
duas cópias iguais, uma cadastrada antes e outra depois, virariam itens distintos.

**Itens iguais são garantidos pelo banco:** um índice único em usuário, carta, acabamento, condição,
idioma e local. Como o local pode ficar vazio, o índice usa `NULLS NOT DISTINCT`, escrito à mão na
migration. Testado: o Prisma 7.10.1 não tenta desfazê-lo. A quantidade tem `CHECK (quantity > 0)`.

**Imagem,** na ordem: a do idioma da cópia; a da impressão de base; um aviso com nome e edição. Imagens
marcadas pelo Scryfall como `missing` ou `placeholder` contam como ausentes. A lista e o offline usam o
tamanho `normal`; o detalhe com internet, o `large`; e o resultado da busca, o `small` (P12).
Cartas de dupla face guardam as duas imagens.

**Dados de jogo (P10):** `faces` é um campo JSON com uma entrada por face: nome, custo de mana, tipo, texto de
regras, poder, resistência, lealdade e defesa, só com os valores que a face tem. Uma carta de duas faces tem
custos e textos distintos, que colunas simples misturariam.

- Só cartas em inglês e português guardam `faces`: são 147 mil das 543 mil, e a interface do MVP é em
  português. Isso evita a maior parte dos 160 MB medidos.
- Em inglês, o texto é o oficial e atualizado. Em português, é o impresso na carta, que pode estar
  desatualizado em impressões antigas. Sem texto em português, o campo fica ausente, e quem exibe usa o inglês.
- Nas telas desta change e na cópia offline entra só o texto em inglês, no detalhe da carta (REQ-COL-14). Os
  demais dados ficam para a comparação.

**Acentos e maiúsculas** são ignorados na busca pelo `normalizeText()` que já existe, com índice `pg_trgm`.
A consulta procura antes os nomes que começam pelo texto e só depois, se houver menos de 20, os que o têm no
meio, o que mantém a ordem e lê menos linhas. A busca exige ao menos 3 letras, por decisão do dono do projeto
em 22/12/2026, para responder rápido. Na base real, 13 textos de 3 letras levaram até 163 ms.

### 3. Regras de gravação em um só lugar

`src/server/collection` concentra as regras, e as rotas só validam e traduzem:

| Operação | Comportamento |
|---|---|
| Adicionar | Cria o item ou soma ao idêntico, em um único comando, seguro com dois acessos simultâneos |
| Editar | Altera qualquer atributo. Se ficar idêntico a outro, junta os dois: soma quantidades e alocações, e a tela avisa |
| Reduzir abaixo do alocado | Salva e devolve os decks afetados, para o aviso (CA-COL-01) |
| Chegar a zero | A tela pergunta se remove (P4); a API não aceita quantidade menor que 1 |
| Remover | Sempre pede confirmação. Com alocações, a API recusa a primeira tentativa e devolve os decks afetados; confirmada, remove o item e as alocações |
| Excluir um local | Pede confirmação; os itens passam a "Sem local" e se juntam aos idênticos |

Toda gravação roda em uma transação e uma por vez em cada conta, com uma trava na linha do usuário: duas abas não
disputam o mesmo item (ajuste feito na implementação). Toda consulta parte do usuário da sessão; o item de outra conta
responde como inexistente (404), sem revelar que existe.

### 4. Rotas

| Rota | Uso |
|---|---|
| `GET /api/cartas?nome=` | Até 20 cartas, por nome em inglês ou impresso, com o nome em inglês e em português (P12) e uma imagem |
| `GET /api/cartas/[oracleId]/impressoes` | Edições de uma carta, com idiomas e acabamentos |
| `GET /api/colecao` | Coleção inteira; é também o snapshot offline |
| `POST /api/colecao/itens` | Adicionar |
| `PATCH` e `DELETE /api/colecao/itens/[id]` | Editar e remover |
| `GET` e `POST /api/locais`, `PATCH` e `DELETE /api/locais/[id]` | Locais de guarda |

Zod valida as entradas, e os erros voltam como código, traduzido na tela. `withUser()` passa a repassar os
parâmetros da rota. **Alternativa:** *Server Actions* têm menos código nos formulários, mas o projeto já
padroniza autorização e erros nas rotas, e o scan precisará delas.

### 5. Telas

- **`/colecao`:** tabela no PC, lista compacta no celular e, nos dois, um botão para a grade de imagens
  (P3). A escolha fica guardada no aparelho.
- **Filtros:** nome, edição, acabamento, condição, idioma e local. **Ordem:** nome, edição, quantidade e
  data de inclusão. A ordem por nome usa o nome em inglês (decisão do dono do projeto em 22/12/2026), que também
  desempata as outras. Filtros e ordem ficam no endereço da página, para voltar ao mesmo ponto.
- **Tudo é filtrado no navegador,** sobre a coleção inteira. Com centenas de itens isso responde na hora
  e usa o mesmo código da consulta offline. Linhas fora da tela não são desenhadas, e as imagens só
  carregam ao aparecer.
- **Adicionar:** digitar o nome, escolher a edição e preencher quantidade, acabamento, condição, idioma e
  local. Só aparecem os acabamentos que a impressão tem. Depois de salvar, o formulário volta à busca com
  condição, idioma e local mantidos, para cadastrar várias em sequência. A busca fica sempre na tela, para trocar
  de carta a qualquer momento (decisão do dono do projeto em 22/12/2026, depois do teste das telas).
- **Detalhe:** imagem, atributos, edição, remoção e onde a carta está. Com alocação, os decks aparecem
  primeiro; sem ela, o local ou "Sem local" (CA-COL-02).
  O botão de fechar é um "×" pequeno, sempre visível no canto da janela, e a lista de trás não rola enquanto o
  detalhe está aberto. Tocar na foto a abre no maior tamanho que cabe na tela (decisões do dono do projeto em
  22/12/2026, depois do teste das telas).
- **Locais:** criar durante o cadastro, e renomear ou excluir em uma tela própria.

Na implementação, a tabela virou uma grade com papéis ARIA, porque `content-visibility` não vale em linhas
de `<table>`. O conteúdo do detalhe é separado da janela, para poder aparecer em outro lugar da página.

Na grade, o nome em inglês aparece abaixo de cada carta, com a quantidade (decisão do dono do projeto em
22/12/2026, depois do teste das telas).

"Agrupar edições" mostra cada carta uma vez, com o total de cópias (REQ-COL-15; decisão do dono do projeto em
22/12/2026). O grupo é o `oracleId`, montado no navegador depois dos filtros e da ordem, e reúne também cópias da
mesma edição que diferem em acabamento, condição, idioma ou local. A imagem e o nome são os do primeiro item na
ordem escolhida. Uma carta de um só item abre direto no detalhe. A escolha fica no aparelho, como lista e grade.

O detalhe traz o texto da carta em inglês, seja qual for o idioma da cópia, também sem internet (decisão do dono
do projeto em 22/12/2026). O texto vem de `faces`, que a base já guarda, e entra na cópia do aparelho, cujo formato
passa à versão 3. Os símbolos aparecem como o Scryfall os escreve, por exemplo `{T}`.

**Metas de desempenho** (REQ-NF-01 pede que nasçam aqui), com 642 itens no computador do dono do projeto:
a coleção responde em até 300 ms no servidor, a busca de cartas em até 200 ms, e filtrar em até 100 ms.
Medido na implementação, com 540 mil cartas sintéticas: montar a coleção de 642 itens levou 239 ms na primeira
leitura e até 56 ms nas seguintes.

### 6. Offline com dados reais

O snapshot traz nome impresso, edição, número, acabamento, condição, idioma, local, decks e as duas imagens
(versão 2) e o texto em inglês (versão 3, a atual). Cópias de versões anteriores são ignoradas até a próxima
sincronização. Depois de qualquer alteração, a tela avisa o `CollectionSync`, que atualiza a cópia; se uma sincronização estiver em curso,
ela é interrompida e outra roda em seguida, para a alteração não esperar centenas de imagens terminarem de
baixar. As imagens já guardadas são mantidas. A consulta sem internet também tem lista e grade, com a escolha feita na
coleção (decisão do dono do projeto em 22/12/2026, depois do teste das telas). Sem conexão, adicionar, editar e remover ficam desabilitados, com "requer conexão".

### 7. Testes

| Nível | Cobre |
|---|---|
| Unidade | Escolha da imagem, filtros, ordenação e leitura de uma linha do Scryfall |
| Integração | Soma e junção de itens, inclusive sem local e com acessos simultâneos; decks afetados; dados de outra conta; sincronização interrompida, repetida e sem rede |
| Ponta a ponta | Adicionar, editar, filtrar, alternar tabela e grade, remover e consultar sem internet |
| Manual | CA-PLA-01 no Android do dono do projeto |

CA-COL-01 e CA-COL-02 são comprovados com decks criados pelo teste, porque ainda não há tela de decks (P5).

O cliente do Prisma é gerado com `moduleFormat = "cjs"`: o Playwright carrega os testes como CommonJS e não
aceita o `import.meta` do formato padrão. O app não muda.

## O que muda nos outros artefatos

- **`proposal.md`:** entram a base de cartas (REQ-INF-05), a busca por nome para cadastrar e o modelo
  mínimo de decks.
- **Delta de `collection`:** passa a ter só o que muda. REQ-COL-01, 02, 04 e 06 ganham as decisões P2, P4,
  P6, P7 e P12. REQ-COL-09 (ver, filtrar e ordenar) e REQ-COL-10 (editar) são novos: HU-COL-02 e HU-COL-03
  estão no PDF, mas não tinham requisito. Do teste das telas vieram
  REQ-COL-14 (texto em inglês no detalhe), REQ-COL-15 (agrupar edições), a imagem ampliada em REQ-COL-07 e a
  foto nos resultados da busca em REQ-COL-01; 11 a 13 são da `collection-management-ui`. Os demais já
  estão na spec permanente, sem mudança.
- **`tasks.md`:** refeito após a aprovação, seguindo P9.
- **`decks-allocation`:** aproveita `Deck` e `Allocation`, e confere na tela os avisos que aqui só têm
  teste.
- **`import-manabox-csv`:** define a correspondência da escala de condição (P6) e do *etched* (P7).
- **`global-search`:** acrescenta cor e valor de mana à base criada aqui, que já guarda o custo em símbolos.

## Risks / Trade-offs

- **[A carga usa memória e processador do app]** → Roda em lotes, no máximo uma vez por semana. Se
  atrapalhar o uso, passa a um serviço separado.
- **[A primeira subida precisa de internet e de um ou mais minutos]** → O app abre normalmente e só o
  cadastro espera, com aviso.
- **[O modelo de decks nasce antes do design deles]** → Só os campos que as regras daqui usam. A
  `decks-allocation` pode alterá-lo por migration.
- **[375 cartas em português e 165 em inglês ficam sem imagem alguma]** → Aviso com nome e edição; a imagem
  aparece quando o Scryfall a publicar.
- **[A impressão de base pode mudar: o Scryfall troca o registro ou publica a versão em inglês depois]** →
  Ao adicionar ou editar uma carta, os itens da conta que ficaram no registro antigo passam para o atual e se
  juntam aos idênticos. Até lá, continuam aparecendo com os dados que tinham.
- **[Gravações da mesma conta esperam em fila, e cada uma ocupa uma conexão]** → Não pesa no uso normal. A
  importação deve gravar em lote, em uma só transação, e não carta por carta.
- **[As regras de uso do Scryfall não foram lidas]** → O site de documentação recusa leitura automática.
  Uma pessoa precisa conferi-las no navegador antes de publicar o app, sobretudo atribuição e uso de imagens.

## Migration Plan

Só cria tabelas; nenhum dado existente muda. A migration liga a extensão `pg_trgm`, disponível na imagem
do PostgreSQL já usada. Para reverter, volta-se o código; as tabelas novas podem ficar.

## Decisões do dono do projeto

### P1. Regras que dependem de decks

**Decisão em 22/12/2026: B.**

- A. Mover as três regras para a `decks-allocation`. Era a recomendação.
- **B. Criar decks mínimos aqui (escolhida).** As regras já ficam prontas nesta change.

### P2. Local de guarda

**Decisão em 22/12/2026: A.**

- **A. Lista de locais do usuário (escolhida).** Renomear atualiza todas as cartas do local.
- B. Texto livre com sugestões.

### P3. Aparência da coleção

**Decisão em 22/12/2026: C.**

- A. Tabela no PC e lista no celular.
- B. Grade de imagens.
- **C. As duas, com botão (escolhida).** Abre em tabela ou lista, por mostrar mais cartas.

### P4. Quantidade zero

**Decisão em 22/12/2026: A.**

- **A. Perguntar e remover (escolhida).**
- B. Manter na lista com zero.

### P5. Tamanho dos "decks mínimos"

Detalha P1. **Decisão em 22/12/2026: A.**

- **A. Modelo e regras, sem tela (escolhida).** Você só vê os avisos funcionando quando a
  `decks-allocation` trouxer as telas; até lá, quem os comprova são os testes.
- B. Também criar deck e alocar cartas pela tela. Permite testar já, mas exige o aviso de falta de cópias
  (REQ-DEC-04) e a lista de decks da carta (REQ-DEC-06), que são o centro da outra change.

### P6. Escala de condição

Nenhum documento definia as opções além de Near Mint. **Decisão em 22/12/2026: A.**

- **A. M, NM, SP, MP, HP e D (escolhida).** É a escala usual nas lojas brasileiras. A correspondência com
  a do Manabox é definida na `import-manabox-csv`, com o CSV real.
- B. A escala do Manabox. Importa sem conversão, mas é menos familiar para comparar com lojas daqui.

### P7. Acabamento "etched"

As specs só falavam em foil e não foil, mas 5.098 cartas têm a versão *etched*. **Decisão em 22/12/2026: A.**

- **A. Três opções: normal, foil e foil etched (escolhida).** São cópias físicas diferentes, com preços
  próprios.
- B. Tratar *etched* como foil. Mais simples, mas mistura as duas quando a impressão tem ambas.

### P8. Imagens do Moxfield

As specs citam o Moxfield como alternativa. **Decisão em 22/12/2026: A.**

- **A. Só Scryfall nesta change (escolhida).** Faltam imagens em poucas cartas, e não encontramos uma
  forma oficial de obtê-las no Moxfield.
- B. Investigar o Moxfield antes de começar.

### P9. Fatiamento em PRs

**Decisão em 22/12/2026:** cinco PRs em sequência, cada um deixando `main` funcionando:
(1) design e specs, (2) base de cartas, (3) itens, locais e regras no servidor, (4) telas,
(5) offline com dados reais e aceite no celular.

### P10. Dados para comparar cartas

O dono do projeto quer comparar cartas lado a lado para decidir qual entra no deck: duas no celular, mais no
PC, a partir da própria coleção ou, quando a busca global existir, de qualquer carta. Não há botão para
adicionar ao deck a partir da comparação neste momento. **Decisão em 22/12/2026: A.**

- **A. Guardar já os dados de jogo na base de cartas (escolhida).** A base nasce completa, e a comparação não
  depende de uma nova carga.
- B. Acrescentar os campos só na change da comparação. A base nasce menor, mas exige outra migration e uma
  nova carga.

### P11. Idiomas raros

83 edições só existem em idiomas fora da nossa lista, como o phyrexiano. **Decisão em 22/12/2026: aceitar.** O
cadastro aceita os idiomas da lista, mesmo que o Scryfall ainda não tenha a carta neles, e também qualquer outro
em que aquela impressão exista.

### P12. Idiomas no resultado da busca

**Decisão do dono do projeto em 22/12/2026, depois do teste das telas.** O resultado da busca mostra só os nomes em português e em
inglês. Quem digita o nome em outro idioma ainda encontra a carta, mas ela aparece só em inglês. Como o resultado
para em 20 cartas, as achadas pelo nome em português ou em inglês vêm primeiro.

Cada resultado mostra a foto da carta (decisão do dono do projeto em 22/12/2026, durante o aceite no celular). É a
da edição mais nova, no idioma do nome mostrado ou, sem ela, no outro. A tela usa o tamanho `small` do Scryfall,
para uma busca não baixar 20 imagens grandes.

Passar o mouse sobre a foto a amplia (decisão do dono do projeto em 22/12/2026), no tamanho `normal`, baixado só
nesse momento. A ampliação fica depois do nome, para não cobri-lo, sempre inteira na janela, e não recebe o mouse,
para não atrapalhar a passagem de um resultado a outro. No toque ela não existe: tocar no resultado escolhe a carta,
e a foto pode ser ampliada no detalhe do item, depois de adicionado.

O idioma da cópia não muda: uma carta em japonês continua podendo ser cadastrada e aparece na coleção com o nome
impresso nela (REQ-COL-07).
