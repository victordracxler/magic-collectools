# Spec: interface — Navegação, telas e aparência comuns

## Purpose

Definir o que é comum a todas as telas do app: a navegação no PC, a adaptação à largura da tela, os
estados vazio, de espera e de erro, a acessibilidade e as duas aparências. O que cada tela mostra
fica na spec da capacidade dela. Fonte: PDF cap. 11 (HU-PLA-01, HU-PLA-02) e cap. 15 (RN-NF-09), e
decisões do dono do projeto em 22/12/2026.

## Requirements

### Requirement: Navegação principal no PC [MVP]

O sistema SHALL mostrar, no topo de toda tela autenticada no PC, a navegação para Coleção, Decks,
Buscar, Comparar, Locais, Importar e exportar e Conta, nessa ordem, e indicar a área atual. WHEN uma
área ainda não tem tela no app, THEN ela não aparece na navegação. O scan não aparece no PC, porque é
do app instalado no celular (REQ-PLA-02).

- **ID:** REQ-IFC-01
- **Rastreabilidade:** HU-PLA-01 · RN-PLA-01 · CA-PLA-03 · decisão do dono do projeto em 22/12/2026

#### Scenario: Ir de uma área a outra no PC

- **Dado** um usuário na coleção, no PC
- **Quando** ele escolhe "Locais" na navegação
- **Então** vê a tela de locais, e a navegação indica "Locais" como a área atual

#### Scenario: Área que ainda não existe

- **Dado** um app em que a tela de decks ainda não foi entregue
- **Quando** o usuário abre qualquer tela autenticada
- **Então** a navegação não mostra "Decks" nem um item sem ação no lugar

### Requirement: Telas adaptadas à largura disponível [MVP]

O sistema SHALL manter todas as telas utilizáveis a partir de 360 px de largura, sem rolagem lateral da
página. WHEN a tela é larga, THEN o app usa o espaço para mostrar mais conteúdo ao mesmo tempo, e textos
corridos e formulários mantêm uma largura confortável de leitura. Nenhuma ação essencial SHALL existir
só em uma das larguras, exceto o scan.

- **ID:** REQ-IFC-02
- **Rastreabilidade:** HU-PLA-01 · HU-PLA-02 · RN-PLA-01 · RN-PLA-02

#### Scenario: Celular estreito

- **Dado** um celular com 360 px de largura
- **Quando** o usuário abre qualquer tela do app
- **Então** lê e usa todo o conteúdo sem rolar a página para o lado

#### Scenario: Tela larga no PC

- **Dado** um PC com 1.440 px de largura
- **Quando** o usuário abre a coleção
- **Então** o conteúdo usa a largura disponível, em vez de ficar em uma coluna estreita no centro

### Requirement: Estados vazio, de espera e de erro [MVP]

O sistema SHALL dizer, em toda tela que depende de dados, o que está acontecendo. WHEN não há nada para
mostrar, THEN a tela explica por quê e oferece o próximo passo, se houver um. WHEN uma ação demora, THEN
a tela indica a espera e não aceita a mesma ação duas vezes. WHEN algo falha, THEN a tela diz o que
falhou e como continuar, sem apresentar a falha como sucesso e sem apagar o que o usuário digitou.

- **ID:** REQ-IFC-03
- **Rastreabilidade:** decisão do dono do projeto em 22/12/2026

#### Scenario: Primeira visita à coleção

- **Dado** um usuário sem nenhuma carta
- **Quando** ele abre a coleção
- **Então** lê que ela está vazia e vê a ação de adicionar a primeira carta

#### Scenario: Falha ao salvar

- **Dado** um usuário que preencheu a edição de uma carta
- **Quando** a gravação falha
- **Então** vê o que falhou, e os valores preenchidos continuam na tela para tentar de novo

### Requirement: Interface acessível [MVP]

O sistema SHALL manter, nas duas aparências, contraste de pelo menos 4,5:1 nos textos e de 3:1 nos
contornos de controles e no foco. Toda ação SHALL funcionar por teclado, com o foco sempre visível, e
todo controle SHALL ter nome para leitores de tela e área de toque de pelo menos 44 por 44 px. Nenhuma
informação SHALL depender só da cor. WHEN o dispositivo pede menos movimento, THEN o app não anima
transições.

- **ID:** REQ-IFC-04
- **Rastreabilidade:** RN-NF-09 · decisão do dono do projeto em 22/12/2026

#### Scenario: Usar a coleção só com o teclado

- **Dado** um usuário na coleção, sem usar o mouse
- **Quando** ele navega com Tab e Enter até abrir uma carta e fechá-la
- **Então** vê onde está o foco a cada passo e volta à carta de onde saiu

#### Scenario: Seleção sem depender da cor

- **Dado** um usuário que não distingue bem as cores
- **Quando** ele olha a área atual da navegação ou o item selecionado
- **Então** a reconhece também por um contorno, um traço ou o peso do texto

#### Scenario: Movimento reduzido

- **Dado** um dispositivo configurado para reduzir movimento
- **Quando** o usuário abre e fecha janelas
- **Então** elas aparecem e somem sem animação

### Requirement: Aparência clara e escura conforme o dispositivo [MVP]

O sistema SHALL ter duas aparências, “Obsidiana & champanhe” (escura) e “Galeria de colecionador”
(clara), com o mesmo conteúdo e as mesmas ações, e usar a que corresponde à preferência do dispositivo.
WHEN a conta escolheu um tema fixo (REQ-THE-02), THEN ele vence a preferência do dispositivo nas telas com
login e na consulta sem internet.
As imagens oficiais das cartas SHALL aparecer iguais nas duas, sem filtro de cor. A cor de destaque
SHALL ficar restrita a foco, seleção e ação principal.

- **ID:** REQ-IFC-05
- **Rastreabilidade:** decisão do dono do projeto em 22/12/2026

#### Scenario: Dispositivo no modo escuro

- **Dado** um dispositivo configurado para o modo escuro e uma conta sem tema fixo escolhido
- **Quando** o usuário abre qualquer tela do app, inclusive a de consulta sem internet
- **Então** a tela inteira usa “Obsidiana & champanhe”

#### Scenario: Dispositivo no modo claro

- **Dado** um dispositivo configurado para o modo claro e uma conta sem tema fixo escolhido
- **Quando** o usuário abre a mesma tela
- **Então** a tela inteira usa “Galeria de colecionador”, com o mesmo conteúdo e as mesmas ações

#### Scenario: Tema fixo diferente do dispositivo

- **Dado** um dispositivo no modo claro e uma conta que escolheu “Obsidiana & champanhe”
- **Quando** o usuário abre a coleção e, depois, a página de entrar
- **Então** a coleção usa “Obsidiana & champanhe”, e a página pública segue o dispositivo
