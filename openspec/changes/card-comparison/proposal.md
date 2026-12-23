# Change: card-comparison

## Why

Ao montar um deck, a dúvida mais comum é qual entre duas ou mais cartas parecidas deve entrar. Hoje
isso exige abrir uma carta por vez e guardar os detalhes de memória. Esta change permite ver as
candidatas ao mesmo tempo na tela. Entrega [MVP], acrescentada ao escopo em 22/12/2026.

## What Changes

- Tela de comparação com cartas lado a lado: duas visíveis no celular e mais no PC.
- Para cada carta: imagem, custo de mana, tipo, texto de regras e atributos escritos na tela, além de
  quantas cópias a pessoa tem e em quais decks a carta está.
- Escolha das cartas a partir da coleção, pela própria comparação ou pelo detalhe da carta.
- Textos em português, com o inglês quando não houver tradução e a opção de ver tudo em inglês.

## Capabilities

### New Capabilities

- `card-comparison`: comparar cartas lado a lado, sem alterar coleção nem decks.

### Modified Capabilities

Nenhuma.

## Impact

- Depende de `collection-core`, já concluída, que grava os dados de jogo das cartas (decisão P10 do design dela), e da
  `interface-foundation`, que entrega a navegação, os componentes e as cores.
- Nenhuma tabela nem dependência nova.
- Origem: decisão do dono do projeto em 22/12/2026. Não consta do PDF, então não há códigos HU, RN ou CA.
- Fora desta change: adicionar ao deck a partir da comparação; comparar cartas fora da coleção, que chega com
  a `global-search` (REQ-CMP-06, no delta dela); salvar comparações; comparar decks inteiros; sugerir qual
  carta é melhor.
