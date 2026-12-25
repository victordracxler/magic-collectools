# Spec: themes — Escolha do tema do app

## Purpose

Define como cada usuário escolhe e sincroniza a aparência do app, inclusive quando altera a preferência offline. As duas aparências em si são definidas na spec `interface` (REQ-IFC-05).

## Requirements

### Requirement: Dois temas globais disponíveis [MVP]

O sistema SHALL oferecer exatamente dois temas globais, que são as aparências de REQ-IFC-05: “Obsidiana & champanhe” (escuro) e “Galeria de colecionador” (claro). “Seguir o tema do sistema” é uma opção de preferência, não um terceiro tema. O seletor SHALL dizer qual tema é o claro e qual é o escuro, junto do nome de cada um. A escolha altera todas as telas com login e a consulta sem internet, sem depender apenas de diferenças de cor para comunicar informação.

- **ID:** REQ-THE-01
- **Rastreabilidade:** solicitação explícita do dono do produto em 22/12/2026; o PDF não define requisitos de tema.

#### Scenario: Aplicar o tema escuro

- **Dado** um usuário que escolheu “Obsidiana & champanhe” em um dispositivo no modo claro
- **Quando** abre uma tela do app ou a página offline
- **Então** a interface inteira usa o tema escuro

#### Scenario: Aplicar o tema claro

- **Dado** um usuário que escolheu “Galeria de colecionador” em um dispositivo no modo escuro
- **Quando** abre uma tela do app ou a página offline
- **Então** a interface inteira usa o tema claro

#### Scenario: Entender as opções do seletor

- **Dado** um usuário que não conhece os nomes dos temas
- **Quando** abre o seletor
- **Então** vê “Escuro: Obsidiana & champanhe”, “Claro: Galeria de colecionador” e “Seguir o tema do sistema”, com a opção atual marcada

### Requirement: Preferência do sistema e escolhas persistidas na conta [MVP]

O sistema SHALL seguir o dispositivo até a primeira escolha. O seletor SHALL oferecer os dois temas e “Seguir o tema do sistema” e persistir qualquer opção na conta para uso entre dispositivos. “Seguir o tema do sistema” acompanha a preferência local de cada dispositivo.

- **ID:** REQ-THE-02
- **Rastreabilidade:** solicitação explícita do dono do produto em 22/12/2026; o PDF não define requisitos de tema.

#### Scenario: Primeira visita sem preferência de conta

- **Dado** que a conta ainda não tem tema escolhido
- **Quando** o usuário abre o app em um dispositivo configurado para tema escuro
- **Então** o app usa “Obsidiana & champanhe”

#### Scenario: Preferência explícita acompanha a conta

- **Dado** que o usuário escolheu “Galeria de colecionador” em um dispositivo
- **Quando** entra com a mesma conta em outro dispositivo
- **Então** o app usa “Galeria de colecionador”, mesmo que o sistema desse dispositivo prefira o tema escuro

#### Scenario: Voltar a seguir o tema do sistema

- **Dado** que o usuário tinha escolhido um tema fixo
- **Quando** seleciona “Seguir o tema do sistema”
- **Então** essa opção é salva na conta e, nos dispositivos da conta, a aparência acompanha a preferência local de cada dispositivo

#### Scenario: Preferência isolada por conta

- **Dado** que duas contas usam o mesmo dispositivo
- **Quando** cada conta abre o app
- **Então** cada uma recebe apenas o tema associado à sua própria conta, ou a preferência do sistema se ainda não tiver escolhido um

#### Scenario: Página pública

- **Dado** que a conta tem um tema fixo salvo
- **Quando** o usuário abre uma página pública, como entrar ou criar conta
- **Então** a página segue a preferência do sistema, não o tema salvo da conta

### Requirement: Alterar tema offline e sincronizar a escolha [MVP]

O sistema SHALL aplicar imediatamente qualquer uma das três opções escolhida offline e manter a atualização pendente vinculada à conta que a fez. Ao voltar a conexão, SHALL sincronizar a preferência sem permitir que ela seja enviada como uma edição da coleção ou em nome de outra conta. WHEN outra conta entra no aparelho antes da sincronização, THEN a escolha pendente da conta anterior é descartada. WHEN o aparelho não tem conta, THEN a página offline não mostra o seletor.

- **ID:** REQ-THE-03
- **Rastreabilidade:** solicitação explícita do dono do produto em 22/12/2026; offline relacionado: PDF cap. 11, HU-PLA-03 · RN-PLA-04 · CA-PLA-01/02.

#### Scenario: Escolher um tema sem conexão

- **Dado** um usuário autenticado que está usando a página offline
- **Quando** escolhe “Obsidiana & champanhe” sem conexão
- **Então** o tema escuro é aplicado imediatamente e a atualização da preferência da própria conta fica pendente para sincronização

#### Scenario: Voltar ao tema do sistema sem conexão

- **Dado** um usuário autenticado que está usando a página offline
- **Quando** escolhe “Seguir o tema do sistema” sem conexão
- **Então** o tema do dispositivo é aplicado imediatamente e a opção fica pendente para sincronização na conta

#### Scenario: Sincronizar ao reconectar

- **Dado** uma preferência de tema pendente de sincronização
- **Quando** o dispositivo volta a ter conexão e a sessão da conta correspondente está válida
- **Então** a preferência é enviada à conta e deixa de estar pendente

#### Scenario: Outra conta entra antes da sincronização

- **Dado** uma escolha de tema pendente da conta A
- **Quando** a conta B entra no mesmo aparelho
- **Então** a escolha pendente é descartada e nenhuma das duas contas a recebe

#### Scenario: Aparelho sem conta

- **Dado** um aparelho em que ninguém entrou
- **Quando** a página offline é aberta
- **Então** ela segue o dispositivo e não mostra o seletor de tema

### Requirement: A escolha explícita mais recente prevalece entre dispositivos [MVP]

O sistema SHALL preservar a opção explícita escolhida mais recentemente pelo usuário, incluindo “Seguir o tema do sistema”, quando atualizações chegarem fora de ordem. Uma atualização offline mais antiga não pode substituir na conta uma opção escolhida depois. O relógio errado de um dispositivo SHALL NOT impedir que escolhas posteriores valham.

- **ID:** REQ-THE-04
- **Rastreabilidade:** decisão do dono do produto em 22/12/2026; o PDF não define requisitos de tema.

#### Scenario: Atualização offline antiga chega por último

- **Dado** que o dispositivo A guardou offline uma escolha de tema e, depois, o dispositivo B sincronizou uma escolha mais recente
- **Quando** a escolha antiga do dispositivo A chega ao servidor
- **Então** a conta mantém a escolha mais recente feita no dispositivo B

#### Scenario: Escolha mais recente sincronizada em outro dispositivo

- **Dado** que uma escolha mais recente foi sincronizada pela conta
- **Quando** outro dispositivo sincroniza uma escolha anterior
- **Então** esse dispositivo passa a aplicar a escolha mais recente da conta

#### Scenario: Escolha explícita posterior do sistema

- **Dado** que uma escolha offline de “Seguir o tema do sistema” foi feita antes de uma escolha fixa posterior em outro dispositivo
- **Quando** a escolha offline do sistema chega ao servidor depois da escolha fixa
- **Então** a conta mantém a escolha fixa mais recente

#### Scenario: Dispositivo com o relógio adiantado

- **Dado** um dispositivo com o relógio um ano adiantado, que já sincronizou uma escolha de tema
- **Quando** o usuário escolhe outro tema em um segundo dispositivo
- **Então** a conta passa a usar o tema do segundo dispositivo

### Requirement: Transição somente ao trocar de tema [MVP]

O sistema SHALL aplicar uma transição breve somente quando o usuário muda a opção de tema. SHALL NOT animar a navegação entre coleção, detalhe e comparação nesta change, e SHALL respeitar `prefers-reduced-motion`.

- **ID:** REQ-THE-05
- **Rastreabilidade:** decisão explícita do dono do produto em 22/12/2026; o PDF não define requisitos de tema.

#### Scenario: Transição ao trocar a opção

- **Dado** que o usuário está em uma tela do app
- **Quando** escolhe outro tema ou “Seguir o tema do sistema”
- **Então** a aparência muda com uma transição breve

#### Scenario: Navegação sem transição de tema

- **Dado** que a pessoa navega da coleção para o detalhe e depois para a comparação
- **Quando** essas telas são abertas
- **Então** a navegação não anima a troca entre telas como parte desta change

#### Scenario: Preferência por movimento reduzido

- **Dado** que o dispositivo está configurado para reduzir movimento
- **Quando** o usuário troca a opção de tema
- **Então** a mudança acontece sem transição animada
