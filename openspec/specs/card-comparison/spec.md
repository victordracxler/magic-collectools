# Spec: card-comparison — Comparação de cartas lado a lado

## Purpose

Definir a comparação de cartas lado a lado, usada para decidir qual carta entra em um deck. É uma
tela de consulta: não altera a coleção nem os decks. Fonte: decisão do dono do projeto em 22/12/2026,
fora do PDF.

## Requirements

### Requirement: Ver cartas lado a lado [MVP]

O sistema SHALL mostrar as cartas escolhidas lado a lado, com as mesmas informações alinhadas entre
elas. WHEN a tela é a de um celular, THEN duas cartas ficam visíveis ao mesmo tempo. WHEN a tela é a
de um PC, THEN até quatro cartas ficam visíveis ao mesmo tempo.

- **ID:** REQ-CMP-01
- **Rastreabilidade:** decisão do dono do projeto em 22/12/2026

#### Scenario: Duas cartas no celular

- **Dada** uma comparação com duas cartas
- **Quando** o usuário a abre no celular
- **Então** vê as duas ao mesmo tempo, com custo ao lado de custo e texto ao lado de texto

#### Scenario: Quatro cartas no PC

- **Dada** uma comparação com quatro cartas
- **Quando** o usuário a abre no PC
- **Então** vê as quatro ao mesmo tempo, sem rolar para o lado

### Requirement: Montar a comparação com cartas da coleção [MVP]

O sistema SHALL permitir adicionar à comparação cartas da coleção do usuário, a partir da própria
comparação ou do detalhe da carta, e retirar cartas dela. WHEN a carta já está na comparação, THEN
ela não é repetida. WHEN a página é recarregada, THEN a comparação continua com as mesmas cartas.

- **ID:** REQ-CMP-02
- **Rastreabilidade:** decisão do dono do projeto em 22/12/2026

#### Scenario: Começar pelo detalhe da carta

- **Dado** o detalhe de uma carta da coleção
- **Quando** o usuário escolhe comparar e adiciona outra carta da coleção
- **Então** vê as duas lado a lado

#### Scenario: Trocar uma candidata

- **Dada** uma comparação completa
- **Quando** o usuário retira uma carta e adiciona outra
- **Então** as demais continuam na comparação

### Requirement: Informações para decidir [MVP]

O sistema SHALL mostrar de cada carta a imagem oficial e, escritos na tela, nome, custo de mana, tipo,
texto de regras e os atributos que ela tiver (poder e resistência, lealdade ou defesa). SHALL mostrar
também quantas cópias o usuário tem, somando todas as edições, e em quais decks a carta está. WHEN a
carta tem mais de uma face, THEN as informações de todas as faces aparecem.

- **ID:** REQ-CMP-03
- **Rastreabilidade:** decisão do dono do projeto em 22/12/2026

#### Scenario: Cópias somadas entre edições

- **Dada** uma carta que o usuário tem em duas edições, com 1 e 2 cópias
- **Quando** ela aparece na comparação
- **Então** a tela informa 3 cópias

#### Scenario: Carta de duas faces

- **Dada** uma carta de duas faces na comparação
- **Quando** o usuário a consulta
- **Então** lê custo e texto das duas faces e pode ver a imagem do verso

### Requirement: Textos em português, com o inglês disponível [MVP]

O sistema SHALL mostrar nome e texto das cartas em português. WHEN não houver texto em português,
THEN mostra o inglês e informa isso naquela carta. WHEN o usuário escolhe ver em inglês, THEN todas as
cartas da comparação passam ao texto oficial em inglês.

- **ID:** REQ-CMP-04
- **Rastreabilidade:** decisão do dono do projeto em 22/12/2026

#### Scenario: Carta sem texto em português

- **Dada** uma comparação em que só uma das cartas não tem texto em português
- **Quando** o usuário a abre
- **Então** essa carta aparece em inglês, com um aviso, e as outras, em português

#### Scenario: Ver tudo em inglês

- **Dada** uma comparação em português
- **Quando** o usuário escolhe ver em inglês
- **Então** todas as cartas mostram o texto oficial em inglês

### Requirement: Comparar não altera nada [MVP]

O sistema SHALL NOT alterar a coleção nem os decks a partir da comparação, que não oferece ação de
adicionar a um deck. SHALL mostrar cópias e decks apenas do próprio usuário.

- **ID:** REQ-CMP-05
- **Rastreabilidade:** decisão do dono do projeto em 22/12/2026 · REQ-NF-05

#### Scenario: Link aberto por outra conta

- **Dado** o endereço de uma comparação montada por um usuário
- **Quando** outro usuário o abre em sua conta
- **Então** vê as mesmas cartas, com as cópias e os decks dele próprio, e nada do primeiro

### Requirement: Comparar qualquer carta existente [MVP]

O sistema SHALL permitir escolher, ao adicionar uma carta à comparação, entre "Minha coleção" e
"Todas as cartas". WHEN a origem é "Minha coleção", THEN a busca traz só cartas que o usuário tem.
WHEN a origem é "Todas as cartas", THEN a busca traz qualquer carta existente, pelas regras da busca global
(REQ-BUS-01). Nas duas origens, SHALL oferecer os filtros da busca global (REQ-BUS-02).

- **ID:** REQ-CMP-06
- **Rastreabilidade:** decisões do dono do projeto em 22/12/2026 e 25/12/2026 · REQ-BUS-01 · REQ-BUS-02

#### Scenario: Comparar com uma carta que não possui

- **Dada** uma comparação com uma carta da coleção
- **Quando** o usuário escolhe buscar em todas as cartas e adiciona uma que não possui
- **Então** vê as duas lado a lado, com zero cópias na segunda

#### Scenario: Só as cartas da coleção

- **Dada** uma carta que o usuário não possui
- **Quando** ele a busca com a origem "Minha coleção"
- **Então** ela não aparece nos resultados

#### Scenario: Filtrar as candidatas

- **Dada** uma comparação com uma criatura da coleção
- **Quando** o usuário busca em todas as cartas, filtrando por criatura, e adiciona uma que não possui
- **Então** vê as duas lado a lado
