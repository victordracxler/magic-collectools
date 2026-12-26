# Delta: collection (change global-search)

## MODIFIED Requirements

### Requirement: Registrar carta com todos os atributos [MVP]

O sistema SHALL permitir adicionar uma carta informando quantidade, edição,
acabamento, condição, idioma e onde ela está guardada. WHEN o usuário adiciona a carta, THEN o
item registra: carta (impressão), quantidade, acabamento (normal, foil ou foil etched), condição,
idioma e local de guarda. O cadastro pelo nome parte da busca (REQ-BUS-03). WHEN o usuário busca a
carta pelo nome, THEN o resultado mostra o nome só em português e em inglês; se o nome digitado for de outro idioma, a carta aparece só em inglês. Cada
resultado SHALL mostrar a imagem oficial da carta, quando houver. WHEN o usuário passa o mouse sobre a
imagem de um resultado, THEN ela aparece ampliada ao lado, até o mouse sair.

- **ID:** REQ-COL-01
- **Rastreabilidade:** HU-COL-01 · RN-COL-01 · decisão do dono do projeto em 26/12/2026

#### Scenario: Adicionar carta completa

- **Dado** um usuário que escolheu uma carta na busca
- **Quando** ele informa quantidade, edição, acabamento, condição, idioma e local de guarda
- **Então** o item é criado com todos esses atributos registrados

#### Scenario: Busca por nome em outro idioma

- **Dada** uma carta que existe em inglês, português e espanhol
- **Quando** o usuário digita o nome em espanhol na busca
- **Então** a carta aparece no resultado só com o nome em inglês

#### Scenario: Foto da carta no resultado da busca

- **Dadas** uma carta com imagem oficial e outra sem nenhuma imagem
- **Quando** o usuário busca cada uma pelo nome
- **Então** a primeira aparece com a foto, e a segunda continua no resultado, só com o nome

#### Scenario: Ampliar a foto com o mouse

- **Dado** um resultado da busca com foto
- **Quando** o usuário passa o mouse sobre a foto
- **Então** vê a carta ampliada ao lado, sem cobrir o nome dela, e a ampliação some quando o mouse sai
