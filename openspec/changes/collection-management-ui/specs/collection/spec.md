# Delta: collection (change collection-management-ui)

## MODIFIED Requirements

### Requirement: Ver, filtrar e ordenar a coleção [MVP]

O sistema SHALL exibir a coleção em tabela ou lista e em grade de imagens, com um botão para
alternar, no PC e no celular. WHEN o usuário ainda não escolheu uma visão no aparelho, THEN a
coleção abre em grade. WHEN ele filtra por nome, edição, acabamento, condição,
idioma ou local, THEN vê apenas os itens que atendem a todos os filtros. WHEN escolhe uma ordem,
THEN os itens seguem nome, edição, quantidade ou data de inclusão. A ordem por nome SHALL usar o nome em
inglês, seja qual for o idioma da cópia, e é a ordem inicial, também sem internet. Na grade, o nome em inglês SHALL
aparecer abaixo de cada carta. WHEN a coleção é consultada sem internet, THEN lista e grade continuam
disponíveis, na visão escolhida por último.

- **ID:** REQ-COL-09
- **Rastreabilidade:** HU-COL-02 · decisão do dono do projeto em 22/12/2026 (visão inicial)

#### Scenario: Filtros combinados na coleção

- **Dada** uma coleção com cartas em vários locais e idiomas
- **Quando** o usuário filtra por um local e por português
- **Então** vê apenas as cartas em português guardadas nesse local

#### Scenario: Ordem pelo nome em inglês

- **Dadas** as cópias em português "Anel Solar" (Sol Ring) e "Raio" (Lightning Bolt)
- **Quando** o usuário ordena a coleção por nome
- **Então** "Raio" vem antes de "Anel Solar"

#### Scenario: Primeira visão da coleção

- **Dado** um usuário que nunca escolheu entre lista e grade no aparelho
- **Quando** ele abre a coleção, no PC ou no celular
- **Então** vê as cartas em grade

#### Scenario: Escolha guardada no aparelho

- **Dado** um usuário que escolheu a lista
- **Quando** ele volta à coleção no mesmo aparelho
- **Então** vê a lista

#### Scenario: Alternar entre tabela e grade

- **Dada** a coleção em tabela, com um filtro aplicado
- **Quando** o usuário escolhe a grade
- **Então** vê as imagens dos mesmos itens, com o nome em inglês abaixo de cada uma e o filtro mantido

#### Scenario: Grade sem internet

- **Dado** um usuário que deixou a coleção em grade
- **Quando** ele abre o app sem internet
- **Então** vê a coleção em grade, com as imagens guardadas no aparelho

## ADDED Requirements

### Requirement: Selecionar uma carta e consultar seu detalhe no PC [MVP]

No PC, o sistema SHALL manter a lista ou galeria da coleção visível e apresentar o detalhe do item selecionado em um painel ao lado, sem substituir a coleção. WHEN o usuário
seleciona uma carta agrupada com mais de um item, THEN o painel mostra os itens dela, e ele pode abrir
cada um (REQ-COL-15).

- **ID:** REQ-COL-11
- **Rastreabilidade:** HU-COL-02 · HU-COL-03 · decisão do dono do projeto em 22/12/2026

#### Scenario: Consultar carta sem sair da coleção no PC

- **Dado** um usuário vendo a coleção no PC
- **Quando** ele seleciona um item da lista ou galeria
- **Então** o detalhe do item aparece ao lado e a coleção permanece visível

#### Scenario: Consultar uma carta agrupada no PC

- **Dada** a coleção agrupada, com uma carta em duas edições
- **Quando** o usuário a seleciona e escolhe uma das edições no painel
- **Então** vê o detalhe daquele item ao lado e pode voltar às edições da carta

### Requirement: Abrir o detalhe completo da carta no celular [MVP]

No celular, o sistema SHALL abrir um painel rápido ao tocar em uma carta e oferecer a ação “Ver carta” para mostrar seu detalhe completo, com a imagem oficial em destaque e os atributos da cópia.

- **ID:** REQ-COL-12
- **Rastreabilidade:** HU-COL-01..04 · RN-COL-01 · RN-COL-06 · RN-COL-07 · CA-COL-02 · decisão do dono do projeto em 22/12/2026

#### Scenario: Abrir o detalhe completo pelo painel rápido

- **Dado** um usuário com o painel rápido de uma carta aberto no celular
- **Quando** ele escolhe “Ver carta”
- **Então** vê a imagem oficial em destaque e os dados da cópia, incluindo edição, acabamento, condição, idioma, quantidade e local de guarda

#### Scenario: Preço disponível no detalhe completo

- **Dado** uma carta com preço disponível pela capacidade de preços
- **Quando** o usuário abre seu detalhe completo
- **Então** vê o preço acompanhado da fonte e da data, conforme REQ-PRE-09

#### Scenario: Imagem localizada indisponível

- **Dado** uma cópia cujo idioma não tem imagem própria
- **Quando** o usuário abre seu detalhe completo
- **Então** vê a imagem oficial em inglês da mesma impressão, conforme REQ-COL-07

### Requirement: Locais de guarda como abas [MVP]

O sistema SHALL mostrar, sobre a coleção, uma aba para cada local de guarda do usuário, além de "Tudo" e
"Sem local", na lista e na grade, também sem internet. WHEN o usuário escolhe uma aba, THEN vê apenas os
itens guardados ali, com os outros filtros mantidos. WHEN há mais locais do que cabem na tela, THEN todas
as abas continuam alcançáveis, e "Tudo" fica sempre visível. WHEN o usuário abre o detalhe de um item,
THEN vê a aba do local dele, que leva aos itens guardados no mesmo lugar.

- **ID:** REQ-COL-16
- **Rastreabilidade:** HU-COL-02 · RN-COL-06 · decisão do dono do projeto em 22/12/2026 (direção visual)

#### Scenario: Ver só as cartas de uma caixa

- **Dada** uma coleção com cartas em duas caixas e um filtro por português
- **Quando** o usuário escolhe a aba de uma das caixas
- **Então** vê apenas as cartas em português guardadas nela

#### Scenario: Muitos locais

- **Dado** um usuário com mais locais do que cabem na largura da tela
- **Quando** ele procura o último local
- **Então** chega à aba dele sem que a página role para o lado, com "Tudo" ainda visível

#### Scenario: Carta alocada a um deck

- **Dado** um item guardado na "Caixa azul" e alocado a um deck
- **Quando** o usuário abre seu detalhe
- **Então** a aba mostra "Caixa azul", e o deck continua como local prioritário em "Onde está", conforme REQ-COL-06

### Requirement: Alterar em lote somente o local de guarda [MVP]

O sistema SHALL permitir selecionar vários itens da coleção e mudar o local de guarda de todos para uma mesma caixa ou pasta, ou deixá-los sem local. A edição em lote SHALL se limitar ao local: não oferece mudar quantidade, acabamento, condição ou idioma, nem remover itens. WHEN a mudança deixa itens idênticos, THEN eles se tornam um só, com quantidades e alocações somadas, e o usuário é avisado (REQ-COL-10); nenhuma cópia se perde. WHEN algum item ou o local de destino não puder ser usado, THEN nenhum item do lote muda. WHEN o usuário seleciona uma carta agrupada, THEN entram no
lote todos os itens dela que atendem aos filtros. Este comportamento acrescenta edição em lote ao escopo existente de coleção.

- **ID:** REQ-COL-13
- **Rastreabilidade:** RN-COL-02 · RN-COL-06 · decisão do dono do projeto em 22/12/2026 (acréscimo ao escopo)

#### Scenario: Mover itens selecionados para outra pasta

- **Dado** um usuário que selecionou vários itens da coleção
- **Quando** escolhe uma caixa ou pasta de destino e confirma
- **Então** todos os itens selecionados passam a usar esse local e os demais atributos permanecem iguais

#### Scenario: Deixar itens selecionados sem local

- **Dado** um usuário que selecionou vários itens guardados em caixas ou pastas
- **Quando** escolhe "Sem local" e confirma
- **Então** os itens continuam na coleção, sem local de guarda

#### Scenario: Itens que ficam idênticos ao mudar de local

- **Dados** três itens iguais em tudo, menos no local, com 1, 2 e 3 cópias
- **Quando** o usuário move os três para o mesmo local
- **Então** resta um item com 6 cópias e as alocações somadas, e o sistema avisa que os itens foram juntados

#### Scenario: Selecionar uma carta agrupada

- **Dada** a coleção agrupada e filtrada por português, com uma carta em duas edições em português e uma em inglês
- **Quando** o usuário seleciona essa carta e muda o local
- **Então** só os dois itens em português mudam de local, e a tela informa antes que são dois itens

#### Scenario: Edição em lote sem internet

- **Dado** o aparelho sem internet
- **Quando** o usuário tenta mudar o local de vários itens
- **Então** a ação está indisponível ou sinalizada como "requer conexão", conforme REQ-PLA-04

#### Scenario: Deck continua prioritário como local exibido

- **Dado** um item selecionado que está alocado a um deck
- **Quando** o usuário altera seu local de guarda em lote
- **Então** o detalhe continua exibindo o deck como local prioritário, conforme REQ-COL-06
