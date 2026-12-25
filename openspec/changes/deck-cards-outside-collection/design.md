# Design: deck-cards-outside-collection

> **Status: aguardando a aprovação do dono do projeto.** Faltam as escolhas P1 a P5. Nenhum código antes disso.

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

`DeckCard` guarda deck, impressão (`cardId`), parte, quantidade e comandante, com chave deck + impressão + parte e as mesmas
restrições de `Allocation`.

- Alternativa: deixar `Allocation.itemId` opcional. Descartada: o item faz parte da chave, e todas as somas da coleção
  teriam de aprender a ignorar essas linhas.
- O limite de dois comandantes passa a contar as duas tabelas.

### 2. A marca é calculada a cada leitura

Compara o `oracleId` da carta com os da coleção. Nada é gravado, então cadastrar a carta retira a marca sozinho.

### 3. Aparência

"Fora da coleção" fica no mesmo lugar da marca de problema, abaixo dela, em cor neutra e com outro ícone. Na grade, o
contorno do bolso é tracejado, como em um bolso vazio; se houver problema no formato, vale o contorno de alerta.

### 4. Busca

A janela "Adicionar ao deck" ganha a escolha entre "Minha coleção", a inicial, e "Todas as cartas".

### 5. Adicionar também à coleção

Em "Todas as cartas", a janela mostra "Adicionar também à minha coleção", desligada. Ligada, tocar em uma carta abre os campos
do cadastro, os mesmos de "Adicionar carta", já com a edição mais nova e a quantidade escolhida para o deck.

- As duas gravações ficam em uma só transação de `writeCollection()`. A carta entra em `Allocation`, não em `DeckCard`.
- Um item idêntico já na coleção soma as cópias, como no cadastro.
- A escolha vale enquanto a janela está aberta, para cadastrar várias em sequência.

## Decisões do dono do projeto

### P1. Quais terrenos ficam sem a marca

O pedido diz "cartas que não sejam terrenos" e dá os básicos como exemplo.

- **A. Só os básicos (recomendada).** Um terreno raro que falta também é útil de ver.
- B. Todos os terrenos.

### P2. Qual edição entra no deck

- **A. O app escolhe a mais nova com imagem, em português se houver (recomendada).** Um toque adiciona, como na comparação.
- B. A pessoa escolhe a edição a cada carta.

### P3. Quando a pessoa passa a ter a carta

- **A. A marca some, e a carta do deck oferece "Usar a da coleção" (recomendada).** Só depois da troca a cópia conta como
  alocada.
- B. O app troca sozinho. Com mais de uma edição na coleção, ele teria de adivinhar qual.

### P4. Ao remover da coleção uma carta que está em um deck

- **A. Ela sai do deck, com a confirmação de hoje (recomendada).** Não muda nenhuma regra.
- B. Ela continua no deck, como "Fora da coleção".

### P5. O que perguntar ao adicionar também à coleção

- **A. Os campos do cadastro, já preenchidos (recomendada).** Edição, acabamento, idioma, condição e local ficam certos
  desde o começo, e basta confirmar quando o sugerido serve.
- B. Nada: um toque cadastra a edição mais nova, sem foil e NM. É mais rápido, mas a pessoa teria de corrigir depois.

## Risks / Trade-offs

- **A mesma carta pode estar no deck duas vezes,** uma da coleção e outra de fora. As regras somam as duas pelo `oracleId`, e
  a lista mostra duas linhas.
- **O detalhe da carta na coleção não mostra decks que usam a de fora,** porque essas cópias não são as da pessoa.
