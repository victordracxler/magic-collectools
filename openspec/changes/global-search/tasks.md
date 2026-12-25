# Tasks: global-search

## 1. Busca global

- [ ] 1.1 Busca na base completa de cartas (Scryfall), criada em `collection-core` e à qual faltam cor e valor de mana, com filtros de nome, edição, tipo, cor, custo de mana e raridade.
- [ ] 1.2 Validar filtros combinados (CA-BUS-01).
- [ ] 1.3 Indicar nos resultados o que o usuário já possui (quantidade e decks) (CA-BUS-04).
- [ ] 1.4 Acrescentar "Buscar" à navegação do PC e à barra do celular, em `src/lib/navigation.ts`, criado na `interface-foundation` (REQ-IFC-01 e REQ-PLA-13). Verificar: no PC e no celular, "Buscar" abre a busca global, e o scan continua no centro da barra.

## 2. Adição pela busca

- [ ] 2.1 Adicionar à coleção e/ou a um deck a partir do resultado, com impressão, quantidade, foil, condição e idioma.
- [ ] 2.2 Aviso de alocação sem bloqueio quando não houver cópias livres (CA-BUS-02).

## 3. Busca na coleção

- [ ] 3.1 Modo "só na minha coleção" (CA-BUS-03).
- [ ] 3.2 Busca na coleção offline a partir dos dados locais.

## 4. Comparação de cartas

- [ ] 4.1 Na comparação, oferecer os filtros da busca global quando a origem é "Todas as cartas" (REQ-CMP-06). A escolha da origem, com busca por nome, foi entregue na `card-comparison`. Verificar: filtrar por tipo e comparar uma carta da coleção com outra que o usuário não possui.

## 5. Validação

- [ ] 5.1 Rodar `openspec validate`.
