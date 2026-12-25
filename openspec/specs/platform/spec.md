# Spec: platform — Plataforma, PWA e modo offline

## Purpose

Definir os papéis do PC (navegador) e do celular (app instalado ou navegador), a estratégia
de PWA instalável no MVP, o APK Android depois do MVP e o modo offline — somente leitura
no MVP, com gerenciamento no app final.
Fonte: PDF cap. 11 (HU-PLA-01..04, RN-PLA-01..08, CA-PLA-01..03), cap. 14.5 (RN-FUT-13,
app nativo) e decisão do dono do produto em 21/12/2026: **PWA no MVP, APK depois**, com a
arquitetura preparada para o APK desde o início. Idioma: decisão de 21/12/2026, pt-BR como
principal e outros idiomas depois do MVP.

## Requirements

### Requirement: PC via navegador, com funcionalidade completa [MVP]

O sistema SHALL ser acessível no PC exclusivamente via navegador, com
funcionalidade completa de organização, busca, decks e preços. WHEN o usuário abre o app
no navegador do PC, THEN todas as tarefas de coleção, decks, busca, preços e
importação/exportação são executáveis sem instalar nada.

- **ID:** REQ-PLA-01
- **Rastreabilidade:** HU-PLA-01 · RN-PLA-01 · CA-PLA-03

#### Scenario: Organizar no PC sem instalar nada

- **Dado** um usuário no navegador do PC
- **Quando** ele organiza coleção e decks, busca cartas e confere preços
- **Então** todas as tarefas são executáveis sem instalar nada

### Requirement: Celular via app instalado ou navegador; scan completo é do app instalado [MVP]

O sistema SHALL ser acessível no celular via app instalado ou via navegador. WHEN
o acesso é pelo navegador do celular, THEN é aceito que ele não tenha todas as
funcionalidades do app instalado — em especial, o scan contínuo completo é do app
instalado.

- **ID:** REQ-PLA-02
- **Rastreabilidade:** HU-PLA-02 · RN-PLA-02

#### Scenario: App instalado no celular

- **Dado** um usuário com o app instalado no celular
- **Quando** ele escaneia e consulta a coleção fora de casa, em lojas e eventos
- **Então** o scan contínuo completo funciona

### Requirement: Um único código como PWA instalável [MVP]

O sistema SHALL usar a estratégia de um único código como PWA instalável no
MVP, sem APK nesta fase. WHEN o MVP é instalado no Android, THEN a instalação é a do
PWA (ícone, tela cheia, câmera e offline), sem pacote APK. O APK Android é uma entrega
posterior ao MVP (REQ-PLA-09), preparada desde o início por REQ-PLA-10.

- **ID:** REQ-PLA-03
- **Rastreabilidade:** RN-PLA-03

#### Scenario: PWA como única base

- **Dado** o app em desenvolvimento
- **Quando** ele é instalado no celular
- **Então** funciona como PWA instalável, com o mesmo código do PC

### Requirement: Offline no MVP é somente leitura [MVP]

O sistema SHALL permitir, no MVP, offline somente leitura: visualizar a coleção,
ver as imagens das cartas e buscar na coleção, com as informações das cartas. A única
alteração permitida offline é escolher a preferência de tema conforme REQ-THE-03: ela
se aplica imediatamente neste dispositivo e fica pendente para sincronização. WHEN o
aparelho está offline no MVP, THEN os botões de edição da coleção estão indisponíveis ou
claramente sinalizados como "requer conexão", sem perda de dados ao tentar usá-los.
Gerenciar (criar, editar, alocar, escanear para a coleção) offline fica para o app final
(REQ-PLA-06).

- **ID:** REQ-PLA-04
- **Rastreabilidade:** HU-PLA-03 · RN-PLA-04 · CA-PLA-01 · CA-PLA-02 · decisão do dono do produto em 22/12/2026

#### Scenario: Coleção offline em modo avião

- **Dado** o aparelho em modo avião, com o app instalado
- **Quando** o usuário abre o app
- **Então** vê a coleção sincronizada, abre o detalhe de uma carta com sua imagem e a encontra pela busca na coleção

#### Scenario: Edição offline indisponível no MVP

- **Dado** o aparelho offline no MVP
- **Quando** o usuário tenta editar a coleção
- **Então** a edição está indisponível ou sinalizada como "requer conexão", sem perda de dados

#### Scenario: Alterar somente a preferência de tema offline

- **Dado** o usuário na página offline, sem conexão
- **Quando** escolhe um tema
- **Então** a escolha se aplica imediatamente e fica pendente para sincronização, sem alterar a coleção

### Requirement: Dados e imagens da coleção em cache local [MVP]

O sistema SHALL manter dados da coleção e imagens das cartas em cache local no
dispositivo. WHEN o aparelho está offline, THEN a imagem de uma carta da coleção não pode
depender de rede para ser exibida.

- **ID:** REQ-PLA-05
- **Rastreabilidade:** RN-PLA-05

#### Scenario: Imagem offline

- **Dada** uma carta da coleção com imagem em cache
- **Quando** o usuário abre seu detalhe offline
- **Então** a imagem é exibida sem rede

### Requirement: Gerenciamento offline com sincronização [Pós-MVP]

O sistema SHALL permitir, no app final, alterar a coleção offline, com
sincronização ao voltar a conexão. WHEN houver conflito de sincronização, THEN ele é
resolvido por regra explícita definida na change correspondente, sempre preservando o dado
mais recente do usuário e avisando em caso de conflito real.

- **ID:** REQ-PLA-06
- **Rastreabilidade:** HU-PLA-04 · RN-PLA-06

#### Scenario: Sincronização ao reconectar

- **Dada** uma alteração feita offline
- **Quando** a conexão volta
- **Então** a alteração é sincronizada, preservando o dado mais recente do usuário

### Requirement: Preços offline são do último cache [MVP]

O sistema SHALL exibir offline os preços do último cache, com data visível.
WHEN o aparelho está offline, THEN nenhum preço é buscado ou "estimado".

- **ID:** REQ-PLA-07
- **Rastreabilidade:** RN-PLA-07 · REQ-PRE-08

#### Scenario: Preço offline com data

- **Dado** o aparelho offline
- **Quando** o usuário vê o preço de uma carta
- **Então** vê o último preço em cache, com sua data

### Requirement: Câmera indisponível explica o motivo e oferece adição manual [MVP]

O sistema SHALL, se a câmera não estiver disponível ou a permissão for negada,
explicar o motivo e oferecer a adição manual pela busca, sem travar.

- **ID:** REQ-PLA-08
- **Rastreabilidade:** RN-PLA-08

#### Scenario: Permissão de câmera negada

- **Dada** a permissão de câmera negada
- **Quando** o usuário abre o scan
- **Então** o app explica o motivo e oferece a adição manual pela busca

### Requirement: APK Android depois do MVP [Pós-MVP]

O sistema SHALL gerar um APK Android instalável, em change própria
(`android-apk`), somente depois do MVP — não desde o início. WHEN o scan contínuo tiver
sido validado com cartas reais no Android do dono do produto, THEN o caminho preferencial
é empacotar o próprio PWA como TWA (Trusted Web Activity), reaproveitando o mesmo código.
WHEN essa validação mostrar que o scan exige recursos nativos (por exemplo, reconhecimento
no aparelho via ML Kit ou controle de câmera que o PWA não entrega), THEN o APK é gerado
com Capacitor, reaproveitando a interface web e somando plugins nativos. Em nenhum caso
se cria um app nativo separado, com outra base de código.

- **ID:** REQ-PLA-09
- **Rastreabilidade:** RN-FUT-13 · decisão do dono do produto em 21/12/2026

#### Scenario: APK via TWA após validação do scan

- **Dado** o MVP validado, com o scan contínuo funcionando no Android do dono do produto
- **Quando** a change `android-apk` é executada
- **Então** um APK instalável é gerado empacotando o PWA como TWA, sem duplicar a base de código

#### Scenario: Scan exigindo recursos nativos

- **Dado** testes com cartas reais mostrando que o PWA não entrega o scan contínuo exigido em REQ-SCA-01
- **Quando** a change `android-apk` é executada
- **Então** o APK é gerado com Capacitor e plugins nativos, reaproveitando a interface web

### Requirement: Arquitetura preparada para o APK desde o MVP [MVP]

O sistema SHALL nascer preparado para o APK posterior, mesmo sem gerá-lo no
MVP: manifest completo com ícones instaláveis, service worker e offline bem feitos,
acesso somente por HTTPS e uma única camada de abstração para câmera e scan, em vez de
chamadas de câmera espalhadas pelo código. WHEN a change `scan-continuous` for executada,
THEN o scan é testado cedo, com cartas reais, no Android do dono do produto, para decidir
entre TWA e Capacitor com evidência.

- **ID:** REQ-PLA-10
- **Rastreabilidade:** decisão do dono do produto em 21/12/2026

#### Scenario: Preparação sem APK no MVP

- **Dado** o MVP em desenvolvimento
- **Quando** o app é instalado no Android
- **Então** ele se instala como PWA completo, e nenhum APK é gerado nesta fase

### Requirement: Interface em pt-BR, preparada para outros idiomas [MVP]

O sistema SHALL ter o português do Brasil (pt-BR) como idioma principal da interface, dos
e-mails e das mensagens de erro, com todos os textos em catálogo de tradução, fora dos
componentes. WHEN o usuário abre o app no MVP, THEN toda a interface aparece em pt-BR.

- **ID:** REQ-PLA-11
- **Rastreabilidade:** decisão do dono do produto em 21/12/2026

#### Scenario: Interface em pt-BR

- **Dado** um usuário no MVP
- **Quando** ele usa qualquer tela, mensagem de erro ou e-mail do app
- **Então** os textos do app estão em pt-BR

### Requirement: Outros idiomas da interface [Pós-MVP]

O sistema SHALL oferecer, depois do MVP e em change própria, opções de outros idiomas para a
interface, como inglês e espanhol. O pt-BR continua sendo o idioma principal. WHEN o usuário
escolhe outro idioma, THEN só a interface muda: o idioma registrado das cartas não é alterado.

- **ID:** REQ-PLA-12
- **Rastreabilidade:** decisão do dono do produto em 21/12/2026

#### Scenario: Troca de idioma da interface

- **Dado** um usuário com cartas em português na coleção
- **Quando** ele escolhe a interface em inglês
- **Então** a interface aparece em inglês e suas cartas continuam registradas em português

### Requirement: Navegação fixa no celular com acesso central ao scan [MVP]

Nas telas autenticadas em um celular, o sistema SHALL manter uma navegação fixa no rodapé com, nesta
ordem, Coleção, Decks, Scan, Buscar e Mais, com o scan sempre no centro e em destaque. "Mais" SHALL
reunir Comparar, Locais, Importar e exportar e Conta. WHEN uma área ainda não tem tela no app, THEN ela
não aparece. WHEN o scan ainda não está disponível no app, THEN tocar nele mostra um aviso e mantém o
usuário na mesma tela. A navegação SHALL NOT encobrir o conteúdo. No PC, ela não é exibida.

- **ID:** REQ-PLA-13
- **Rastreabilidade:** HU-PLA-02 · RN-PLA-02 · decisões do dono do projeto em 22/12/2026

#### Scenario: Scan em destaque na navegação móvel

- **Dado** um usuário em uma tela autenticada no celular
- **Quando** a página termina de carregar
- **Então** a navegação permanece fixa no rodapé e apresenta o scan no centro e em destaque

#### Scenario: Scan no centro com áreas faltando

- **Dado** um app em que Decks e Buscar ainda não têm tela
- **Quando** o usuário vê a navegação no celular
- **Então** esses itens não aparecem, e o scan continua no centro

#### Scenario: Áreas reunidas em "Mais"

- **Dado** um usuário no celular
- **Quando** ele toca em "Mais"
- **Então** vê as áreas que não estão na barra e já têm tela, e a conta, com a opção de sair

#### Scenario: Abrir o scan pela navegação móvel

- **Dado** um usuário vendo a navegação fixa no celular, com o scan já disponível no app
- **Quando** ele toca no acesso central ao scan
- **Então** o app abre a entrada da experiência de scan, cuja implementação pertence à change `scan-continuous`

#### Scenario: Scan ainda não disponível

- **Dado** um usuário vendo a navegação fixa no celular, antes de o scan existir no app
- **Quando** ele toca no acesso central ao scan
- **Então** vê um aviso de que o scan ainda não está disponível e continua na mesma tela

#### Scenario: Fim da página visível

- **Dado** um usuário no celular em uma tela longa
- **Quando** ele rola até o fim
- **Então** o último conteúdo aparece inteiro acima da navegação
