# Design: deck-cards-outside-collection

> **Status: aprovado pelo dono do projeto em 25/12/2026,** com as escolhas P1 a P5 (ver
> [Decisões do dono do projeto](#decisões-do-dono-do-projeto)).

## Context

- Cada linha de `Allocation` aponta para um item da coleção. É dela que saem "Onde está", as cópias livres, o aviso de falta
  de cópias e o aviso ao reduzir ou remover um item.
- A comparação já busca em todas as cartas, com `searchCards()` e a troca entre "Minha coleção" e "Todas as cartas".
- As regras do formato usam os dados da impressão, não os do item, e servem para uma carta de fora sem mudança.

## Goals / Non-Goals

**Goals:** montar o deck inteiro sem cadastrar terrenos básicos; ver de relance o que falta ter.

**Non-Goals:** criar uma wishlist, sugerir compras ou mudar a coleção sem a pessoa pedir.

## Decisions

### 1. Uma tabela própria

`OutsideCard` guarda deck, impressão (`cardId`), parte, quantidade e comandante, com chave deck + impressão + parte e as
mesmas restrições de `Allocation`.

- Alternativa: deixar `Allocation.itemId` opcional. Descartada: o item faz parte da chave, e todas as somas da coleção
  teriam de aprender a ignorar essas linhas.
- O limite de dois comandantes passa a contar as duas tabelas.
- As rotas de uma carta do deck não mudam: o id é o do item ou, para uma carta de fora, o da impressão.

### 2. O app usa sozinho as cópias livres

Uma função única troca cartas de fora por alocações, no fim de três gravações: cadastrar, aumentar a quantidade de um item e
adicionar a um deck uma carta de fora.

- **Só usa cópias livres.** Assim, a troca nunca cria falta de cópias em outro deck.
- **Ordem, quando não há para todos:** o deck mais antigo primeiro; nele, comandante, principais e sideboard.
- **Várias edições na coleção, ao adicionar:** primeiro a mesma impressão, depois o item mais antigo.
- **Liberar uma cópia não troca nada.** Tirar uma carta de um deck não muda outro sem a pessoa pedir.
- A marca não é gravada: é uma carta de fora que não é terreno básico.

### 3. Aparência

"Fora da coleção" fica no mesmo lugar da marca de problema, abaixo dela, em cor neutra e com outro ícone. Na grade, o
contorno do bolso é tracejado, como em um bolso vazio; se houver problema no formato, vale o contorno de alerta.

### 4. Busca

A janela "Adicionar ao deck" ganha a escolha entre "Minha coleção", a inicial, e "Todas as cartas".

### 5. Adicionar também à coleção

Em "Todas as cartas", a janela mostra "Adicionar também à minha coleção", desligada. Ligada, tocar em uma carta abre os campos
do cadastro, os mesmos de "Adicionar carta", já com a edição mais nova e a quantidade escolhida para o deck.

- As duas gravações ficam em uma só transação de `writeCollection()`. A carta entra em `Allocation`, não em `OutsideCard`.
- Um item idêntico já na coleção soma as cópias, como no cadastro.
- A escolha vale enquanto a janela está aberta, para cadastrar várias em sequência.

## Decisões do dono do projeto

Todas em 25/12/2026.

### P1. Quais terrenos ficam sem a marca

- **A. Só os básicos (escolhida).** Um terreno raro que falta também é útil de ver.
- B. Todos os terrenos.

### P2. Qual edição entra no deck

- **A. O app escolhe a mais nova com imagem, em inglês (escolhida).** A recomendação era em português.
- B. A pessoa escolhe a edição a cada carta.

### P3. Quando a pessoa passa a ter a carta

- A. A carta do deck oferece "Usar a da coleção". Era a recomendação.
- **B. O app troca sozinho (escolhida).** A decisão 2 diz como.

### P4. Ao remover da coleção uma carta que está em um deck

- A. Ela sai do deck. Era a recomendação, por não mudar REQ-COL-05.
- **B. Ela continua no deck, como "Fora da coleção" (escolhida).**

### P5. O que perguntar ao adicionar também à coleção

- **A. Os campos do cadastro, já preenchidos (escolhida).** Em inglês, como na P2.
- B. Nada: um toque cadastra a edição mais nova, sem foil e NM.

## Risks / Trade-offs

- **A mesma carta pode estar no deck duas vezes,** uma da coleção e outra de fora, quando faltam cópias. As regras somam as duas pelo
  `oracleId`, e a lista mostra duas linhas.
- **A troca muda a edição mostrada no deck,** que passa a ser a da cópia da pessoa.
- **O detalhe da carta na coleção não mostra decks que usam a de fora,** porque ela diz onde estão as cópias da pessoa. A
  comparação os mostra, porque REQ-CMP-03 pede os decks em que a carta está.
