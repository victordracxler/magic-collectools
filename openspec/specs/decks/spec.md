# Spec: decks — Decks e alocação de cartas

## Purpose

Definir a criação de decks de diversos formatos (com comandante em Commander), a alocação de
cartas por quantidade e a visão de em quais decks cada carta está. A regra central: alocação
com **aviso e sem bloqueio** — não reutilizar a mesma carta física entre decks é hábito
pessoal do Victor, **não** é restrição do app. Fonte: PDF cap. 6 (HU-DEC-01..04,
RN-DEC-01..08, CA-DEC-01..03) e cap. 14.4 (RN-FUT-09..10, cartas faltando).

## Requirements

### Requirement: Criar deck com nome e formato [MVP]

O sistema SHALL permitir criar um deck informando nome e formato. O formato SHALL ser escolhido entre Commander,
Standard, Pioneer, Modern, Legacy, Vintage e Pauper ou, em "Outro", escrito pelo usuário. WHEN o deck é criado, THEN o
formato é um atributo do deck, não uma suposição do sistema. WHEN o usuário já tem um deck com o mesmo nome, sem
diferenciar maiúsculas nem acentos, THEN o sistema recusa o nome e pede outro.

- **ID:** REQ-DEC-01
- **Rastreabilidade:** HU-DEC-01 · RN-DEC-01 · decisões do dono do projeto em 25/12/2026

#### Scenario: Criar deck de formato informado

- **Dado** um usuário criando um deck
- **Quando** ele informa nome e formato
- **Então** o deck é criado com o formato especificado

#### Scenario: Formato fora da lista

- **Dado** um usuário criando um deck de um formato que não está na lista
- **Quando** ele escolhe "Outro" e escreve "Premodern"
- **Então** o deck é criado e mostra "Premodern" como formato

#### Scenario: Nome já usado

- **Dado** um usuário com um deck chamado "Dragões"
- **Quando** ele tenta criar outro chamado "dragoes"
- **Então** o sistema avisa que o nome já existe, e nenhum deck é criado

### Requirement: Designar comandante em decks Commander [MVP]

O sistema SHALL permitir designar até duas cartas do deck como comandantes em decks de formato Commander, para cobrir as
regras do jogo que admitem dois. WHEN um comandante é designado, THEN a designação é visível no detalhe do deck. WHEN o
deck já tem dois, THEN o sistema pede que o usuário retire um antes de designar outro. O sistema SHALL NOT conferir se a
carta ou a dupla é válida pelas regras do jogo.

- **ID:** REQ-DEC-02
- **Rastreabilidade:** HU-DEC-02 · RN-DEC-02 · CA-DEC-02 · decisão do dono do projeto em 25/12/2026

#### Scenario: Designar comandante

- **Dado** um deck Commander recém-criado
- **Quando** o usuário designa o comandante a partir das cartas do deck
- **Então** o detalhe do deck passa a exibir essa carta como comandante

#### Scenario: Dois comandantes

- **Dado** um deck Commander com um comandante
- **Quando** o usuário designa uma segunda carta
- **Então** o detalhe do deck exibe as duas como comandantes

#### Scenario: Terceiro comandante

- **Dado** um deck Commander com dois comandantes
- **Quando** o usuário tenta designar uma terceira carta
- **Então** o sistema explica que é preciso retirar um, e os dois atuais não mudam

#### Scenario: Deck de outro formato

- **Dado** um deck Modern
- **Quando** o usuário abre uma carta dele
- **Então** não há opção de designar comandante

### Requirement: Alocação por quantidade, com aviso e sem bloqueio [MVP]

O sistema SHALL permitir alocar cartas a decks por quantidade. WHEN a mesma
carta é adicionada a decks diferentes mesmo quando o usuário só tem 1 cópia — ou nenhuma
cópia livre — dela, THEN a alocação é permitida; a soma alocada pode, portanto, superar a
quantidade possuída.

- **ID:** REQ-DEC-03
- **Rastreabilidade:** HU-DEC-03 · RN-DEC-03

#### Scenario: Mesma carta em dois decks com 1 cópia

- **Dado** um item com apenas 1 cópia, já presente em um deck
- **Quando** o usuário adiciona a mesma carta a um segundo deck
- **Então** o sistema mostra um aviso nomeando o primeiro deck e, mesmo assim, grava a carta no segundo deck

### Requirement: Aviso de alocação mostra posses, alocações e os outros decks [MVP]

O sistema SHALL exibir um aviso ao adicionar a um deck uma carta sem cópias
livres, mostrando quanto o usuário possui, quanto já está alocado e em qual(is) outro(s)
deck(s) essa carta já está presente. WHEN o aviso é exibido, THEN a alocação é concluída
e o usuário continua gerenciando os decks normalmente.

- **ID:** REQ-DEC-04
- **Rastreabilidade:** RN-DEC-04 · CA-DEC-01

#### Scenario: Aviso com o nome do outro deck

- **Dado** um item com apenas 1 cópia, já presente em um deck
- **Quando** o usuário adiciona a mesma carta a um segundo deck
- **Então** o sistema mostra um aviso nomeando o primeiro deck e, mesmo assim, grava a carta no segundo deck

### Requirement: Não reutilizar carta física entre decks não é regra do sistema [MVP]

O sistema SHALL NOT impedir, por motivo de reutilização da mesma carta física,
que a mesma carta esteja em vários decks ao mesmo tempo. Não reutilizar a mesma carta
física entre decks é um hábito pessoal do dono do produto, não uma regra do sistema.

- **ID:** REQ-DEC-05
- **Rastreabilidade:** RN-DEC-05

#### Scenario: Hábito pessoal não vira bloqueio

- **Dada** uma carta já presente em um deck
- **Quando** o usuário a adiciona a outro deck
- **Então** o sistema não impede a alocação por esse motivo

### Requirement: Ver em quais decks uma carta está [MVP]

O sistema SHALL mostrar, a partir de uma carta, em quais decks ela está, com as
quantidades em cada um. WHEN o usuário abre uma carta presente em dois decks, THEN ele vê
os dois decks listados com as quantidades em cada um.

- **ID:** REQ-DEC-06
- **Rastreabilidade:** HU-DEC-04 · CA-DEC-03

#### Scenario: Carta em dois decks

- **Dada** uma carta presente em dois decks
- **Quando** o usuário abre a carta
- **Então** vê os dois decks listados com as quantidades em cada um

### Requirement: Valor total estimado de cada deck [MVP]

O sistema SHALL exibir em cada deck seu valor total estimado, calculado pelos
preços atuais das cartas alocadas (ver spec `pricing`).

- **ID:** REQ-DEC-07
- **Rastreabilidade:** RN-DEC-06

#### Scenario: Total do deck

- **Dado** um deck com cartas alocadas e preços atuais
- **Quando** o usuário abre o detalhe do deck
- **Então** vê o valor total estimado do deck

### Requirement: Decks privados por padrão; excluir deck desaloca sem excluir itens [MVP]

O sistema SHALL manter decks privados por padrão e liberados para amigos
individualmente, deck a deck (ver spec `friends-privacy`). WHEN um deck é excluído, THEN
suas cartas são desalocadas — voltam a estar apenas na coleção, no local de guarda
registrado — sem excluir os itens da coleção.

- **ID:** REQ-DEC-08
- **Rastreabilidade:** RN-DEC-07 · RN-DEC-08

#### Scenario: Excluir deck preserva a coleção

- **Dado** um deck com cartas alocadas
- **Quando** o usuário exclui o deck
- **Então** as cartas voltam a estar apenas na coleção e nenhum item é excluído

### Requirement: Cartas faltando para completar um deck [Pós-MVP]

O sistema SHALL comparar uma lista de deck desejada com a coleção e mostrar o
que falta, carta a carta, considerando, como informação, as cópias já presentes em outros
decks — sem que isso bloqueie montar ou gerenciar o deck desejado. WHEN o usuário quiser,
THEN a visão de faltantes pode alimentar a wishlist (ver spec `wishlist`).

- **ID:** REQ-DEC-09
- **Rastreabilidade:** RN-FUT-09 · RN-FUT-10

#### Scenario: Visão de faltantes sem bloqueio

- **Dada** uma lista de deck desejada
- **Quando** o usuário abre a visão de cartas faltando
- **Então** vê o que falta, carta a carta, e continua podendo montar e gerenciar o deck

### Requirement: Separar o sideboard das cartas principais [MVP]

O sistema SHALL permitir, em decks de qualquer formato, manter cada carta entre as principais ou no sideboard, mover
cópias de um para o outro e mostrar a contagem de cada um em separado. A mesma carta pode estar nos dois. Cópias no
sideboard SHALL contar como alocadas ao deck em REQ-DEC-03, REQ-DEC-04 e REQ-DEC-06. Um comandante fica sempre entre as
principais.

- **ID:** REQ-DEC-10
- **Rastreabilidade:** decisão do dono do projeto em 25/12/2026

#### Scenario: Mover para o sideboard

- **Dado** um deck com 4 cópias de uma carta entre as principais
- **Quando** o usuário move 1 para o sideboard
- **Então** o deck mostra 3 nas principais e 1 no sideboard, e o total alocado continua 4

#### Scenario: Sideboard ocupa a cópia

- **Dado** um item com 1 cópia, no sideboard de um deck
- **Quando** o usuário o adiciona a outro deck
- **Então** o aviso nomeia o primeiro deck, e a carta é gravada no segundo

#### Scenario: Comandante vai para o sideboard

- **Dado** um deck Commander com um comandante
- **Quando** o usuário move essa carta para o sideboard
- **Então** ela deixa de ser comandante

### Requirement: Editar o deck e suas cartas [MVP]

O sistema SHALL permitir mudar o nome e o formato de um deck, com as regras de REQ-DEC-01, e mudar a quantidade de uma
carta ou retirá-la do deck, sem alterar a coleção. WHEN aumentar a quantidade deixa mais cópias alocadas do que
possuídas, THEN vale o aviso de REQ-DEC-04, sem bloqueio. WHEN um deck deixa de ser Commander, THEN suas cartas
continuam nele e nenhuma é mais comandante.

- **ID:** REQ-DEC-11
- **Rastreabilidade:** HU-DEC-03 · RN-DEC-03 · RN-DEC-04 · decisão do dono do projeto em 25/12/2026

#### Scenario: Retirar carta do deck

- **Dada** uma carta com 2 cópias na coleção e 1 em um deck
- **Quando** o usuário a retira do deck
- **Então** ela sai do deck, e a coleção continua com 2 cópias

#### Scenario: Trocar o formato de um deck Commander

- **Dado** um deck Commander com comandante
- **Quando** o usuário muda o formato para Legacy
- **Então** as cartas continuam no deck, e nenhuma aparece como comandante

### Requirement: Ver as cartas do deck por tipo ou em imagens [MVP]

O sistema SHALL abrir o deck em uma lista separada por tipo de carta, com a quantidade de cada grupo, e permitir trocar
para uma grade de imagens com os mesmos grupos, lembrando a escolha no aparelho. Os comandantes aparecem primeiro e o
sideboard, por último. Cada carta SHALL aparecer em um só grupo. O sistema SHALL mostrar um deck apenas ao seu dono.

- **ID:** REQ-DEC-12
- **Rastreabilidade:** HU-DEC-03 · RN-DEC-07 · decisão do dono do projeto em 25/12/2026

#### Scenario: Lista por tipo

- **Dado** um deck com 2 criaturas diferentes, de 1 cópia cada, e 10 cópias de um terreno
- **Quando** o usuário o abre pela primeira vez
- **Então** vê uma lista com "Criaturas", 2, e "Terrenos", 10

#### Scenario: Trocar para imagens

- **Dado** um deck aberto em lista
- **Quando** o usuário escolhe a grade e abre o deck de novo
- **Então** vê as imagens das cartas, nos mesmos grupos

#### Scenario: Deck de outra conta

- **Dado** um usuário com o endereço do deck de outra pessoa
- **Quando** ele abre esse endereço
- **Então** vê a mesma resposta de um deck que não existe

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

### Requirement: Mostrar se o deck segue o formato, sem bloquear [MVP]

O sistema SHALL mostrar, na lista de decks e no detalhe de cada um, a etiqueta "Ilegal" quando o deck infringe uma regra
do formato e "Incompleto" quando só faltam cartas ou comandante. O detalhe SHALL listar cada motivo, com as cartas
envolvidas, e marcar cada uma dessas cartas na lista e na grade com o motivo dela, em texto. WHEN os dois casos ocorrem
juntos, THEN a etiqueta é "Ilegal", e os motivos dos dois aparecem. A situação
SHALL NOT impedir nenhuma alteração no deck. Um deck de formato escrito em "Outro" não é conferido e não tem etiqueta.

- **ID:** REQ-DEC-14
- **Rastreabilidade:** HU-DEC-02 · decisões do dono do projeto em 25/12/2026

#### Scenario: Deck em montagem

- **Dado** um deck Commander com comandante e 62 cartas, todas permitidas
- **Quando** o usuário o abre
- **Então** vê "Incompleto" e que faltam 38 cartas para as 100

#### Scenario: Deck com cartas demais

- **Dado** um deck Commander com 100 cartas
- **Quando** o usuário adiciona mais uma
- **Então** a carta é gravada, e o deck passa a mostrar "Ilegal", com o motivo de ter 101 cartas

#### Scenario: Corrigir o deck

- **Dado** um deck Commander com 101 cartas e sem outro problema
- **Quando** o usuário retira uma carta que não é o comandante
- **Então** a etiqueta e o motivo desaparecem

#### Scenario: Carta com problema marcada

- **Dado** um deck Legacy com uma carta banida e outras permitidas
- **Quando** o usuário o vê em lista ou em grade
- **Então** só a banida está marcada, com "Banida", e o motivo continua no alto do deck

#### Scenario: Formato sem regras conhecidas

- **Dado** um deck de formato "Premodern", escrito em "Outro"
- **Quando** o usuário o abre
- **Então** não vê etiqueta, e o app diz que as regras desse formato não são conferidas

### Requirement: Regras conferidas em cada formato [MVP]

O sistema SHALL conferir as regras da tabela, contando juntas todas as edições e idiomas de uma mesma carta.

| Regra | Commander | Standard, Pioneer, Modern, Legacy, Vintage e Pauper |
|---|---|---|
| Cartas principais | exatamente 100, com os comandantes | no mínimo 60 |
| Sideboard | não usado: não conta nem é conferido | até 15 |
| Cópias da mesma carta | 1 | 4, somando principais e sideboard |
| Comandante | pelo menos um | não se aplica |
| Cores | só as da identidade dos comandantes | não se aplica |
| Cartas permitidas | nenhuma banida nem fora do formato | igual; em Vintage, só 1 cópia de cada restrita |

Terrenos básicos SHALL poder se repetir sem limite; terrenos não básicos seguem o limite comum. WHEN o texto da carta traz
um limite próprio, THEN vale o dela. Cartas banidas, restritas e identidades de cor vêm do Scryfall, com a data dos dados
visível. WHEN esses dados ainda não foram carregados, THEN o sistema diz que essas regras não foram conferidas, em vez de
tratar o deck como correto.

- **ID:** REQ-DEC-15
- **Rastreabilidade:** HU-DEC-02 · decisões do dono do projeto em 25/12/2026

#### Scenario: Terreno básico repetido

- **Dado** um deck Commander com 30 cópias de Forest
- **Quando** o app confere o deck
- **Então** a repetição não é apontada

#### Scenario: Terreno não básico repetido

- **Dado** um deck Commander com 2 cópias de Command Tower, de edições diferentes
- **Quando** o app confere o deck
- **Então** ele aparece como "Ilegal", com Command Tower entre as repetidas

#### Scenario: Limite escrito na carta

- **Dado** um deck Commander com 20 cópias de Relentless Rats e 10 de Nazgûl
- **Quando** o app confere o deck
- **Então** só Nazgûl é apontada, porque o texto dela permite até nove

#### Scenario: Limite somado com o sideboard

- **Dado** um deck Modern com 3 cópias de uma carta nas principais e 2 no sideboard
- **Quando** o app confere o deck
- **Então** ele aparece como "Ilegal", com 5 cópias de uma carta que só permite 4

#### Scenario: Carta banida

- **Dado** um deck Commander com uma carta banida no formato
- **Quando** o app confere o deck
- **Então** ele aparece como "Ilegal", com o nome da carta banida

#### Scenario: Carta fora das cores

- **Dado** um deck Commander com dois comandantes, um verde e um azul
- **Quando** o usuário adiciona uma carta vermelha e uma verde e azul
- **Então** só a vermelha é apontada como fora das cores

#### Scenario: Dados ainda não carregados

- **Dado** um app recém-atualizado, com a base de cartas ainda em recarga
- **Quando** o usuário abre um deck
- **Então** vê que cartas permitidas e cores ainda não foram conferidas

### Requirement: Cartas do deck fora da coleção [MVP]

O sistema SHALL permitir que um deck tenha cartas que não estão na coleção, sem criar itens nela. Elas SHALL valer como as
outras nas contagens, nas regras do formato, no sideboard e na escolha do comandante. A edição SHALL ser a mais nova com
imagem, em inglês; se a carta não existe em inglês, em outro idioma.

O deck SHALL marcar essas cartas com "Fora da coleção", na lista e na grade, e dizer no alto quantas são. Terrenos básicos não
recebem a marca nem entram nessa conta. A marca SHALL ser diferente da de carta com problema no formato e SHALL NOT impedir
nada.

WHEN o usuário cadastra cópias da carta, aumenta a quantidade delas ou adiciona a um deck uma carta de que tem cópias livres,
THEN o sistema usa sozinho as cópias livres no lugar das de fora, em qualquer edição, sem passar das que existem. As que
faltarem continuam de fora.

Ao adicionar uma carta de fora, o sistema SHALL oferecer cadastrá-la também na coleção, com essa opção desligada no começo.
WHEN o usuário a liga, THEN informa edição, acabamento, idioma, condição e local, como em qualquer cadastro, e a carta entra
na coleção e no deck na mesma gravação, com a mesma quantidade.

- **ID:** REQ-DEC-16
- **Rastreabilidade:** HU-DEC-03 · decisões do dono do projeto em 25/12/2026

#### Scenario: Carta que não tenho

- **Dado** um usuário sem Sol Ring na coleção
- **Quando** ele adiciona Sol Ring a um deck
- **Então** a carta entra no deck em inglês, com "Fora da coleção", e a coleção continua sem ela

#### Scenario: Terreno básico

- **Dado** um usuário sem Forest na coleção
- **Quando** ele adiciona 30 Forest a um deck
- **Então** elas contam nas cartas do deck e não recebem a marca

#### Scenario: Fora da coleção e banida

- **Dado** um deck com uma carta banida que o usuário não tem
- **Quando** ele abre o deck
- **Então** vê as duas marcas na carta, distintas uma da outra

#### Scenario: Adicionar também à coleção

- **Dado** um usuário sem Sol Ring na coleção, adicionando 1 cópia dela a um deck
- **Quando** ele liga "Adicionar também à minha coleção", informa os dados da cópia e confirma
- **Então** a coleção passa a ter 1 Sol Ring, alocada a esse deck, e a carta não recebe a marca

#### Scenario: Falha ao cadastrar

- **Dado** um usuário que ligou "Adicionar também à minha coleção"
- **Quando** a gravação falha
- **Então** nem a coleção nem o deck mudam, e o app mantém o que ele preencheu

#### Scenario: Passei a ter a carta

- **Dado** um deck com 4 cópias de Lightning Bolt de fora da coleção
- **Quando** o usuário cadastra 3 cópias dela, de outra edição
- **Então** o deck passa a usar as 3, e só 1 continua com "Fora da coleção"

#### Scenario: Cópias já usadas em outro deck

- **Dado** um usuário com 1 Sol Ring, alocada ao deck "Elfos"
- **Quando** ele adiciona Sol Ring a outro deck, buscando em todas as cartas
- **Então** ela entra como carta de fora, e a cópia continua no "Elfos"
