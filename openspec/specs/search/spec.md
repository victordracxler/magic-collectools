# Spec: search — Busca global e busca na coleção

## Purpose

Definir a busca em todo o universo de cartas de Magic (via Scryfall), a adição de cartas a
partir do resultado e o modo restrito à coleção do usuário — inclusive offline. Fonte: PDF
cap. 8 (HU-BUS-01..03, RN-BUS-01..06, CA-BUS-01..04).

## Requirements

### Requirement: Busca global em todo o universo de cartas [MVP]

O sistema SHALL consultar, na busca global, a base completa de cartas (fonte:
Scryfall), sem se limitar às cartas do usuário. Cada carta SHALL aparecer uma só vez, com a imagem de
uma edição que atende aos filtros. WHEN não há nome nem filtro, THEN o sistema pede um dos dois, em vez
de listar a base inteira. WHEN o nome tem uma ou duas letras, com ou sem filtros, THEN o sistema não
busca e pede ao menos 3. A busca em "Minha coleção" não tem esse mínimo.

- **ID:** REQ-BUS-01
- **Rastreabilidade:** HU-BUS-01 · RN-BUS-01 · decisão do dono do projeto em 26/12/2026

#### Scenario: Buscar carta que o usuário não tem

- **Dado** um usuário buscando uma carta que não possui
- **Quando** ele executa a busca global
- **Então** a carta aparece nos resultados

#### Scenario: Carta com muitas edições

- **Dada** uma carta que existe em dezenas de edições
- **Quando** o usuário a busca pelo nome
- **Então** ela aparece uma só vez nos resultados

#### Scenario: Nome curto com um filtro

- **Dado** um usuário que filtra por criatura em todas as cartas
- **Quando** ele digita só duas letras do nome
- **Então** o sistema não busca e pede ao menos 3 letras, ou que ele apague o nome para usar só o filtro

### Requirement: Filtros da busca global no MVP [MVP]

O sistema SHALL oferecer na busca global os filtros de nome, edição, tipo, cor,
custo de mana e raridade. WHEN vários filtros são combinados, THEN os resultados atendem
a todos eles, e edição e raridade valem para a mesma impressão.

- **Tipo:** um entre criatura, planeswalker, batalha, mágica instantânea, feitiço, artefato,
  encantamento e terreno, e um subtipo, escolhido em inglês ou, quando houver tradução, em português.
- **Cor:** a pessoa escolhe entre a cor da carta e a identidade de cor. WHEN marca cores na cor da
  carta, THEN vê as cartas que têm todas elas, mesmo com outras. WHEN marca cores na identidade, THEN
  vê as cartas cuja identidade cabe nelas, inclusive as incolores. Nos dois casos, SHALL poder pedir só
  as incolores.
- **Custo de mana:** o valor total, com mínimo, máximo ou os dois. Terrenos valem 0.
- **Raridade:** uma ou mais.

WHEN a base ainda não tem os dados de um filtro, THEN o sistema diz que ele está em preparação, em vez
de mostrar resultados incompletos. Os mesmos filtros SHALL estar na comparação de cartas e na busca da
página do deck (REQ-CMP-06 e REQ-DEC-13).

- **ID:** REQ-BUS-02
- **Rastreabilidade:** RN-BUS-02 · CA-BUS-01 · decisões do dono do projeto em 26/12/2026

#### Scenario: Filtros combinados

- **Dada** a busca global filtrada por edição, cor e raridade
- **Quando** o usuário confirma os filtros
- **Então** vê apenas cartas que atendem a todos eles

#### Scenario: Cor da carta e identidade

- **Dada** uma carta incolor com um símbolo de mana vermelho no texto
- **Quando** o usuário marca vermelho na cor da carta e, depois, na identidade
- **Então** ela só aparece na segunda busca

#### Scenario: Duas cores na identidade

- **Dadas** uma carta vermelha, uma verde, uma vermelha e verde, uma incolor e uma vermelha e azul
- **Quando** o usuário marca vermelho e verde na identidade
- **Então** vê todas, menos a vermelha e azul

#### Scenario: Duas cores na cor da carta

- **Dadas** as mesmas cartas
- **Quando** o usuário marca vermelho e verde na cor da carta
- **Então** vê só a vermelha e verde

#### Scenario: Subtipo em português

- **Dada** uma carta do subtipo Dragon que nunca foi impressa em português
- **Quando** o usuário escolhe o subtipo "Dragão"
- **Então** ela aparece nos resultados

#### Scenario: Faixa de custo

- **Dadas** cartas de custo total 1, 2, 4 e 6
- **Quando** o usuário informa o mínimo 2 e o máximo 4
- **Então** vê só as de custo 2 e 4

#### Scenario: Dados em preparação

- **Dado** um app recém-atualizado, com a base ainda em recarga
- **Quando** o usuário filtra por custo de mana
- **Então** vê que o filtro está em preparação, e a busca por nome continua funcionando

### Requirement: Adicionar à coleção e/ou a um deck a partir da busca [MVP]

O sistema SHALL permitir, a partir de um resultado da busca, adicionar a carta
à coleção e/ou a um deck, escolhendo impressão, quantidade, foil, condição e idioma no
próprio fluxo de adição. A busca SHALL ser o caminho para cadastrar cartas pelo nome: "Adicionar carta",
na coleção, leva a ela. WHEN o usuário salva uma carta na coleção, THEN volta à busca, com o foco no nome,
e a condição, o idioma e o local informados continuam para a próxima.

WHEN a adição a um deck parte de "Todas as cartas", THEN vale REQ-DEC-16: o deck usa as cópias livres, o que
faltar entra como "Fora da coleção", e a coleção só muda se o usuário escolher cadastrar a carta também nela.
WHEN parte de um item da coleção, THEN valem a alocação por quantidade com aviso, sem bloqueio (REQ-DEC-03 e
REQ-DEC-04).

- **ID:** REQ-BUS-03
- **Rastreabilidade:** HU-BUS-02 · RN-BUS-03 · CA-BUS-02 · decisões do dono do projeto em 26/12/2026

#### Scenario: Adicionar ao deck a partir da busca

- **Dado** um resultado da busca global que o usuário não tem na coleção
- **Quando** ele escolhe "Adicionar a um deck" e informa a quantidade
- **Então** a carta entra no deck como "Fora da coleção", e a coleção não muda

#### Scenario: Deck e coleção de uma vez

- **Dado** o mesmo resultado
- **Quando** o usuário o adiciona a um deck e liga "Adicionar também à minha coleção"
- **Então** informa edição, acabamento, condição, idioma e local, e a carta entra na coleção, alocada ao deck

#### Scenario: Item da coleção sem cópias livres

- **Dado** um item com 1 cópia, já em um deck
- **Quando** o usuário o encontra em "Minha coleção" e o adiciona a outro deck
- **Então** a carta é gravada, e o aviso de REQ-DEC-04 nomeia o primeiro deck

#### Scenario: Cadastrar várias em sequência

- **Dado** um usuário que acabou de salvar na coleção uma carta em português, guardada em "Caixa azul"
- **Quando** ele digita o nome da próxima e a escolhe
- **Então** o idioma e o local já vêm preenchidos com os da anterior

### Requirement: Modo "só na minha coleção" [MVP]

O sistema SHALL oferecer um modo de busca restrito à coleção do usuário, com a
mesma interface de busca e os mesmos filtros. WHEN o modo está ativo, THEN nenhum resultado pode ser uma carta
que o usuário não possui; os resultados trazem os atributos do item (quantidade, foil,
local, decks).

- **ID:** REQ-BUS-04
- **Rastreabilidade:** HU-BUS-03 · RN-BUS-04 · CA-BUS-03 · decisão do dono do projeto em 26/12/2026

#### Scenario: Busca só na coleção

- **Dado** o modo "só na minha coleção" ativo
- **Quando** o usuário busca uma carta
- **Então** nenhum resultado é uma carta que ele não possui

#### Scenario: Filtrar a coleção

- **Dada** uma coleção com criaturas e terrenos de várias cores
- **Quando** o usuário filtra por criatura e verde em "Minha coleção"
- **Então** vê só as criaturas verdes que possui, com quantidade, acabamento, local e decks

### Requirement: Busca na coleção funciona offline [MVP]

O sistema SHALL executar a busca dentro da coleção em modo offline a partir dos
dados sincronizados localmente, incluindo as informações das cartas, com os mesmos filtros da
busca com internet.

- **ID:** REQ-BUS-05
- **Rastreabilidade:** RN-BUS-05 · REQ-PLA-04 · decisão do dono do projeto em 26/12/2026

#### Scenario: Busca offline

- **Dado** o aparelho offline com a coleção sincronizada
- **Quando** o usuário busca uma carta na coleção
- **Então** os resultados vêm dos dados locais, com as informações das cartas

#### Scenario: Filtrar sem internet

- **Dado** o aparelho offline com a coleção sincronizada
- **Quando** o usuário filtra por tipo, cor, custo e raridade
- **Então** vê as mesmas cartas que veria com internet

### Requirement: Resultado mostra o que o usuário já possui [MVP]

O sistema SHALL indicar nos resultados da busca global o que o usuário já
possui. WHEN ele já tem a carta, em qualquer edição, THEN a busca indica a quantidade em
coleção, somando todas as edições, e em quais decks ela está. SHALL mostrar cópias e decks apenas do
próprio usuário.

- **ID:** REQ-BUS-06
- **Rastreabilidade:** RN-BUS-06 · CA-BUS-04 · decisão do dono do projeto em 26/12/2026

#### Scenario: Carta já possuída na busca global

- **Dada** uma carta que o usuário possui em 2 cópias, uma delas em um deck
- **Quando** ela aparece na busca global
- **Então** o resultado mostra "2 na coleção · 1 em [nome do deck]"

#### Scenario: Cópias em edições diferentes

- **Dada** uma carta que o usuário possui em duas edições, com 1 e 2 cópias
- **Quando** ela aparece na busca global
- **Então** o resultado mostra 3 na coleção
