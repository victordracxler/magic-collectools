# Delta: card-comparison (change global-search)

## MODIFIED Requirements

### Requirement: Comparar qualquer carta existente [MVP]

O sistema SHALL permitir escolher, ao adicionar uma carta à comparação, entre "Minha coleção" e
"Todas as cartas". WHEN a origem é "Minha coleção", THEN a busca traz só cartas que o usuário tem.
WHEN a origem é "Todas as cartas", THEN a busca traz qualquer carta existente, pelas regras da busca global
(REQ-BUS-01). Nas duas origens, SHALL oferecer os filtros da busca global (REQ-BUS-02).

- **ID:** REQ-CMP-06
- **Rastreabilidade:** decisões do dono do projeto em 22/12/2026 e 25/12/2026 · REQ-BUS-01 · REQ-BUS-02

#### Scenario: Comparar com uma carta que não possui

- **Dada** uma comparação com uma carta da coleção
- **Quando** o usuário escolhe buscar em todas as cartas e adiciona uma que não possui
- **Então** vê as duas lado a lado, com zero cópias na segunda

#### Scenario: Só as cartas da coleção

- **Dada** uma carta que o usuário não possui
- **Quando** ele a busca com a origem "Minha coleção"
- **Então** ela não aparece nos resultados

#### Scenario: Filtrar as candidatas

- **Dada** uma comparação com uma criatura da coleção
- **Quando** o usuário busca em todas as cartas, filtrando por criatura, e adiciona uma que não possui
- **Então** vê as duas lado a lado
