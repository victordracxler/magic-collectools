# Delta: scan (change scan-continuous)

## MODIFIED Requirements

### Requirement: Scan contínuo sem botão de captura [MVP]

O sistema SHALL identificar cartas em modo contínuo, sem botão de captura por
carta. WHEN o usuário mostra uma carta à câmera, THEN o ciclo é: identificação automática
→ feedback sonoro e visual → carta adicionada → aguardar a carta seguinte. Cada identificação
SHALL adicionar 1 cópia.

WHEN a mesma carta continua diante da câmera, THEN ela conta uma só vez. WHEN ela sai da moldura e
volta, THEN conta de novo. WHEN uma carta diferente é posta por cima, THEN ela conta sem que a anterior
precise sair. WHEN uma cópia igual é posta por cima sem a moldura ficar vazia, THEN ela não conta sozinha.
O sistema SHALL oferecer somar mais uma cópia da última carta com um toque.

- **ID:** REQ-SCA-01
- **Rastreabilidade:** HU-SCA-01 · RN-SCA-01 · CA-SCA-01 · decisões do dono do projeto em 26 e 27/12/2026

#### Scenario: Pilha de cartas em sequência

- **Dada** uma sessão de scan aberta
- **Quando** o usuário mostra 10 cartas em sequência sem tocar na tela
- **Então** as 10 são identificadas e adicionadas, cada uma com feedback sonoro e visual

#### Scenario: Carta parada diante da câmera

- **Dada** uma carta já identificada, que continua na moldura
- **Quando** o usuário a deixa ali por alguns segundos
- **Então** só 1 cópia é adicionada

#### Scenario: Duas cópias iguais em seguida

- **Dado** um usuário com 2 cópias iguais de uma carta
- **Quando** ele mostra a primeira, a retira e mostra a segunda
- **Então** 2 cópias são adicionadas

#### Scenario: Cópia igual posta por cima

- **Dada** uma carta já identificada, que continua na moldura
- **Quando** o usuário põe outra cópia igual por cima e toca em "+1"
- **Então** 2 cópias são adicionadas, a segunda pelo toque

### Requirement: Foto da câmera processada só em memória e descartada [MVP]

O sistema SHALL processar a imagem capturada pela câmera apenas em memória, no próprio
aparelho, e descartá-la em seguida. A imagem SHALL NOT ser enviada ao servidor: só o texto lido
nela. WHEN qualquer sessão de scan termina, THEN nenhuma foto de câmera existe no armazenamento do
sistema — no banco, no disco ou em backup.

- **ID:** REQ-SCA-03
- **Rastreabilidade:** RN-SCA-03 · CA-SCA-02 · decisão do dono do projeto em 26/12/2026

#### Scenario: Auditoria pós-scan

- **Dada** uma sessão de scan concluída
- **Quando** o armazenamento é inspecionado
- **Então** só há referências às imagens oficiais das cartas

#### Scenario: Só o texto sai do aparelho

- **Dada** uma sessão de scan aberta
- **Quando** o app identifica uma carta
- **Então** o que ele envia ao servidor é o texto lido, sem nenhuma imagem

### Requirement: Destino e atributos padrão do lote antes ou durante a sessão [MVP]

O sistema SHALL permitir definir, antes ou durante a sessão de scan, o destino
(só coleção, ou coleção + deck específico) e os atributos padrão do lote (foil, condição,
idioma, local de guarda), aplicados a cada carta identificada. WHEN o usuário os muda durante a
sessão, THEN a mudança vale para as cartas seguintes.

O idioma do lote SHALL começar em "Automático", que registra o idioma lido na carta. WHEN não for
possível saber o idioma, THEN o sistema registra inglês, a não ser que o nome lido não exista em inglês.

WHEN o destino é um deck que já tem a carta como de fora da coleção (REQ-DEC-16), THEN a cópia escaneada
ocupa o lugar dela, na mesma parte e, se for o caso, como comandante. Sem isso, ela entra entre as
principais.

- **ID:** REQ-SCA-05
- **Rastreabilidade:** HU-SCA-03 · RN-SCA-05 · REQ-DEC-16 · decisões do dono do projeto em 26/12/2026

#### Scenario: Scan direto para um deck

- **Dada** uma sessão de scan com destino em um deck específico
- **Quando** o usuário mostra cartas à câmera
- **Então** cada carta identificada entra na coleção e no deck indicado

#### Scenario: Idioma automático

- **Dado** um lote com o idioma em "Automático"
- **Quando** o usuário mostra uma carta em português e depois uma em inglês
- **Então** cada cópia é registrada no seu idioma

#### Scenario: Idioma em dúvida

- **Dado** um lote em "Automático" e uma carta cujo nome é igual em português e em inglês
- **Quando** o app não consegue ler o idioma no rodapé
- **Então** a cópia é registrada em inglês

#### Scenario: Deck que já esperava a carta

- **Dado** um deck com 1 Sol Ring de fora da coleção
- **Quando** o usuário escaneia um Sol Ring com destino a esse deck
- **Então** o deck continua com 1 Sol Ring, agora da coleção e sem a marca

### Requirement: Correção da identificação na hora [MVP]

O sistema SHALL permitir corrigir uma identificação incorreta na hora, trocando
a impressão (edição/foil) antes de confirmar. WHEN a correção é confirmada, THEN o item
errado não permanece na coleção.

WHEN a carta é reconhecida, mas a edição não fica clara, THEN o sistema adiciona a mais provável, sem
interromper o scan, e a marca com "Conferir edição". O usuário SHALL poder ver só as marcadas. WHEN ele
confirma ou corrige a edição, THEN a marca some.

- **ID:** REQ-SCA-07
- **Rastreabilidade:** HU-SCA-04 · RN-SCA-07 · CA-SCA-03 · decisão do dono do projeto em 26/12/2026

#### Scenario: Correção de edição

- **Dada** uma identificação errada
- **Quando** o usuário corrige a edição e confirma
- **Então** a coleção contém somente a impressão correta

#### Scenario: Edição em dúvida

- **Dada** uma carta com várias edições e o rodapé ilegível
- **Quando** o usuário a mostra à câmera
- **Então** a carta entra na edição mais provável, com "Conferir edição", e o scan continua

### Requirement: Desfazer o último lote de scan [MVP]

O sistema SHALL permitir desfazer o último lote de scan por completo, removendo
todos os itens adicionados naquela sessão, mesmo os que o usuário tenha editado depois. Cópias que já
existiam antes SHALL permanecer. A opção SHALL continuar disponível depois de fechar o app, até outro lote
começar. WHEN o lote foi para um deck, THEN o deck volta ao que era, inclusive as cartas de fora da coleção
que tinham dado lugar às escaneadas.

- **ID:** REQ-SCA-08
- **Rastreabilidade:** HU-SCA-04 · RN-SCA-08 · decisões do dono do projeto em 26/12/2026

#### Scenario: Desfazer lote

- **Dada** uma sessão de scan concluída
- **Quando** o usuário desfaz o último lote
- **Então** todos os itens adicionados naquela sessão são removidos

#### Scenario: Desfazer com cópias anteriores

- **Dado** um item que tinha 2 cópias e ganhou 1 no scan
- **Quando** o usuário desfaz o lote
- **Então** o item volta a ter 2 cópias

#### Scenario: Desfazer uma carta editada

- **Dada** uma carta do último lote que o usuário mudou de local
- **Quando** ele desfaz o lote
- **Então** a cópia escaneada também sai

### Requirement: Tecnologia de identificação a validar na change [MVP]

O sistema SHALL identificar a carta pelo texto impresso, lido no próprio aparelho: o nome diz
qual é a carta, e o rodapé, quando legível, a edição e o idioma. O texto SHALL ser comparado com a base
do Scryfall, tolerando pequenos erros de leitura. WHEN o texto não corresponde com segurança a nenhuma
carta, THEN nada é adicionado. Cartas em japonês, coreano, russo e chinês ficam fora do scan e entram pela
busca. As regras REQ-SCA-01..09, 11 e 12 valem com qualquer tecnologia, e a troca dela é registrada
em design.

- **ID:** REQ-SCA-10
- **Rastreabilidade:** RN-SCA-10 · decisão do dono do projeto em 26/12/2026

#### Scenario: Decisão técnica registrada

- **Dada** a change do scan
- **Quando** a tecnologia de identificação é escolhida
- **Então** a decisão está registrada no design da change, sem alterar as regras de comportamento

#### Scenario: Texto que não é de uma carta

- **Dada** uma sessão de scan aberta
- **Quando** a câmera mostra um texto que não é o nome de nenhuma carta
- **Então** nada é adicionado

## ADDED Requirements

### Requirement: Carta reconhecida mesmo fora da posição ideal [MVP]

O sistema SHALL reconhecer a carta que aparece inteira na câmera mesmo inclinada, mais perto ou mais longe que a moldura, sem exigir
que a pessoa a alinhe. WHEN as bordas da carta não puderem ser encontradas, THEN o sistema SHALL continuar tentando pela posição da
moldura. A regra vale para a carta com o nome para cima: deitada ou de cabeça para baixo, ela não precisa ser reconhecida.

- **ID:** REQ-SCA-11
- **Rastreabilidade:** HU-SCA-01 · RN-SCA-01 · RN-SCA-02 · CA-SCA-01 · decisão do dono do projeto em 27/12/2026

#### Scenario: Carta inclinada

- **Dada** uma sessão de scan aberta
- **Quando** o usuário mostra uma carta inteira, girada ou inclinada em relação à moldura
- **Então** a carta é identificada sem que ele precise alinhá-la

#### Scenario: Carta maior ou menor que a moldura

- **Dada** uma sessão de scan aberta
- **Quando** o usuário mostra uma carta inteira que passa da moldura ou não a preenche
- **Então** a carta é identificada, e a edição também, se o rodapé estiver legível

#### Scenario: Bordas que se confundem com o fundo

- **Dada** uma carta de borda preta sobre uma mesa preta, alinhada à moldura
- **Quando** o app não encontra as bordas da carta
- **Então** ele ainda lê o nome e o rodapé pela posição da moldura

#### Scenario: Carta ao lado da moldura

- **Dadas** uma carta na moldura e outra ao lado, na mesa
- **Quando** o app procura a carta
- **Então** só a da moldura é considerada

### Requirement: Falha de leitura não conta a carta de novo [MVP]

O sistema SHALL tratar uma leitura que falhou como falta de informação, e não como a saída da carta. WHEN a internet cai ou a carta fica
ilegível por um momento, e ela continua na moldura, THEN nenhuma cópia a mais é contada quando a leitura volta. A carta que sai da moldura e
volta continua contando de novo (REQ-SCA-01).

- **ID:** REQ-SCA-12
- **Rastreabilidade:** HU-SCA-01 · RN-SCA-01 · REQ-SCA-01 · decisão do dono do projeto em 27/12/2026

#### Scenario: Internet que cai e volta

- **Dada** uma carta já identificada, que continua na moldura
- **Quando** o servidor deixa de responder por alguns segundos e depois volta
- **Então** a carta continua contada uma só vez

#### Scenario: Reflexo que passa pela carta

- **Dada** uma carta já identificada, que continua na moldura
- **Quando** um reflexo impede a leitura do nome por alguns quadros
- **Então** a carta continua contada uma só vez

#### Scenario: Carta retirada e mostrada de novo

- **Dada** uma carta já identificada
- **Quando** o usuário a retira da moldura e mostra outra cópia igual
- **Então** a segunda cópia também conta
