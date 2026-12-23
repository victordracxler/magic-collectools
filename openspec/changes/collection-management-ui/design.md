# Design: collection-management-ui

> **Status: aprovação do design inteiro pendente.** O dono do projeto aprovou o conceito de interface em 22/12/2026 e, no mesmo dia, escolheu a direção visual Fichário, a coleção abrindo em grade e o detalhe do celular com a arte ao fundo. Falta revisar este documento e responder P1 a P3; a P4 já está decidida. Até a aprovação ser registrada aqui, com a data, nada desta change é implementado.
>
> A edição em lote fica restrita ao local de guarda, conforme o escopo confirmado para esta change.

## Contexto

Ver `proposal.md` para a motivação e `specs/collection/spec.md` para os comportamentos desta change.

A `collection-core` já entregou a coleção em lista e grade, os filtros, o agrupamento de edições, a edição individual e a consulta sem internet, em `src/components/collection/`. O detalhe abre em uma janela (`ItemDialog`), e uma carta agrupada abre antes a janela das edições dela (`GroupDialog`). O conteúdo do detalhe, `ItemDetail`, já é separado da janela, para poder aparecer em outro lugar da página.

A `interface-foundation` vem antes e entrega os tokens de cor, a folha, o bolso, a página de até 1.440 px e a navegação, inclusive a barra do celular.

Rotas de API autenticadas usam `withUser()`. A coleção e os locais são privados e filtrados pela conta. O modelo já permite itens sem local e junta itens com atributos idênticos.

As telas de referência estão em [`docs/interface/`](../../../docs/interface/README.md).

## Objetivos e não objetivos

**Objetivos:**

- Consultar a coleção em lista ou grade sem perder o contexto da seleção.
- Chegar às cartas de uma caixa ou pasta com um toque.
- Expor detalhe rápido e completo com dados consistentes com as specs de coleção, preços e imagens.
- Permitir a edição individual existente e a seleção múltipla para alterar somente o local de guarda.

**Não objetivos:**

- Implementar CRUD de coleção, navegação, busca global, tela de decks, scan ou adaptador de preços.
- Retirar controles que já existem: agrupar edições, filtros, sentido da ordem e limpar filtros continuam.
- Alterar as regras dos itens, a privacidade, o formato offline ou o schema do banco.
- Incluir quantidade, acabamento, condição, idioma ou remoção na edição em lote.
- Redefinir a comparação de cartas, suportar cartas fora da coleção ou adicionar ação de deck à comparação.
- Copiar imagens, ícones, marca ou outros assets do Manabox.

## Decisões

### 1. A coleção abre em grade

**Escolha do dono do projeto em 22/12/2026:** quem nunca escolheu uma visão vê a grade, no PC, no celular e sem internet. O app continua lembrando a última escolha em cada aparelho, então quem já escolheu a lista continua nela. Troca a decisão da `collection-core`, em que a coleção abria em lista por mostrar mais cartas.

No código, a primeira opção de `useViewMode` é a padrão; basta inverter a ordem.

### 2. Folha, bolsos e abas

**Escolha:** a coleção fica em uma folha. Na grade, cada carta está em um bolso, com o nome em inglês e a quantidade embaixo; em telas largas, as argolas do fichário dividem a folha em dois lados de três colunas. Na lista, as argolas ficam à esquerda, e cada linha traz a miniatura da carta inteira, os dois nomes, edição, condição, idioma, local e quantidade. A lista compacta do celular continua, com a miniatura.

As abas dos locais ficam no alto da folha e usam o mesmo estado e o mesmo endereço do filtro de local atual. Assim, um link com filtro continua funcionando.

**Alternativas consideradas:**

- Faixa com recorte da arte em cada linha da lista: identifica melhor a carta, mas depende das regras de recorte do Scryfall para a coleção toda.
- **Miniatura da carta inteira (escolhida):** ocupa mais altura, mas não depende de recorte.

A grade rola sem parar, com as argolas no meio (P4). As cartas seguem da esquerda para a direita pelos dois lados.

### 3. Manter a coleção visível enquanto se consulta uma carta

**Escolha:** a partir de 1.200 px, o detalhe do item selecionado aparece em um painel ao lado, na lista e na grade. O painel acompanha a rolagem da coleção. Abaixo disso, a lista ficaria apertada, e vale o painel rápido da decisão 4.

Com a coleção agrupada, selecionar uma carta de vários itens mostra as edições dela no painel, e escolher uma abre o detalhe, com a volta para as edições. É o caminho atual das duas janelas, no mesmo lugar.

**Alternativas consideradas:**

- Abrir um detalhe em uma página separada a cada seleção: facilita um endereço próprio, mas interrompe a comparação visual com a coleção.
- Manter a janela atual: já existe, mas cobre a coleção a cada consulta.
- **Painel ao lado (escolhida):** preserva o contexto e reutiliza `ItemDetail`.

### 4. Painel rápido no celular e detalhe completo sob demanda

**Escolha:** tocar em uma carta abre um painel rápido, com a miniatura, o nome, a quantidade, onde ela está e “Ver carta”, que expande para o detalhe completo sem criar outra fonte de dados. O detalhe completo tem a arte da carta no alto, a carta inteira em um bolso por cima dela e os dados em uma folha, com a aba do local. Usa a imagem oficial em inglês da mesma impressão se a imagem localizada não existir, conforme REQ-COL-07; exibe o deck como local prioritário conforme REQ-COL-06. Um preço só aparece quando já estiver disponível pela capacidade de preços e sempre acompanha fonte e data, conforme REQ-PRE-09.

**Alternativas consideradas:**

- Abrir o detalhe completo imediatamente: reduz um toque, mas tira a pessoa da listagem em uma ação comum de consulta rápida.
- Criar uma rota independente para cada detalhe: oferece link direto, mas exige uma navegação e uma forma de carregamento que não existem na coleção atual.
- **Dois níveis no mesmo fluxo (escolhido):** mantém a consulta rápida leve e reserva a imagem e todos os atributos para “Ver carta”, reutilizando o item selecionado.

### 5. A arte ao fundo é decoração, e depende das regras do Scryfall

**Escolha:** o topo do detalhe mostra um recorte, feito por CSS, da mesma imagem oficial que já está na tela. Nada novo é baixado nem guardado, e funciona sem internet. O recorte fica escondido dos leitores de tela. A carta inteira, com o artista e os direitos impressos nela, aparece sempre por cima.

O Scryfall tem regras para o uso das imagens, que uma pessoa ainda precisa conferir (pendência em `openspec/project.md`). Até a confirmação ser registrada aqui, o topo usa a cor lisa `pocket`, e o resto da tela é igual. A cor da própria carta não entra, porque a base ainda não guarda essa informação.

### 6. Edição em lote isolada e limitada ao local

**Escolha:** controles de seleção adicionam ou removem itens da seleção; uma barra de ações permite escolher um local de destino comum, inclusive “Sem local”, pois a coleção já permite itens sem local. A ação não oferece campos para os demais atributos nem remoção. No celular, a barra de ações fica acima da navegação.

A gravação deve ser uma operação de lote no servidor, por exemplo `PATCH /api/colecao/itens/lote`, que recebe os IDs selecionados e apenas o novo `locationId`. Usará `withUser()`, validará todos os IDs contra o usuário da sessão e fará a alteração em transação, sem atualizar itens de outra conta. Se itens ficarem idênticos após a mudança de local, aplica-se a regra já existente de junção (REQ-COL-10), somando quantidades e alocações; a interface atualiza a lista e informa a junção. Nenhuma migration é necessária.

A gravação passa por `writeCollection()`, como as demais da coleção. A função `mergeItems()` aceita um só item de origem para cada destino. Um lote pode levar ao mesmo local vários itens iguais, vindos de locais diferentes; nesse caso, é preciso juntar um par por vez ou somar as origens antes, senão cópias se perdem.

Sem internet, a seleção e a edição em lote ficam indisponíveis ou sinalizadas com "Requer conexão", como as outras edições (REQ-PLA-04).

**Alternativas consideradas:**

- Enviar uma edição individual por item: reaproveita a rota existente, mas pode deixar apenas parte da seleção alterada se uma chamada falhar.
- **Uma operação de lote transacional (escolhida):** preserva a unidade da ação do usuário e mantém a autorização e as regras de junção no servidor.

### 7. Integrar sem duplicar capacidades adjacentes

- Filtros, ordenação e agrupamento continuam como a `collection-core` os entregou; esta change estende os componentes, sem recriá-los.
- A navegação, a barra do celular e o aviso do scan são da `interface-foundation`.
- Os detalhes usam dados oficiais por `scryfall_id`. Nenhuma imagem da câmera é salva.
- A comparação permanece conforme `card-comparison`: origem no MVP limitada à coleção/detalhe, tabela com linhas alinhadas, até quatro cartas no PC e duas visíveis no celular, alternância para inglês e preço opcional com fonte/data. O botão "Comparar" que ela põe no detalhe continua nos novos layouts. Esta change não altera nem repete esses requisitos.
- Os textos novos ficam em `src/messages/pt-BR.json`, sem texto visível fixo nos componentes.

## Decisões do dono do projeto

### Já decidido

Em 22/12/2026: a coleção abre em grade e rola sem parar (P4); a direção visual é o Fichário; o detalhe do celular tem a arte ao fundo; a edição em lote muda só o local.

### P1. O que as abas fazem

- **A. Filtram a coleção pelo local e substituem o campo "Local" dos filtros (recomendada).** Um só lugar para a mesma escolha. No detalhe, a aba leva às cartas do mesmo local.
- B. Filtram, e o campo "Local" continua. Dois controles para a mesma coisa.

### P2. Quando há muitos locais

- **A. A faixa de abas rola para o lado, com "Tudo" parado (recomendada).** Funciona igual no PC e no celular.
- B. As que não cabem vão para um menu "Mais locais". Fica mais curta, mas esconde locais.

### P3. Seleção em lote com a coleção agrupada

- **A. Selecionar a carta seleciona todos os itens dela que atendem aos filtros (recomendada).** A tela informa quantos itens vão mudar.
- B. Só dá para selecionar com o agrupamento desligado. Mais simples, mas interrompe quem organiza agrupado.

### P4. Como a grade percorre a coleção

**Decisão em 22/12/2026: A.**

A tela de referência mostra um fichário aberto, com nove bolsos de cada lado, e não diz o que vem depois da 18ª carta.

- **A. Rolagem contínua, com as argolas no meio (escolhida).** As cartas seguem da esquerda para a direita pelos dois lados. Mantém o visual e a rolagem atual, melhor para percorrer 642 cartas e para telas de outras larguras.
- B. Páginas de 18 cartas, com botões para virar. Fiel a um fichário real, com a ordem descendo um lado e depois o outro, mas são cerca de 36 páginas para 642 itens, e o celular precisa de outra divisão.

## Riscos e compensações

- **O painel ao lado pode apertar a lista em telas intermediárias** → só aparece a partir de 1.200 px; abaixo disso, vale o painel rápido.
- **Abrir em grade carrega mais imagens que a lista antiga** → as imagens fora da tela continuam esperando a rolagem, e o teste com 642 itens confere que a grade não trava.
- **Os testes atuais contam com a lista na abertura** → são ajustados na mesma tarefa que troca a visão inicial.
- **Itens selecionados podem se juntar ao mudar o local, inclusive vários em um só** → executar a regra de junção e de transferência de alocações no servidor, com teste de integração que confere o total de cópias e aviso na interface.
- **A capacidade de preços pode ainda não existir** → não mostrar placeholder nem preço sem fonte/data; o bloco só aparece quando a capacidade fornecer dados.
- **O recorte da arte pode não ser permitido** → a cor lisa é o ponto de partida, e a arte só entra depois da confirmação.

## Plano de migração

Sem mudança de banco, dependência ou migração de dados. A preferência de visão guardada no aparelho continua valendo. Reverter consiste em remover os componentes acrescentados, preservando as rotas e os dados da coleção.
