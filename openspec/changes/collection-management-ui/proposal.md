# Proposta: collection-management-ui

## Por quê

O cadastro e a organização da coleção são centrais no PC e no celular. As telas da `collection-core` já permitem ver, filtrar e editar, mas o detalhe abre em uma janela que cobre a coleção, e mudar o local de várias cartas exige editar uma por vez. Este recorte transforma a listagem em uma experiência de consulta e manutenção confortável em telas grandes e pequenas, na direção visual Fichário.

## O que muda

- [MVP] Abrir a coleção em grade, com as cartas em bolsos, enquanto a pessoa não escolher a lista. O botão entre lista e grade continua.
- [MVP] Mostrar os locais de guarda como abas sobre a coleção, na lista e na grade.
- [MVP] No PC, manter a coleção visível com o detalhe do item selecionado ao lado.
- [MVP] No celular, abrir um painel rápido ao tocar em uma carta e oferecer “Ver carta” para acessar o detalhe completo, com a imagem oficial em destaque e a arte ao fundo.
- [MVP] Permitir a edição em lote limitada à mudança do local de guarda (caixa, pasta ou "Sem local") dos itens selecionados.
- [MVP] No detalhe completo, mostrar os atributos da cópia, priorizar o deck como local quando houver alocação e exibir preço somente quando a capacidade de preços estiver disponível, sempre com fonte e data.
- Preservar a comparação definida em `card-comparison`; este trabalho não duplica nem altera seus requisitos.

## Capabilities

### Novas capacidades

Nenhuma.

### Capacidades modificadas

- `collection`: abrir em grade, mostrar os locais como abas, apresentar o detalhe nos layouts definidos e permitir alterar em lote somente o local de guarda.

## Impacto

- Origem no PDF: cap. 5 · HU-COL-01..04 · RN-COL-01..08 · CA-COL-01..03.
- A edição em lote do local de guarda é um acréscimo confirmado ao escopo existente de coleção em 22/12/2026; relaciona-se a RN-COL-06, mas não é comportamento já definido pelo PDF. A visão inicial em grade é decisão do dono do projeto na mesma data e troca a escolha feita na `collection-core`.
- Afeta a página `/colecao`, a consulta sem internet, os componentes de `src/components/collection/`, o catálogo `src/messages/pt-BR.json` e os testes de coleção.
- Não requer nova dependência nem mudança de schema do banco. Depende da `interface-foundation`, que entrega as cores, a folha, o bolso, as larguras e a navegação, inclusive a barra do celular (REQ-PLA-13), que antes estava nesta change. As telas da `collection-core`, das quais ela também dependia, já estão prontas.
- Referência visual: [`docs/interface/`](../../../docs/interface/README.md). Do Manabox vêm só padrões de interação, sem reutilizar assets.
- Cartas fora da coleção e entrada pela busca global permanecem para a integração de `global-search`.
- Ficam fora da edição em lote: quantidade, condição, foil, idioma e remoção. Navegação, scan, comparação de cartas e telas de decks pertencem às respectivas changes.
