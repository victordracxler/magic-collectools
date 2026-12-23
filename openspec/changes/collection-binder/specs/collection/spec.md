# Delta: collection (change collection-binder)

## ADDED Requirements

### Requirement: Consultar uma carta ao lado da coleção em telas largas [MVP]

Em telas a partir de 1.200 px de largura, o sistema SHALL manter a lista ou a grade da coleção visível e
apresentar o detalhe do item selecionado em um painel ao lado, sem substituir a coleção. WHEN o usuário
seleciona uma carta agrupada com mais de um item, THEN o painel mostra os itens dela, e ele pode abrir
cada um (REQ-COL-15). WHEN ele escolhe outra carta com uma edição não salva, THEN o sistema pergunta antes
de descartar o que mudou.

- **ID:** REQ-COL-11
- **Rastreabilidade:** HU-COL-02 · HU-COL-03 · decisão do dono do projeto em 22/12/2026

#### Scenario: Consultar carta sem sair da coleção

- **Dado** um usuário vendo a coleção em uma tela de 1.440 px
- **Quando** ele seleciona um item da lista ou da grade
- **Então** o detalhe do item aparece ao lado e a coleção permanece visível

#### Scenario: Consultar uma carta agrupada ao lado

- **Dada** a coleção agrupada, com uma carta em duas edições
- **Quando** o usuário a seleciona e escolhe uma das edições no painel
- **Então** vê o detalhe daquele item ao lado e pode voltar às edições da carta

#### Scenario: Escolher outra carta durante uma edição

- **Dado** um usuário que mudou a quantidade no painel e ainda não salvou
- **Quando** ele escolhe outra carta da coleção
- **Então** o sistema pergunta antes de descartar, e desistir mantém a edição como estava

### Requirement: Painel rápido e detalhe completo em telas estreitas [MVP]

Em telas com menos de 1.200 px de largura, como as de celular, o sistema SHALL abrir um painel rápido ao
tocar em uma carta e oferecer a ação “Ver carta” para mostrar seu detalhe completo, com a imagem oficial em
destaque e os atributos da cópia. WHEN a carta agrupada tem mais de um item, THEN o painel rápido lista os
itens dela, e tocar em um abre direto o detalhe completo dele. O painel e o detalhe funcionam também sem internet, só para leitura.

- **ID:** REQ-COL-12
- **Rastreabilidade:** HU-COL-01..04 · RN-COL-01 · RN-COL-06 · RN-COL-07 · CA-COL-02 · decisão do dono do projeto em 22/12/2026

#### Scenario: Abrir o detalhe completo pelo painel rápido

- **Dado** um usuário com o painel rápido de uma carta aberto no celular
- **Quando** ele escolhe “Ver carta”
- **Então** vê a imagem oficial em destaque e os dados da cópia, incluindo edição, acabamento, condição, idioma, quantidade e local de guarda

#### Scenario: Tocar em uma carta agrupada

- **Dada** a coleção agrupada no celular, com uma carta em duas edições
- **Quando** o usuário toca na carta e depois em uma das edições
- **Então** vê o detalhe completo daquele item, sem passar por outro painel

#### Scenario: Consultar sem internet

- **Dado** o aparelho sem internet, com a coleção guardada nele
- **Quando** o usuário toca em uma carta e escolhe “Ver carta”
- **Então** vê os mesmos dados e a imagem guardada, sem ações que gravem

#### Scenario: Preço disponível no detalhe completo

- **Dado** uma carta com preço disponível pela capacidade de preços
- **Quando** o usuário abre seu detalhe completo
- **Então** vê o preço acompanhado da fonte e da data, conforme REQ-PRE-09

#### Scenario: Imagem localizada indisponível

- **Dado** uma cópia cujo idioma não tem imagem própria
- **Quando** o usuário abre seu detalhe completo
- **Então** vê a imagem oficial em inglês da mesma impressão, conforme REQ-COL-07

### Requirement: Locais de guarda como abas [MVP]

O sistema SHALL mostrar, sobre a coleção, uma aba para cada local de guarda que tem cartas, além de
"Tudo" e "Sem local", na lista e na grade, também sem internet. WHEN o usuário escolhe uma aba, THEN vê apenas os
itens guardados ali, com os outros filtros mantidos. WHEN o local
escolhido fica sem cartas, THEN a aba dele continua à mostra até o usuário escolher outra. WHEN há mais locais do que cabem na tela, THEN todas
as abas continuam alcançáveis, e "Tudo" fica sempre visível. WHEN o usuário abre o detalhe de um item,
THEN vê a aba do local dele, que leva aos itens guardados no mesmo lugar.

- **ID:** REQ-COL-16
- **Rastreabilidade:** HU-COL-02 · RN-COL-06 · decisão do dono do projeto em 22/12/2026 (direção visual)

#### Scenario: Ver só as cartas de uma caixa

- **Dada** uma coleção com cartas em duas caixas e um filtro por português
- **Quando** o usuário escolhe a aba de uma das caixas
- **Então** vê apenas as cartas em português guardadas nela

#### Scenario: Local sem cartas

- **Dado** um usuário que criou uma caixa e ainda não guardou nada nela
- **Quando** ele abre a coleção, com ou sem internet
- **Então** não vê aba para essa caixa

#### Scenario: Última carta sai do local escolhido

- **Dado** um usuário na aba de uma caixa com uma só carta
- **Quando** ele muda essa carta de local
- **Então** continua na aba da caixa, agora vazia

#### Scenario: Muitos locais

- **Dado** um usuário com mais locais do que cabem na largura da tela
- **Quando** ele procura o último local
- **Então** chega à aba dele sem que a página role para o lado, com "Tudo" ainda visível

#### Scenario: Carta alocada a um deck

- **Dado** um item guardado na "Caixa azul" e alocado a um deck
- **Quando** o usuário abre seu detalhe
- **Então** a aba mostra "Caixa azul", e o deck continua como local prioritário em "Onde está", conforme REQ-COL-06
