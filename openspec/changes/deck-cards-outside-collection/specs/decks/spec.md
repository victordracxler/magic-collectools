# Delta: decks (change deck-cards-outside-collection)

> O texto supõe as opções recomendadas em `design.md`. Se a escolha for outra, ele muda antes do código.

## MODIFIED Requirements

### Requirement: Adicionar cartas a partir do deck ou da carta [MVP]

O sistema SHALL permitir adicionar cartas a um deck por dois caminhos: na página do deck, buscando na coleção ou em todas
as cartas e adicionando várias em sequência; e no detalhe de uma carta da coleção, escolhendo o deck. Nos dois, o usuário
informa a quantidade e se a carta vai para as principais ou para o sideboard. Para as cartas da coleção, vê quantas cópias
estão livres. WHEN a carta já está naquela parte do deck, THEN as quantidades se somam.

- **ID:** REQ-DEC-13
- **Rastreabilidade:** HU-DEC-03 · RN-DEC-03 · decisões do dono do projeto em 25/12/2026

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

## ADDED Requirements

### Requirement: Cartas do deck fora da coleção [MVP]

O sistema SHALL permitir que um deck tenha cartas que não estão na coleção, sem criar itens nela. Elas SHALL valer como as
outras nas contagens, nas regras do formato, no sideboard e na escolha do comandante. WHEN o usuário não tem nenhuma edição
da carta e ela não é um terreno básico, THEN o deck a marca com "Fora da coleção", na lista e na grade, e diz no alto
quantas são. A marca SHALL ser diferente da de carta com problema no formato e SHALL NOT impedir nada. WHEN o usuário tem a
carta na coleção, THEN o sistema oferece trocar a de fora pela cópia dele.

Ao adicionar uma carta de fora, o sistema SHALL oferecer cadastrá-la também na coleção, com essa opção desligada no começo.
WHEN o usuário a liga, THEN informa edição, acabamento, idioma, condição e local, como em qualquer cadastro, e a carta entra
na coleção e no deck na mesma gravação, com a mesma quantidade. Ela passa a ser uma carta da coleção, sem a marca.

- **ID:** REQ-DEC-16
- **Rastreabilidade:** HU-DEC-03 · pedido do dono do projeto em 25/12/2026

#### Scenario: Carta que não tenho

- **Dado** um usuário sem Sol Ring na coleção
- **Quando** ele adiciona Sol Ring a um deck
- **Então** a carta entra no deck com "Fora da coleção", e a coleção continua sem ela

#### Scenario: Adicionar também à coleção

- **Dado** um usuário sem Sol Ring na coleção, adicionando 1 cópia dela a um deck
- **Quando** ele liga "Adicionar também à minha coleção", informa os dados da cópia e confirma
- **Então** a coleção passa a ter 1 Sol Ring, alocada a esse deck, e a carta não recebe a marca

#### Scenario: Falha ao cadastrar

- **Dado** um usuário que ligou "Adicionar também à minha coleção"
- **Quando** a gravação falha
- **Então** nem a coleção nem o deck mudam, e o app mantém o que ele preencheu

#### Scenario: Terreno básico

- **Dado** um usuário sem Forest na coleção
- **Quando** ele adiciona 30 Forest a um deck
- **Então** elas contam nas cartas do deck e não recebem a marca

#### Scenario: Fora da coleção e banida

- **Dado** um deck com uma carta banida que o usuário não tem
- **Quando** ele abre o deck
- **Então** vê as duas marcas na carta, distintas uma da outra

#### Scenario: Passei a ter a carta

- **Dada** uma carta de fora da coleção em um deck
- **Quando** o usuário cadastra uma cópia dela e abre a carta no deck
- **Então** a marca não aparece mais, e o app oferece usar a cópia da coleção

#### Scenario: Remover da coleção

- **Dada** uma carta da coleção que está em um deck
- **Quando** o usuário a remove da coleção e confirma
- **Então** ela sai do deck, como já acontece hoje
