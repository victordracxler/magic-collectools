# Delta: home (change home-page)

## Purpose

Definir o que a página inicial mostra a quem não entrou na conta: o que o app faz, como começar e um
exemplo da coleção em forma de fichário. Fonte: decisão do dono do projeto em 23/12/2026; o PDF não
descreve esta página.

## ADDED Requirements

### Requirement: Página inicial apresenta o app e leva à conta [MVP]

O sistema SHALL mostrar, a quem não entrou na conta, o que o app faz e as ações de criar conta e de entrar,
visíveis sem rolar a página no PC e no celular. O texto SHALL citar só o que já está disponível no app.
WHEN quem já entrou abre a página inicial, THEN o sistema o leva à coleção.

- **ID:** REQ-HOM-01
- **Rastreabilidade:** HU-AUT-01 · HU-PLA-01 · HU-PLA-02 · decisão do dono do projeto em 23/12/2026

#### Scenario: Primeira visita no celular

- **Dado** um visitante sem conta, em um celular com 360 por 640 px de tela
- **Quando** ele abre a página inicial
- **Então** vê, sem rolar, o que o app faz, "Criar conta" e "Entrar"

#### Scenario: Recurso que ainda não existe

- **Dado** um app em que a tela de decks ainda não foi entregue
- **Quando** o visitante lê a página inicial
- **Então** o texto não promete organizar decks

#### Scenario: Usuário que já entrou

- **Dado** um usuário com sessão ativa
- **Quando** ele abre a página inicial
- **Então** vê a coleção dele

### Requirement: Folha de fichário como exemplo [MVP]

O sistema SHALL mostrar na página inicial uma folha com nove bolsos, em três colunas: oito cartas inteiras,
com a imagem oficial, e o último bolso vazio, com um convite. A folha é só ilustração: não tem ações, e
leitores de tela a ignoram.

- **ID:** REQ-HOM-02
- **Rastreabilidade:** RN-COL-07 · decisão do dono do projeto em 23/12/2026

#### Scenario: Folha no PC

- **Dado** um visitante em um PC com 1.440 por 900 px
- **Quando** ele abre a página inicial
- **Então** vê, ao lado do texto e sem rolar, a folha inteira, com oito cartas e um bolso vazio

#### Scenario: Folha no celular

- **Dado** um visitante em um celular com 360 px de largura
- **Quando** ele abre a página inicial
- **Então** vê a folha abaixo das ações, ainda em três colunas, sem rolagem lateral

#### Scenario: Leitor de tela

- **Dado** um visitante que usa leitor de tela
- **Quando** ele percorre a página inicial
- **Então** ouve o título, a apresentação e as duas ações, sem os nomes das cartas

### Requirement: Cartas da folha sorteadas a cada dia [MVP]

O sistema SHALL sortear as oito cartas uma vez por dia, no horário de Brasília, iguais para todos: quatro em
português e quatro em inglês, sem repetir carta, com exatamente um Sol Ring e exatamente uma carta de
Universes Beyond, em bolsos diferentes. Só entram cartas com imagem de alta qualidade. Fichas, terrenos
básicos e cartas que o Scryfall marca com aviso de conteúdo SHALL ficar fora.

- **ID:** REQ-HOM-05
- **Rastreabilidade:** RN-COL-07 · decisão do dono do projeto em 23/12/2026

#### Scenario: Composição da folha

- **Dado** uma base de cartas completa
- **Quando** o visitante abre a página inicial em qualquer dia
- **Então** vê quatro cartas em português e quatro em inglês, entre elas um Sol Ring e uma de Universes Beyond

#### Scenario: Mesmo dia

- **Dado** dois visitantes no mesmo dia, em aparelhos diferentes
- **Quando** cada um abre a página inicial, mesmo depois de o app reiniciar
- **Então** os dois veem as mesmas cartas, na mesma ordem

#### Scenario: Dia seguinte

- **Dado** a folha vista por um visitante hoje
- **Quando** ele volta depois da meia-noite, no horário de Brasília
- **Então** vê um novo sorteio, que segue as mesmas regras

#### Scenario: Carta com aviso de conteúdo

- **Dado** uma carta que o Scryfall marca com aviso de conteúdo
- **Quando** as cartas do dia são sorteadas
- **Então** ela não aparece na folha

### Requirement: Página inicial funciona sem as cartas [MVP]

O sistema SHALL manter o texto e as ações da página inicial quando faltarem cartas ou imagens. WHEN a base
não tem cartas bastantes para alguma parte do sorteio, THEN a folha mostra só as que houver. WHEN não há
nenhuma ou a base não responde, THEN a folha não aparece. WHEN uma imagem não abre, THEN o bolso mostra o nome da carta.

- **ID:** REQ-HOM-03
- **Rastreabilidade:** decisão do dono do projeto em 23/12/2026

#### Scenario: Instalação nova, com a base de cartas vazia

- **Dado** um app recém-instalado, que ainda não carregou as cartas
- **Quando** o visitante abre a página inicial
- **Então** vê o texto e as ações, sem folha, sem bolsos vazios e sem mensagem de erro

#### Scenario: Imagem que não abre

- **Dado** uma carta da folha cuja imagem não abre
- **Quando** o visitante vê a página inicial
- **Então** o bolso mostra o nome da carta, e as outras aparecem normalmente

### Requirement: Página inicial não mostra dados de contas [MVP]

O sistema SHALL usar na página inicial apenas o sorteio do dia, feito sobre a base geral de cartas, e nunca itens,
quantidades, locais, decks ou nomes de nenhuma conta.

- **ID:** REQ-HOM-04
- **Rastreabilidade:** RN-COL-08 · decisão do dono do projeto em 23/12/2026

#### Scenario: App com coleções cadastradas

- **Dado** um app em que há contas com cartas na coleção
- **Quando** um visitante abre a página inicial
- **Então** vê o sorteio do dia, que não muda com o que as contas possuem
