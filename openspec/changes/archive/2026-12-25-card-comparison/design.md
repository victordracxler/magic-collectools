# Design: card-comparison

> **Status: aprovado pelo dono do projeto em 22/12/2026,** com a opção A em P1 a P4 e a ordem de P5
> (ver [Decisões do dono do projeto](#decisões-do-dono-do-projeto)). No mesmo dia, ele mudou a ordem e definiu o visual;
> as mudanças estão em P5 e P6. Em 25/12/2026, ele pediu para escolher também cartas de fora da coleção (P7).

## Context

O motivo e o escopo estão em `proposal.md`; os requisitos, no delta desta change. O que condiciona a solução:

- **A `collection-core` vem antes** e entrega o que esta tela consome: `Card.faces`, com os dados de jogo em
  inglês e português, a coleção em `GET /api/colecao`, `applyView()`, para buscar nela, `pickImages()` e as
  tabelas `Deck` e `Allocation`.
- **A `interface-foundation` também vem antes** e entrega as cores, a folha, o bolso de carta, a página de até
  1.440 px e a navegação.
- **Decks só aparecem de fato após a `decks-allocation`.** Até lá, a parte de decks fica vazia.
- **Nem toda carta tem texto em português:** das 38.404 impressões em português com regras, 31.161 trazem.
- **A página ocupa até 1.440 px.** Quatro colunas ficam com cerca de 300 px cada. No celular, duas ficam com
  cerca de 170 px, largura em que o texto impresso na imagem não é legível.

## Goals / Non-Goals

**Goals:**

- Ler e comparar as candidatas sem abrir uma carta por vez.
- Comparar também cartas de fora da coleção (P7).

**Non-Goals:**

- Adicionar ao deck, salvar comparações, comparar decks inteiros ou apontar a melhor carta.
- Comparar edições de uma mesma carta.
- Destacar diferenças palavra por palavra.

## Decisions

### 1. A comparação fica no endereço da página

`/comparar?cartas=<id>,<id>` traz os `scryfall_id` na ordem das colunas. Recarregar e voltar funcionam sem
gravar nada no banco. Os ids são públicos, do Scryfall, então o endereço não revela dados da pessoa: cópias e
decks são sempre os da sessão (REQ-CMP-05).

Ids inválidos ou desconhecidos são ignorados com um aviso. Ids além de quatro também. Duas impressões da mesma
carta contam como uma (mesmo `oracleId`), porque a pergunta é qual carta entra, não qual edição.

**Alternativas:**
- *Guardar no aparelho:* mantém a comparação entre visitas, mas o botão Voltar deixa de funcionar bem.
- *Guardar no banco:* permitiria comparações salvas, que ninguém pediu.

### 2. A página monta os dados no servidor

`getComparison(userId, ids)`, em `src/server/cards/comparison.ts`, devolve por carta os textos em português e
em inglês, as imagens, a soma de cópias e os decks. A página chama `requireUser()` e a função; não há rota de
API nova. Trocar o idioma é imediato, porque os dois textos já vieram.

**De onde vem o português:** da mesma impressão; se ela não tiver texto, da impressão em português mais recente
da mesma carta que tenha; senão, inglês, com aviso. A imagem segue a regra da coleção.

### 3. Uma tabela de verdade

As cartas são colunas, e cada informação é uma linha. No PC, o título da linha fica em uma coluna à esquerda; no
celular, acima dos valores, sem gastar uma coluna. Assim as linhas se alinham sozinhas, e leitores de tela anunciam carta e informação.

- Ordem: imagem, nome, custo, tipo, texto, atributos, cópias e decks. Linhas vazias em todas as cartas somem.
- A tabela fica em uma folha, e cada imagem, em um bolso, com o botão de retirar ao lado. No PC, com menos de
  quatro cartas, o lugar livre é o botão "Adicionar carta"; com quatro, um aviso diz para retirar uma.
- No celular, com mais de duas cartas no endereço, a tabela rola para o lado, e nada é perdido.
- Tocar na imagem a amplia; cartas de duas faces têm "Ver verso".
- Símbolos de mana (`{2}{G}`) viram pequenos selos com letra e cor, com nome para leitores de tela. São
  desenhados por nós, sem imagens de terceiros.

### 4. Escolher cartas

"Adicionar carta" abre a busca por nome, em português ou inglês, com uma linha por carta. Acima do campo, a pessoa
escolhe a origem: "Minha coleção", que vem marcada, ou "Todas as cartas" (REQ-CMP-06, P7). O detalhe da carta ganha
o botão "Comparar".

- **"Todas as cartas" usa a busca do cadastro,** `GET /api/cartas`, com as mesmas regras: ao menos 3 letras e até 20
  resultados. Cada resultado passa a trazer `cardId`, a impressão da imagem mostrada, que vai para o endereço.
- **Trocar a origem mantém o nome digitado,** e a origem escolhida continua valendo para a próxima carta.
- **Os filtros ficam para a `global-search`,** que os acrescenta nesta mesma busca.

### 5. Testes

Integração cobre os dados: soma entre edições, escolha do idioma, repetidas, ids inválidos e outra conta.
Ponta a ponta cobre o fluxo em desktop e celular. O dono do projeto confere a leitura no próprio celular.

### 6. Ajustes feitos na implementação

Só técnicos ou de disposição; nenhum muda os requisitos. Registrados em 23/12/2026.

- **O plano da tarefa 2.4 continua valendo depois da `collection-binder`.** O detalhe ao lado da coleção e o de tela
  cheia usam o mesmo `ItemDetail`, então o botão "Comparar" entra uma vez só. No painel de 300 px não cabem três
  botões em uma linha: "Editar" e "Comparar" ficam juntos, como na referência, e "Remover", logo abaixo.
- **`ComparedCard` ganhou `oracleId`,** para a busca não oferecer outra edição de uma carta já presente, e **`en` nunca
  é nulo:** sem impressão em inglês na base, traz o nome e o tipo que a carta tem.
- **Uma impressão "tem texto em português" quando toda face que tem texto em inglês também tem em português.** Assim,
  carta sem regras, como uma criatura simples, aparece em português sem aviso. O tipo que faltar vem do inglês.
- **`ignored` conta só ids inválidos, desconhecidos ou além de quatro.** Uma segunda impressão da mesma carta não gera
  aviso. As cartas válidas ocupam os lugares, mesmo depois de ids que não valem.
- **O corte entre celular e PC é o da navegação, de 1.024 px.** Abaixo dele valem duas colunas e o máximo de duas
  cartas para adicionar.
- **No celular não há folha em volta da tabela,** como na referência: a margem dela estreitaria as colunas. "Retirar"
  fica embaixo da imagem, em texto, porque ao lado sobrariam cerca de 120 px para a carta.
- **A ordem das linhas é a da decisão 3 também no celular.** Na imagem de referência, "Você tem" vem antes de "Texto".
- **Carta sem uma informação que outra tem mostra "Não tem",** no lugar de uma célula vazia.
- **As cores dos símbolos de mana são variáveis em `globals.css`,** iguais nas duas aparências, com teste de contraste.
- **Sem conexão, "Comparar", "Adicionar carta" e "Retirar" ficam desabilitados** e a tela diz o motivo (P4).
- **A busca em "Minha coleção" mostra até 50 cartas por vez** e pede o nome para achar as outras.

## Risks / Trade-offs

- **[Textos longos deixam as colunas altas no celular]** → O texto é a informação que decide; as linhas de
  custo e tipo ficam acima dele, sempre visíveis primeiro.
- **[Texto em português antigo pode divergir da regra atual]** → "Ver em inglês" mostra o texto oficial.
- **[A parte de decks nasce vazia]** → A linha só aparece quando houver algum deck.

## Migration Plan

Nenhuma mudança no banco. Para reverter, volta-se o código.

## Decisões do dono do projeto

### Já decidido

Em 22/12/2026: serve para escolher qual carta entra no deck; duas cartas no celular e mais no PC; sem botão
para adicionar ao deck neste momento; cartas da coleção agora e qualquer carta quando a busca global existir,
com a escolha entre as duas origens; entra no MVP. A escolha da origem foi antecipada para esta change em 25/12/2026
(P7).

### P1. Máximo de cartas no PC

**Decisão em 22/12/2026: A.**

- **A. Quatro (escolhida).** Cabem lado a lado, sem rolar.
- B. Seis ou mais. Exige rolar para o lado ou alargar a página, e o texto fica mais estreito.

### P2. Aviso de idioma e "Ver em inglês"

**Decisão em 22/12/2026: A.**

- **A. Português, com botão para ver tudo em inglês (escolhida).**
- B. Só português, com o inglês apenas onde faltar tradução. Uma tela mais simples, sem acesso ao texto oficial.

### P3. Preço na comparação

**Decisão em 22/12/2026: A.**

- **A. Sim, quando a `pricing-ligamagic` existir (escolhida).** Entra como mais uma linha, com fonte e data.
- B. Não mostrar preço aqui.

### P4. Comparar sem internet

**Decisão em 22/12/2026: A.**

- **A. Só com internet (escolhida).** A cópia do aparelho continua pequena, e o offline segue como está:
  ver, buscar e abrir cartas.
- B. Também sem internet, com cartas da coleção. Útil em lojas sem sinal, mas a cópia do aparelho passa a
  levar os textos, e a tela precisa de uma segunda versão, que lê esses dados.

### P5. Ordem no MVP

**Decisão em 22/12/2026:** logo depois da `collection-core` e antes da `decks-allocation`, em um único PR
de implementação.

**Mudança em 22/12/2026, pelo dono do projeto:** a `interface-foundation` passa na frente, para a comparação já nascer
com a navegação, os componentes e as cores definitivas. A comparação continua antes da `decks-allocation` e em um
único PR.

### P6. Visual

**Decisão em 22/12/2026:** a direção Fichário, com as telas de referência em
[`docs/interface/`](../../../../docs/interface/README.md). No PC, os títulos das linhas ficam à esquerda. O que a tela mostra
não muda.

### P7. Cartas de fora da coleção

**Decisão em 25/12/2026, a pedido do dono do projeto:** ao adicionar uma carta à comparação, escolher entre todas as
cartas e só as da coleção. O REQ-CMP-06, que estava na `global-search`, passa para esta change, com busca por nome.
