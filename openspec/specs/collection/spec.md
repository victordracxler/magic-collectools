# Spec: collection — Coleção

## Purpose

Definir o registro, a listagem, a edição e a remoção dos itens da coleção, com todos os
atributos de cada cópia e o local de guarda. A coleção é privada por padrão. Não existe
campo de preço pago em nenhum lugar do sistema. Fonte: PDF cap. 5 (HU-COL-01..04,
RN-COL-01..08, CA-COL-01..03).

## Requirements

### Requirement: Registrar carta com todos os atributos [MVP]

O sistema SHALL permitir adicionar uma carta informando quantidade, edição,
acabamento, condição, idioma e onde ela está guardada. WHEN o usuário adiciona a carta, THEN o
item registra: carta (impressão), quantidade, acabamento (normal, foil ou foil etched), condição,
idioma e local de guarda. O cadastro pelo nome parte da busca (REQ-BUS-03). WHEN o usuário busca a
carta pelo nome, THEN o resultado mostra o nome só em português e em inglês; se o nome digitado for de outro idioma, a carta aparece só em inglês. Cada
resultado SHALL mostrar a imagem oficial da carta, quando houver. WHEN o usuário passa o mouse sobre a
imagem de um resultado, THEN ela aparece ampliada ao lado, até o mouse sair.

- **ID:** REQ-COL-01
- **Rastreabilidade:** HU-COL-01 · RN-COL-01 · decisão do dono do projeto em 26/12/2026

#### Scenario: Adicionar carta completa

- **Dado** um usuário que escolheu uma carta na busca
- **Quando** ele informa quantidade, edição, acabamento, condição, idioma e local de guarda
- **Então** o item é criado com todos esses atributos registrados

#### Scenario: Busca por nome em outro idioma

- **Dada** uma carta que existe em inglês, português e espanhol
- **Quando** o usuário digita o nome em espanhol na busca
- **Então** a carta aparece no resultado só com o nome em inglês

#### Scenario: Foto da carta no resultado da busca

- **Dadas** uma carta com imagem oficial e outra sem nenhuma imagem
- **Quando** o usuário busca cada uma pelo nome
- **Então** a primeira aparece com a foto, e a segunda continua no resultado, só com o nome

#### Scenario: Ampliar a foto com o mouse

- **Dado** um resultado da busca com foto
- **Quando** o usuário passa o mouse sobre a foto
- **Então** vê a carta ampliada ao lado, sem cobrir o nome dela, e a ampliação some quando o mouse sai

### Requirement: Condição padrão Near Mint; itens distintos por atributo [MVP]

O sistema SHALL usar Near Mint como condição padrão ao adicionar um item e oferecer as
condições M, NM, SP, MP, HP e D. O acabamento SHALL se limitar aos que a impressão tem. WHEN a mesma impressão diferir em acabamento, condição, idioma ou local
de guarda, THEN ela existe em itens distintos; WHEN os itens forem idênticos em todos os
atributos, THEN suas quantidades são somadas.

- **ID:** REQ-COL-02
- **Rastreabilidade:** RN-COL-02

#### Scenario: Mesma impressão, atributos diferentes

- **Dado** uma impressão já registrada como não-foil
- **Quando** o usuário adiciona a mesma impressão como foil
- **Então** um item distinto é criado, sem somar quantidades

#### Scenario: Item idêntico soma quantidades

- **Dado** um item com 2 cópias
- **Quando** o usuário adiciona 1 cópia idêntica em todos os atributos
- **Então** o mesmo item passa a ter 3 cópias

### Requirement: Preço pago não é guardado [MVP]

O sistema SHALL NOT ter campo de preço de compra em nenhum item, tela,
importação ou exportação. WHEN qualquer tela, relatório ou exportação da coleção é gerada,
THEN nenhum campo ou valor de preço pago aparece. Só existem preços atuais (ver spec
`pricing`).

- **ID:** REQ-COL-03
- **Rastreabilidade:** RN-COL-03 · CA-COL-03

#### Scenario: Nenhum preço pago em lugar nenhum

- **Dado** a coleção com itens registrados
- **Quando** o usuário abre qualquer tela, relatório ou exportação
- **Então** nenhum campo ou valor de preço pago aparece

### Requirement: Quantidade nunca negativa; redução abaixo do alocado avisa sem bloquear [MVP]

O sistema SHALL manter a quantidade de um item sempre maior ou igual a zero.
WHEN o usuário reduz a quantidade para abaixo do total já alocado a decks, THEN o sistema
avisa informando quais decks serão afetados, mas salva a alteração mesmo assim. WHEN a
quantidade chegaria a zero, THEN o sistema pergunta se o usuário quer remover o item; sem a
confirmação, a quantidade não muda.

- **ID:** REQ-COL-04
- **Rastreabilidade:** RN-COL-04 · CA-COL-01

#### Scenario: Reduzir quantidade abaixo do alocado

- **Dado** um item com quantidade 3 e 2 cópias alocadas a um deck
- **Quando** o usuário reduz a quantidade para 1
- **Então** o sistema avisa quais decks ficam com alocação acima do possuído e, mesmo assim, salva a alteração

#### Scenario: Quantidade chega a zero

- **Dado** um item com 1 cópia
- **Quando** o usuário reduz a quantidade em 1
- **Então** o sistema pergunta se deve remover o item e só o remove com a confirmação

### Requirement: Remover item com alocações exige confirmação e remove as alocações [MVP]

O sistema SHALL exigir confirmação para remover um item que tenha alocações, dizendo em quais decks ele está. WHEN a remoção
é confirmada, THEN as alocações são removidas com o item, e a carta continua em cada deck como carta de fora da coleção
(REQ-DEC-16), com a mesma quantidade, na mesma parte e, se for o caso, como comandante.

- **ID:** REQ-COL-05
- **Rastreabilidade:** RN-COL-05 · decisão do dono do projeto em 25/12/2026

#### Scenario: Remover item alocado

- **Dado** um item alocado a um deck
- **Quando** o usuário confirma a remoção do item
- **Então** o item sai da coleção, e a carta continua no deck, com "Fora da coleção"

### Requirement: Local de guarda do usuário; deck tem prioridade de exibição [MVP]

O sistema SHALL registrar o local de guarda a partir de uma lista de locais do próprio
usuário (ex.: pasta, caixa), que ele pode criar, renomear e excluir; um item pode ficar sem
local. WHEN um local é renomeado, THEN todos os seus itens mostram o novo nome. WHEN um local é
excluído, THEN seus itens continuam na coleção, sem local. WHEN a cópia está alocada a um deck,
THEN o deck é o local exibido com prioridade no detalhe da carta.

- **ID:** REQ-COL-06
- **Rastreabilidade:** HU-COL-04 · RN-COL-06 · CA-COL-02

#### Scenario: Carta alocada mostra o deck como local

- **Dada** uma carta alocada ao deck "World Shaper"
- **Quando** o usuário abre seu detalhe
- **Então** vê o nome desse deck como seu local

#### Scenario: Carta sem alocação mostra pasta/caixa

- **Dada** a mesma carta sem alocação
- **Quando** o usuário abre seu detalhe
- **Então** vê a pasta/caixa registrada

#### Scenario: Excluir local preserva as cartas

- **Dado** um local com itens
- **Quando** o usuário confirma a exclusão do local
- **Então** os itens continuam na coleção, sem local

### Requirement: Imagem oficial em alta qualidade, com fallback de idioma [MVP]

O sistema SHALL exibir toda carta com a imagem oficial em alta qualidade obtida
de fonte externa (Scryfall, ou Moxfield como alternativa), referenciada pelo `scryfall_id`.
WHEN não houver imagem no idioma da cópia, THEN exibe-se a imagem em inglês da mesma
impressão, mantendo o nome e os dados no idioma registrado. WHEN o usuário toca na imagem no
detalhe da carta, THEN ela abre em tamanho maior, também sem internet.

- **ID:** REQ-COL-07
- **Rastreabilidade:** RN-COL-07

#### Scenario: Imagem em português indisponível

- **Dada** uma cópia em português sem imagem nesse idioma
- **Quando** o usuário abre o detalhe da carta
- **Então** vê a imagem em inglês da mesma impressão, com nome e dados em português

#### Scenario: Ampliar a imagem

- **Dado** o detalhe de uma carta com imagem
- **Quando** o usuário toca na imagem
- **Então** vê a face que estava à mostra em tamanho maior e, ao fechá-la, volta ao detalhe

### Requirement: Coleção privada por padrão [MVP]

O sistema SHALL manter a coleção privada por padrão. WHEN outro usuário tenta
vê-la sem amizade aceita e liberação explícita, THEN ele não vê nada (ver spec
`friends-privacy`).

- **ID:** REQ-COL-08
- **Rastreabilidade:** HU-COL-02 · RN-COL-08

#### Scenario: Coleção não liberada

- **Dada** uma coleção sem liberação explícita
- **Quando** outro usuário tenta acessá-la
- **Então** ele não vê nenhuma carta da coleção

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

### Requirement: Editar qualquer atributo de um item [MVP]

O sistema SHALL permitir editar qualquer atributo de um item da coleção. WHEN a edição deixa o
item idêntico a outro, THEN os dois se tornam um só, com quantidades e alocações somadas, e o
usuário é avisado.

- **ID:** REQ-COL-10
- **Rastreabilidade:** HU-COL-03 · RN-COL-02

#### Scenario: Edição que iguala dois itens

- **Dados** dois itens da mesma impressão que só diferem na condição, com 2 e 1 cópias
- **Quando** o usuário muda a condição do segundo para a do primeiro
- **Então** resta um item com 3 cópias, e o sistema avisa que os itens foram juntados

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

### Requirement: Detalhe completo ao tocar em uma carta em telas estreitas [MVP]

Em telas com menos de 1.200 px de largura, como as de celular, o sistema SHALL abrir direto o detalhe
completo ao tocar em uma carta, com a imagem oficial em destaque e os atributos da cópia. WHEN a carta
agrupada tem mais de um item, THEN um painel lista os itens dela, e tocar em um abre o detalhe completo
dele. O painel e o detalhe funcionam também sem internet, só para leitura.

- **ID:** REQ-COL-12
- **Rastreabilidade:** HU-COL-01..04 · RN-COL-01 · RN-COL-06 · RN-COL-07 · CA-COL-02 · decisão do dono do projeto em 22/12/2026, alterada por ele em 23/12/2026

#### Scenario: Abrir o detalhe completo com um toque

- **Dado** um usuário vendo a coleção no celular
- **Quando** ele toca em uma carta
- **Então** vê a imagem oficial em destaque e os dados da cópia, incluindo edição, acabamento, condição, idioma, quantidade e local de guarda

#### Scenario: Tocar em uma carta agrupada

- **Dada** a coleção agrupada no celular, com uma carta em duas edições
- **Quando** o usuário toca na carta e depois em uma das edições
- **Então** vê o detalhe completo daquele item

#### Scenario: Consultar sem internet

- **Dado** o aparelho sem internet, com a coleção guardada nele
- **Quando** o usuário toca em uma carta
- **Então** vê os mesmos dados e a imagem guardada, sem ações que gravem

#### Scenario: Preço disponível no detalhe completo

- **Dado** uma carta com preço disponível pela capacidade de preços
- **Quando** o usuário abre seu detalhe completo
- **Então** vê o preço acompanhado da fonte e da data, conforme REQ-PRE-09

#### Scenario: Imagem localizada indisponível

- **Dado** uma cópia cujo idioma não tem imagem própria
- **Quando** o usuário abre seu detalhe completo
- **Então** vê a imagem oficial em inglês da mesma impressão, conforme REQ-COL-07

### Requirement: Texto da carta em inglês no detalhe [MVP]

O sistema SHALL mostrar, no detalhe da carta, o texto dela em inglês, seja qual for o idioma da cópia,
também sem internet. WHEN a carta tem mais de uma face, THEN o texto de cada face aparece com o nome
dela. WHEN a carta não tem texto, THEN essa parte não aparece.

- **ID:** REQ-COL-14
- **Rastreabilidade:** HU-COL-02

#### Scenario: Cópia em português com texto em inglês

- **Dada** uma cópia em português na coleção
- **Quando** o usuário abre seu detalhe
- **Então** vê o nome impresso em português e o texto da carta em inglês

#### Scenario: Carta de duas faces

- **Dada** uma carta de duas faces na coleção
- **Quando** o usuário abre seu detalhe
- **Então** vê o texto em inglês de cada face, com o nome dela

### Requirement: Agrupar edições da mesma carta [MVP]

O sistema SHALL oferecer uma opção para agrupar a coleção por carta, na lista e na grade, também sem
internet. WHILE a opção está ligada, cada carta SHALL aparecer uma vez, com o total de cópias e o número
de edições entre os itens que atendem aos filtros. WHEN o usuário abre uma carta com mais de um item,
THEN vê os itens dela e pode abrir cada um. WHEN ordena por quantidade, THEN vale o total da carta. A
escolha SHALL ficar guardada no aparelho.

- **ID:** REQ-COL-15
- **Rastreabilidade:** HU-COL-02

#### Scenario: Duas edições da mesma carta

- **Dadas** 4 cópias de "Lightning Bolt" em uma edição e 2 em outra
- **Quando** o usuário liga o agrupamento
- **Então** vê a carta uma vez, com 2 edições e 6 cópias

#### Scenario: Abrir uma carta agrupada

- **Dada** uma carta agrupada com duas edições
- **Quando** o usuário a abre e escolhe uma das edições
- **Então** vê o detalhe daquele item e, ao fechá-lo, volta às edições da carta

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
