# Referência visual da interface

Telas escolhidas pelo dono do projeto em 22/12/2026 para orientar o desenvolvimento. A direção se chama **Fichário**: a coleção é uma folha de fichário, com cartas em bolsos e abas por local de guarda.

**O que vale em caso de dúvida:** o comportamento é o das specs em [`openspec/`](../../openspec/). Cores, fonte, medidas e componentes estão no [design da `interface-foundation`](../../openspec/changes/archive/2026-12-23-interface-foundation/design.md). Estas imagens mostram o resultado esperado, não medidas exatas.

| Tela | Escuro: Obsidiana & champanhe | Claro: Galeria de colecionador | Change que constrói |
|---|---|---|---|
| Coleção em grade, no PC (visão inicial) | [imagem](colecao-grade-pc-escuro.jpg) | [imagem](colecao-grade-pc-claro.jpg) | `interface-foundation` (bolsos e visão inicial) e `collection-binder` (abas, argolas e painel) |
| Coleção em lista, no PC | [imagem](colecao-lista-pc-escuro.jpg) | [imagem](colecao-lista-pc-claro.jpg) | `collection-binder` |
| Detalhe da carta, no celular | [imagem](carta-celular-escuro.jpg) | [imagem](carta-celular-claro.jpg) | `collection-binder` |
| Comparação, no PC | [quatro cartas](comparar-pc-escuro.jpg) | [três cartas e um lugar livre](comparar-pc-claro.jpg) | `card-comparison` |
| Comparação, no celular | (sem imagem) | [imagem](comparar-celular-claro.jpg) | `card-comparison` |

A navegação do PC e a barra do celular, que aparecem em todas, são da `interface-foundation`. Todas estas telas são do MVP, por decisão do dono do projeto em 22/12/2026.

## O que as imagens não mostram

- **As cartas são desenhos** que só marcam o lugar. O app usa apenas as imagens oficiais, inteiras.
- **Quantidades, condições, locais e decks são fictícios.** Nomes, edições e textos vêm da base de cartas.
- **Os controles atuais da coleção continuam:** "Agrupar edições", os filtros de acabamento, condição e idioma, o sentido da ordem e "Limpar filtros" não couberam no exemplo, mas não saem do app.
- **A navegação está completa,** como ficará no fim do MVP. Cada área só aparece quando a tela dela existir (REQ-IFC-01 e REQ-PLA-13).
- **A grade continua depois da 18ª carta:** ela rola sem parar, da esquerda para a direita pelos dois lados do fichário. No exemplo, a ordem desce um lado e depois o outro; vale a rolagem contínua (decisão 2 da `collection-binder`).
- **Mudar o local de várias cartas de uma vez** não aparece nas telas e fica para depois do MVP, na `collection-management-ui`.
- **O fundo com a arte da carta** usa a arte que o Scryfall já oferece recortada. Sem internet, o topo fica em uma cor lisa.
