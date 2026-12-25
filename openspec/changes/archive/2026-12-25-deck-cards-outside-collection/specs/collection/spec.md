# Delta: collection (change deck-cards-outside-collection)

## MODIFIED Requirements

### Requirement: Remover item com alocações exige confirmação e remove as alocações [MVP]

O sistema SHALL exigir confirmação para remover um item que tenha alocações, dizendo em quais decks ele está. WHEN a remoção
é confirmada, THEN as alocações são removidas com o item, e a carta continua em cada deck como carta de fora da coleção
(REQ-DEC-16), com a mesma quantidade, na mesma parte e, se for o caso, como comandante.

- **ID:** REQ-COL-05
- **Rastreabilidade:** RN-COL-05 · decisão do dono do projeto em 25/12/2026

#### Scenario: Remover item alocado

- **Dado** um item alocado a um deck
- **Quando** o usuário confirma a remoção do item
- **Então** o item sai da coleção, e a carta continua no deck, com "Fora da coleção"
