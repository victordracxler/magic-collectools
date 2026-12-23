# Design: card-comparison

> **Status: aprovado pelo dono do projeto em 22/12/2026,** com a opção A em P1 a P4 e a ordem de P5
> (ver [Decisões do dono do projeto](#decisões-do-dono-do-projeto)). No mesmo dia, ele mudou a ordem e definiu o visual;
> as mudanças estão em P5 e P6.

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
- Receber cartas de fora da coleção, na `global-search`, sem refazer a tela.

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

"Adicionar carta" abre a busca na coleção, por nome em português ou inglês, com uma linha por carta. A busca
recebe a origem como parâmetro; a `global-search` acrescenta "Todas as cartas" ao lado de "Minha coleção"
(REQ-CMP-06). O detalhe da carta ganha o botão "Comparar".

### 5. Testes

Integração cobre os dados: soma entre edições, escolha do idioma, repetidas, ids inválidos e outra conta.
Ponta a ponta cobre o fluxo em desktop e celular. O dono do projeto confere a leitura no próprio celular.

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
com a escolha entre as duas origens; entra no MVP.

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
[`docs/interface/`](../../../docs/interface/README.md). No PC, os títulos das linhas ficam à esquerda. O que a tela mostra
não muda.
