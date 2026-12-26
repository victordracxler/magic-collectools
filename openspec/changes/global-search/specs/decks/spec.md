# Delta: decks (change global-search)

## MODIFIED Requirements

### Requirement: Adicionar cartas a partir do deck ou da carta [MVP]

O sistema SHALL permitir adicionar cartas a um deck por três caminhos: na página do deck, buscando na coleção ou em todas
as cartas, com os filtros da busca global (REQ-BUS-02), e adicionando várias em sequência; no detalhe de uma carta da
coleção, escolhendo o deck; e a partir de um resultado da busca global (REQ-BUS-03). Em todos, o usuário
informa a quantidade e se a carta vai para as principais ou para o sideboard. Para as cartas da coleção, vê quantas cópias
estão livres. WHEN a carta já está naquela parte do deck, THEN as quantidades se somam.

- **ID:** REQ-DEC-13
- **Rastreabilidade:** HU-DEC-03 · RN-DEC-03 · decisões do dono do projeto em 25/12/2026 e 26/12/2026

#### Scenario: Várias em sequência

- **Dado** um usuário na página de um deck
- **Quando** ele busca e adiciona uma carta
- **Então** a busca continua aberta para a próxima, e a carta já aparece no deck

#### Scenario: A partir da carta

- **Dado** um usuário no detalhe de uma carta da coleção
- **Quando** ele escolhe um deck e a quantidade
- **Então** a carta entra no deck, e o detalhe passa a mostrá-lo em "Onde está"

#### Scenario: Ainda sem decks

- **Dado** um usuário sem nenhum deck
- **Quando** ele tenta adicionar uma carta a um deck pelo detalhe dela
- **Então** o app oferece criar o primeiro deck

#### Scenario: Buscar em todas as cartas

- **Dado** um usuário sem Forest na coleção
- **Quando** ele busca "forest" em todas as cartas e adiciona 30
- **Então** o deck passa a ter 30 Forest, e a coleção não muda

#### Scenario: Filtrar na página do deck

- **Dado** um usuário na busca da página de um deck, em todas as cartas
- **Quando** ele filtra por criatura e custo até 2, sem digitar um nome
- **Então** vê as cartas que atendem aos dois filtros e pode adicioná-las ao deck
