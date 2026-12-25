# Spec Delta: collection

## ADDED Requirements

### Requirement: Rulings oficiais no detalhe da carta [Pós-MVP]

O sistema SHALL mostrar, no detalhe de uma carta da coleção, os rulings publicados pela Wizards para ela, seja qual
for a edição ou o idioma da cópia, também sem internet. Cada ruling SHALL trazer o texto em inglês e a data, do mais
recente para o mais antigo. A seção SHALL começar recolhida, com o total de rulings à vista, e informar a fonte e que o
texto está em inglês. WHEN a carta não tem rulings, THEN a seção não aparece. O sistema SHALL NOT apresentar como
oficial uma nota de outra origem. WHEN a atualização dos rulings falha, THEN os últimos carregados continuam à mostra.

- **ID:** REQ-COL-17
- **Rastreabilidade:** HU-COL-02 · decisão do dono do projeto em 25/12/2026

#### Scenario: Ler os rulings de uma carta

- **Dada** uma carta da coleção com três rulings da Wizards
- **Quando** o usuário abre seu detalhe e expande a seção de rulings
- **Então** vê os três, em inglês e com data, começando pelo mais recente

#### Scenario: Seção recolhida

- **Dada** uma carta com muitos rulings
- **Quando** o usuário abre seu detalhe
- **Então** vê o total de rulings, sem os textos, e as ações da carta continuam próximas

#### Scenario: Cópia em português

- **Dada** uma cópia em português de uma carta com rulings
- **Quando** o usuário abre a seção
- **Então** vê os mesmos rulings da cópia em inglês, com o aviso de que estão em inglês

#### Scenario: Carta sem rulings

- **Dada** uma carta sem nenhum ruling da Wizards
- **Quando** o usuário abre seu detalhe
- **Então** a seção de rulings não aparece

#### Scenario: Nota que não é oficial

- **Dada** uma carta que só tem uma nota do próprio Scryfall
- **Quando** o usuário abre seu detalhe
- **Então** a nota não aparece

#### Scenario: Consultar rulings sem internet

- **Dado** o aparelho sem internet, com a coleção guardada nele
- **Quando** o usuário abre o detalhe de uma carta com rulings
- **Então** lê os rulings guardados

#### Scenario: Falha na atualização

- **Dada** uma carta com rulings já carregados
- **Quando** a atualização seguinte falha
- **Então** o detalhe continua mostrando os rulings anteriores, e a coleção funciona normalmente

### Requirement: Link oficial para a carta no Gatherer [Pós-MVP]

O sistema SHALL oferecer, junto dos rulings, um link que abre a busca da carta pelo nome em inglês no Gatherer, o site
oficial da Wizards, sem fechar o app. WHEN o aparelho está sem internet, THEN o link fica indisponível, com o motivo.

- **ID:** REQ-COL-18
- **Rastreabilidade:** HU-COL-02 · decisão do dono do projeto em 25/12/2026

#### Scenario: Conferir na fonte oficial

- **Dada** uma cópia em português de uma carta com rulings
- **Quando** o usuário toca no link oficial
- **Então** a busca do Gatherer abre em outra aba, com o nome da carta em inglês, e o app continua no detalhe

#### Scenario: Carta com mais de um nome

- **Dadas** uma carta de aventura e uma carta dividida, ambas com rulings
- **Quando** o usuário toca no link oficial de cada uma
- **Então** a busca usa só o nome principal da primeira e o nome completo da segunda

#### Scenario: Link sem internet

- **Dado** o aparelho sem internet
- **Quando** o usuário abre os rulings de uma carta
- **Então** o link está indisponível, com a indicação de que requer conexão
