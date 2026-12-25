# Delta: card-comparison (change global-search)

## MODIFIED Requirements

### Requirement: Comparar qualquer carta existente [MVP]

O sistema SHALL permitir escolher, ao adicionar uma carta à comparação, entre "Minha coleção" e
"Todas as cartas". WHEN a origem é "Minha coleção", THEN a busca traz só cartas que o usuário tem.
WHEN a origem é "Todas as cartas", THEN a busca segue as regras da busca global, com os filtros dela.

- **ID:** REQ-CMP-06
- **Rastreabilidade:** decisões do dono do projeto em 22/12/2026 e 25/12/2026 · REQ-BUS-01

#### Scenario: Comparar com uma carta que não possui

- **Dada** uma comparação com uma carta da coleção
- **Quando** o usuário escolhe buscar em todas as cartas e adiciona uma que não possui
- **Então** vê as duas lado a lado, com zero cópias na segunda

#### Scenario: Só as cartas da coleção

- **Dada** uma carta que o usuário não possui
- **Quando** ele a busca com a origem "Minha coleção"
- **Então** ela não aparece nos resultados
