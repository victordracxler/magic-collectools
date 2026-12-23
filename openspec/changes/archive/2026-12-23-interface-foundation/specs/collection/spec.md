# Delta: collection (change interface-foundation)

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
