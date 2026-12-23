# Delta: collection (change collection-management-ui)

## ADDED Requirements

### Requirement: Alterar em lote somente o local de guarda [Pós-MVP]

O sistema SHALL permitir selecionar vários itens da coleção e mudar o local de guarda de todos para uma mesma caixa ou pasta, ou deixá-los sem local. A edição em lote SHALL se limitar ao local: não oferece mudar quantidade, acabamento, condição ou idioma, nem remover itens. WHEN a mudança deixa itens idênticos, THEN eles se tornam um só, com quantidades e alocações somadas, e o usuário é avisado (REQ-COL-10); nenhuma cópia se perde. WHEN algum item ou o local de destino não puder ser usado, THEN nenhum item do lote muda. WHEN o usuário seleciona uma carta agrupada, THEN entram no
lote todos os itens dela que atendem aos filtros.

- **ID:** REQ-COL-13
- **Rastreabilidade:** RN-COL-02 · RN-COL-06 · decisão do dono do projeto em 22/12/2026 (acréscimo ao escopo,
  adiado para depois do MVP na mesma data)

#### Scenario: Mover itens selecionados para outra pasta

- **Dado** um usuário que selecionou vários itens da coleção
- **Quando** escolhe uma caixa ou pasta de destino e confirma
- **Então** todos os itens selecionados passam a usar esse local e os demais atributos permanecem iguais

#### Scenario: Deixar itens selecionados sem local

- **Dado** um usuário que selecionou vários itens guardados em caixas ou pastas
- **Quando** escolhe "Sem local" e confirma
- **Então** os itens continuam na coleção, sem local de guarda

#### Scenario: Itens que ficam idênticos ao mudar de local

- **Dados** três itens iguais em tudo, menos no local, com 1, 2 e 3 cópias
- **Quando** o usuário move os três para o mesmo local
- **Então** resta um item com 6 cópias e as alocações somadas, e o sistema avisa que os itens foram juntados

#### Scenario: Selecionar uma carta agrupada

- **Dada** a coleção agrupada e filtrada por português, com uma carta em duas edições em português e uma em inglês
- **Quando** o usuário seleciona essa carta e muda o local
- **Então** só os dois itens em português mudam de local, e a tela informa antes que são dois itens

#### Scenario: Edição em lote sem internet

- **Dado** o aparelho sem internet
- **Quando** o usuário tenta mudar o local de vários itens
- **Então** a ação está indisponível ou sinalizada como "requer conexão", conforme REQ-PLA-04

#### Scenario: Deck continua prioritário como local exibido

- **Dado** um item selecionado que está alocado a um deck
- **Quando** o usuário altera seu local de guarda em lote
- **Então** o detalhe continua exibindo o deck como local prioritário, conforme REQ-COL-06
