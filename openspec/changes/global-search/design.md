# Design: global-search

> **Status: aprovado pelo dono do projeto em 26/12/2026,** com as escolhas P1 a P10 e os pontos conferidos na aprovação
> (ver [Decisões do dono do projeto](#decisões-do-dono-do-projeto)).

## Context

O motivo e o escopo estão em `proposal.md`; os requisitos, nos deltas. O que condiciona a solução:

- **A busca por nome já existe.** `searchCards()` atende `GET /api/cartas`, usada em "Adicionar carta", na comparação e na
  janela "Adicionar ao deck". Traz até 20 cartas, uma por `oracleId`.
- **Faltam dois dados na base:** a cor da carta e o valor de mana. Tipo, raridade, edição e identidade de cor já estão nela.
- **Tipo, cor e valor de mana são da carta; edição e raridade são da impressão.** Na base, 3.001 cartas têm mais de uma
  raridade, conforme a edição.
- **A cópia do aparelho não traz** tipo, cor, valor de mana nem raridade, e a tela sem internet busca só por nome.
- **Quatro lugares levam a `/colecao/adicionar`:** a coleção, os locais e as duas janelas de busca, quando a coleção está
  vazia.

Medições de 26/12/2026, no banco local já aquecido, com 543.221 impressões de 38.532 cartas:

| Consulta | Tempo |
|---|---|
| Edição e raridade, em inglês | 12 ms |
| Raridade e tipo, em inglês | 109 ms |
| Tipo e identidade, em inglês, a partir do resultado 3.000 | 122 ms |
| Nome, raridade, tipo e identidade | 191 ms |
| Só tipo, em todos os idiomas | 272 ms |
| Lista das 1.008 edições, sem e com o uso do índice | 1.467 ms e 170 ms |
| Lista dos 602 subtipos | 534 ms |

Toda carta da base tem ao menos uma impressão em inglês, mas 33 edições não têm nenhuma.

## Goals / Non-Goals

**Goals:**

- Uma só busca, com os mesmos filtros, na tela Buscar, na comparação e na janela do deck.
- O mesmo resultado com e sem internet para as cartas da coleção.
- Cadastrar cartas em sequência pela tela Buscar quase tão rápido quanto na tela atual.
- Responder em até 300 ms no servidor, a meta da coleção e dos decks.

**Non-Goals:**

- Buscar no texto de regras, por formato, por artista ou com uma linguagem de consulta: é a "busca avançada".
- Mudar os filtros da página Coleção, que tratam da cópia: acabamento, condição, idioma e local.
- Preço nos resultados, que cabe à `pricing-ligamagic`.
- Buscar em todas as cartas sem internet.

## Decisions

### 1. Dois campos novos na base

`Card` ganha `colors`, as letras das cores, e `manaValue`, um número com casas decimais, porque existem cartas de custo ½. Os
dois vêm do arquivo do Scryfall:

- **Cor:** a da carta. Se ela vier só nas faces, vale a soma delas: uma carta com uma face azul e outra vermelha é das duas
  cores.
- **Valor de mana:** o da carta. As reversíveis só o trazem nas faces, e vale o da primeira.

`CARD_FIELDS_VERSION` aumenta, e o app baixa a base de novo na próxima vez que subir. **Até a recarga terminar,** os filtros de
cor da carta e de custo respondem "ainda em preparação"; nome, edição, tipo, raridade e identidade funcionam. Não há resultado
incompleto sem aviso.

**Alternativas:**
- *Calcular a cor e o custo pelos símbolos guardados:* erra em cartas sem custo e coloridas, como Ancestral Vision, e nas que
  o texto torna incolores.
- *Uma tabela só com os dados da carta, sem repetir por impressão:* consultas menores, mas uma segunda tabela para manter igual
  à primeira na carga. Os tempos medidos não a justificam.

### 2. Uma consulta para nome e filtros

`GET /api/cartas` passa a aceitar os filtros, todos opcionais, e a devolver `{ cards, total }`, em páginas de 60. Exige 3 letras do
nome ou, sem nome, ao menos um filtro.

| Filtro | Regra |
|---|---|
| Nome | A de hoje: parte do nome, em qualquer idioma |
| Edição | Uma edição |
| Tipo | Um dos oito da lista, em qualquer face |
| Subtipo | Palavra inteira do tipo em inglês: "Plant" não acha "Power-Plant" |
| Cor da carta | A carta tem todas as cores marcadas, mesmo com outras |
| Identidade | A identidade cabe nas cores marcadas; inclui as incolores |
| Incolor | Nos dois modos, só cartas sem cor. Marcá-lo desmarca as cores, e vice-versa |
| Custo | Mínimo, máximo ou os dois. Terrenos valem 0 |
| Raridade | Uma ou mais |

- **Edição e raridade valem na mesma impressão.** "Rara" em uma edição traz a carta rara *naquela* edição.
- **A imagem do resultado é de uma impressão que atende aos filtros,** pela regra de hoje: a mais nova com imagem, no idioma do
  nome mostrado.
- **Os filtros consideram só as impressões em inglês,** que são 108.497 das 543.221. Com uma edição escolhida, leem todos os
  idiomas, para as 33 edições que não existem em inglês.
- **Ordem:** com nome, a de hoje; sem nome, alfabética pelo nome em inglês.
- **"Mostrar mais" acrescenta a página seguinte,** sem rolagem infinita, para o fim da página continuar alcançável.

**Alternativa:** *consultar a busca do próprio Scryfall.* Tem todos os filtros prontos, mas depende da rede a cada letra e
contraria a regra de sincronizar em lote.

### 3. Os mesmos filtros no servidor e no aparelho

`src/lib/card-filters.ts` guarda o formato dos filtros, a leitura e a escrita no endereço e `matchesFilters()`, que filtra as
cartas da coleção no navegador. O servidor traduz o mesmo formato para SQL. Uma só tabela de casos testa os dois, para não
divergirem.

A cópia do aparelho passa a levar `typeLine`, `colors`, `colorIdentity`, `manaValue` e `rarity` de cada item, e
`SNAPSHOT_VERSION` aumenta. Edições e subtipos oferecidos saem das próprias cartas da coleção, e os nomes dos subtipos em
português vão junto.

### 4. Escolher edição e subtipo

São 1.008 edições e 602 subtipos, demais para uma lista comum. Um campo novo mostra sugestões enquanto a pessoa digita, e só
aceita um valor da lista. Serve aos dois filtros.

- **Subtipo em português ou inglês:** "Dragão" e "Dragon" levam ao mesmo filtro, que compara o tipo em inglês. Assim, os
  resultados são completos mesmo quando a carta não foi impressa em português.
- **De onde vem a tradução:** das cartas de um só subtipo impressas nos dois idiomas, com o nome mais frequente. Isso cobre 323
  dos 602. Os outros aparecem só em inglês.
- **`GET /api/cartas/filtros`** devolve as duas listas. O servidor as guarda na memória até a próxima carga da base.

**Alternativa:** *uma tabela de tradução no código.* Cobriria todos, mas exigiria manutenção a cada edição nova.

### 5. A tela Buscar

`/buscar` entra na navegação, entre Decks e Comparar no PC e à direita do scan no celular. A busca fica no endereço, como na
coleção: recarregar e voltar funcionam.

- **No alto:** "Todas as cartas", que vem marcada, ou "Minha coleção", e o campo do nome. Trocar mantém nome e filtros.
- **No PC,** os filtros ficam em uma coluna fixa à esquerda. **No celular,** atrás de "Filtros", que diz quantos estão ativos.
- **Os resultados** são bolsos com a imagem, o nome e o que a pessoa tem: "2 na coleção · 1 em Krenko". A conta soma todas as
  edições. Decks com a carta de fora também aparecem, como na comparação.
- **Sem nome nem filtro,** "Todas as cartas" pede um dos dois, e "Minha coleção" mostra a coleção inteira.
- **Em "Minha coleção",** cada carta também aparece uma vez, com quantidade, acabamento, local e decks dos seus itens. Tocar
  nela abre o detalhe que já existe, com editar, adicionar a um deck e comparar.

Em "Todas as cartas", tocar em uma carta abre uma janela sobre a busca com imagem, custo, tipo, texto, o que a pessoa tem e três
ações: "Adicionar à coleção", "Adicionar a um deck" e "Comparar".

### 6. Buscar substitui "Adicionar carta"

Os botões "Adicionar carta" passam a abrir Buscar, e `/colecao/adicionar` redireciona para lá. A tela atual sai; os campos da
cópia e a escolha da edição são reaproveitados na janela.

Para o cadastro em sequência continuar rápido:

- depois de salvar, a janela fecha, a confirmação aparece na busca, e o foco volta ao nome, com o texto selecionado;
- condição, idioma e local continuam os da carta anterior, como hoje;
- com uma edição no filtro, ela já vem escolhida; sem isso, a pessoa escolhe, para não cadastrar a edição errada.

O que a tela atual já faz com o resultado continua valendo em Buscar: nome só em português e inglês, e a foto ampliada com o
mouse (REQ-COL-01).

### 7. Adicionar a um deck pela busca

Valem as gravações que já existem, sem regra nova:

| Origem | O que acontece |
|---|---|
| Todas as cartas | REQ-DEC-16: usa as cópias livres; o que faltar entra como "Fora da coleção" |
| Todas as cartas, com "Adicionar também à minha coleção" | Cadastra e aloca na mesma gravação. Começa desligada |
| Minha coleção | Aloca o item; sem cópias livres, mostra o aviso de REQ-DEC-04, sem bloquear |

Sem nenhum deck, a janela oferece criar o primeiro, como no detalhe da carta.

### 8. Filtros nas janelas

A comparação e "Adicionar ao deck" usam o mesmo painel, atrás do botão "Filtros" também no PC, porque a janela é estreita. Os
filtros valem nas duas origens e continuam ao trocar de uma para a outra. Os resultados seguem em linhas.

### 9. Sem internet

A tela que já abre sem conexão ganha o painel de filtros, com os mesmos nomes. `/buscar` continua levando a ela. Com a página
Buscar já aberta e a conexão perdida, "Todas as cartas" diz que precisa de internet e aponta para a coleção do aparelho.

### 10. Testes

- **Unidade:** leitura do arquivo do Scryfall, com faces e reversíveis; formato dos filtros; `matchesFilters()`.
- **Integração:** cada filtro e as combinações, na mesma tabela de casos da unidade; páginas; base ainda sem os campos novos;
  tradução dos subtipos; outra conta não vê cópias nem decks alheios.
- **Ponta a ponta:** Buscar no PC e no celular, cadastro em sequência, deck pelas três formas, as duas janelas e a tela sem
  internet.
- **Base real:** os tempos da tabela acima, com o servidor recém-iniciado e aquecido.

### 11. Detalhes decididos na implementação (26/12/2026)

- **Mínimo de 3 letras também com filtros,** pedido pelo dono do projeto em 26/12/2026. Antes, um filtro dispensava o mínimo, e
  uma ou duas letras com um filtro amplo levavam cerca de 0,4 s. Sem nome, os filtros continuam bastando. "Minha coleção" não
  muda, porque filtra no próprio aparelho.
- **Raridades oferecidas:** comum, incomum, rara, mítica e especial. O Scryfall também tem "bonus", que nenhuma carta em papel da
  base usa.
- **Endereço parado durante uma atualização.** Mudar o endereço enquanto `router.refresh()` busca dados faz o Next descartá-los.
  Buscar espera a atualização terminar; sem isso, a segunda de duas cartas salvas em sequência podia não aparecer em "Minha
  coleção".
- **`GET /api/cartas/<oracleId>`** devolve também a edição da imagem, para a janela já escolher a do filtro quando há mais de uma
  versão da carta nela.
- **O índice das impressões em inglês foi necessário.** Com o banco frio, a busca só com filtros levava 1,2 s; com ele, 71 ms.
  Traz junto as colunas que os filtros leem e fica só na migration, porque o Prisma não o descreve.
- **Um só formulário de cópia,** `copy-form.tsx`, serve ao cadastro pela busca e a "Adicionar também à minha coleção".

## Risks / Trade-offs

- **[Os tempos medidos são com o banco aquecido]** → A primeira busca só com filtros lê a tabela inteira e pode passar da meta. A
  tarefa mede as duas situações; se passar, entra um índice só das impressões em inglês.
- **[Cadastrar em sequência ganha um toque por carta]** → É o custo da P10. O foco no nome e os campos lembrados compensam em
  parte.
- **[Muitos testes usam `/colecao/adicionar`]** → Ela sai em uma tarefa própria, depois de Buscar cobrir o que ela faz.
- **[A recarga baixa a base inteira de novo, cerca de 220 MB]** → A `home-page` também acrescenta campos. Convém entregá-las perto
  uma da outra. As duas mexem no `schema.prisma`: uma por vez.
- **[Subtipo novo ou raro só em inglês]** → Ele aparece na lista em inglês e funciona igual.
- **[A cópia antiga do aparelho deixa de valer]** → Quem abrir o app sem internet logo após a atualização vê que não há cópia, até
  se conectar uma vez. É o comportamento atual de toda mudança de formato.
- **[Fichas e cartas de arte aparecem nos resultados]** → A spec pede a base completa, e a busca de hoje já as traz.

## Migration Plan

1. A migration acrescenta as duas colunas, vazias. Ao subir, o app recarrega a base e as preenche.
2. A cópia do aparelho é refeita na primeira vez que o app abrir com conexão.
3. Para reverter, volta-se o código. As colunas podem ficar, porque a versão anterior não as lê.

## Decisões do dono do projeto

Todas em 26/12/2026.

### P1. Adicionar a um deck uma carta que não tenho

REQ-BUS-03, do PDF, dizia que ela entra também na coleção; REQ-DEC-16, de 25/12/2026, que ela fica fora.

- **A. Só no deck, com a opção de cadastrar junto (escolhida).** O REQ-BUS-03 é corrigido no delta.
- B. Entra sozinha na coleção.

### P2. O que é um resultado

- **A. Uma linha por carta, somando todas as edições (escolhida).** O REQ-BUS-06 é ajustado no delta.
- B. Uma linha por edição. "Sol Ring" traria mais de cem.

### P3. O que o filtro de cor compara

- A. A cor da carta. Era a recomendação.
- B. A identidade de cor.
- **C. As duas, à escolha (escolhida).** Bosh, Iron Golem é incolor pela cor e vermelho pela identidade.

### P4. Filtros sem internet

- **A. Os mesmos filtros da tela Buscar (escolhida).**
- B. Só o nome.

### P5. Duas cores marcadas

- **A. Conforme o modo (escolhida).** Na cor, as cartas que têm as duas; na identidade, as que cabem em um deck das duas.
- B. Qualquer uma das cores.
- C. Exatamente essas cores.

### P6. Filtro de tipo

- A. Só a lista dos oito tipos. Era a recomendação.
- **B. A lista e o subtipo (escolhida).** A decisão 4 diz como ele funciona em português.

### P7. Filtros na janela "Adicionar ao deck"

A `deck-cards-outside-collection` os deixou para esta change.

- **A. Sim, nesta change (escolhida).**
- B. Não; a janela continua só com o nome.

### P8. A tela Buscar no PC

- **A. Filtros em uma coluna ao lado (escolhida).**
- B. Filtros em uma faixa no alto.

### P9. Filtro de custo

- A. Botões de 0 a 7 ou mais. Era a recomendação.
- **B. Mínimo e máximo (escolhida).**

### P10. A tela "Adicionar carta"

Decidida com um mockup de cada opção.

- A. Manter as duas telas. Era a recomendação.
- **B. Só a tela Buscar (escolhida).** Um caminho só, com um toque a mais por carta.

### Pontos conferidos na aprovação

Não foram perguntados um a um. Foram apresentados com o design e aprovados junto com ele:

- **Na comparação, os filtros valem também em "Minha coleção",** e não só em "Todas as cartas", como o plano dizia.
- **Na identidade, "Incolor" marcado sozinho traz só as cartas incolores.**
- **O custo aceita só números inteiros,** e dá para preencher só o mínimo ou só o máximo.
- **A foto ampliada com o mouse** continua, agora também sobre os bolsos de Buscar.
