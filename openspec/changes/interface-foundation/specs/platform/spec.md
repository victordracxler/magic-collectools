# Delta: platform (change interface-foundation)

## ADDED Requirements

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
