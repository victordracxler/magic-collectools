# Design: collection-management-ui

> **Status: adiada para depois do MVP em 22/12/2026, por decisão do dono do projeto.** O design não está aprovado. Este documento guarda o que já foi decidido e o que falta. Ao retomar, conferir se o código ainda é como está descrito, responder P1 a P3 e registrar a aprovação aqui, com a data.

## Contexto

A coleção junta itens com atributos idênticos e aceita itens sem local. Toda gravação passa por `writeCollection()`, em `src/server/collection/write.ts`, que grava uma por vez em cada conta, em uma transação.

## Objetivos e não objetivos

**Objetivo:** mudar o local de vários itens em uma só ação, sem perder cópias nem alocações.

**Não objetivos:** mudar outro atributo em lote, remover em lote, alocar em decks em lote ou dividir as cópias de um item entre dois locais.

## Decisões

### 1. Uma operação de lote no servidor

`PATCH /api/colecao/itens/lote` recebe os IDs dos itens e só o novo `locationId`, que pode ser nulo. Usa `withUser()`, confere todos os IDs e o local contra a conta da sessão e grava tudo em uma transação. Se algo falhar, nada muda.

**Alternativas consideradas:**

- *Uma edição por item:* reaproveita a rota atual, mas pode mudar só parte da seleção se uma chamada falhar.
- **Uma operação transacional (escolhida).**

### 2. Juntar itens idênticos sem perder cópias

Ao mudar de local, itens podem ficar idênticos e se juntam (REQ-COL-10), com quantidades e alocações somadas. `mergeItems()` aceita um só item de origem para cada destino, e um lote pode levar vários iguais ao mesmo local. É preciso juntar um par por vez ou somar as origens antes.

### 3. Lotes grandes cabem em uma transação

O Prisma cancela uma transação depois de 5 segundos, e `writeCollection()` usa esse padrão. Mover centenas de itens um a um pode passar disso. A gravação deve usar poucas consultas para o lote inteiro ou ter um limite de tempo próprio, com teste de 642 itens.

### 4. Sem internet, a ação fica indisponível

Ela mostra "Requer conexão", como as outras edições (REQ-PLA-04).

## Decisões do dono do projeto

### Já decidido

Em 22/12/2026: a edição em lote muda só o local de guarda e fica para depois do MVP.

### P1. Como a seleção começa

Hoje, tocar em uma carta abre o detalhe.

- **A. Um botão "Selecionar" liga um modo em que tocar marca a carta (recomendada).** Traz "Selecionar tudo" e "Mover para…" e funciona igual no PC e no celular. Segurar o dedo na carta pode ser um atalho, não o único caminho.
- B. Caixas de seleção sempre visíveis. Economizam um toque, mas põem um controle em cada bolso e facilitam o toque errado no celular.

### P2. A seleção ao trocar de aba ou de filtro

- **A. O que deixa de aparecer sai da seleção (recomendada).** Ninguém move cartas que não está vendo.
- B. A seleção continua, com o total à mostra. Permite juntar cartas de vários locais, mas pode mover o que não está na tela.

### P3. Seleção com a coleção agrupada

- **A. Selecionar a carta seleciona todos os itens dela que atendem aos filtros (recomendada).** A tela informa quantos itens vão mudar.
- B. Só dá para selecionar com o agrupamento desligado. Mais simples, mas interrompe quem organiza agrupado.

## Riscos e compensações

- **Itens podem se juntar sem a pessoa esperar** → a tela avisa quantos foram juntados.
- **No celular, a barra de ações disputa espaço com a navegação** → ela fica acima da barra, e um teste confere que nenhuma cobre a outra.

## Plano de migração

Sem mudança no banco nem na cópia guardada no aparelho. Para reverter, volta-se o código.
