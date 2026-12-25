# Design: decks-allocation

> **Status: aprovado pelo dono do projeto em 25/12/2026,** com as escolhas P1 a P11 e os pontos definidos a partir delas
> (ver [Decisões do dono do projeto](#decisões-do-dono-do-projeto)).

## Context

O motivo e o escopo estão em `proposal.md`; os requisitos, no delta e em `openspec/specs/decks/spec.md`. O que condiciona
a solução:

- **`Deck` e `Allocation` já existem,** criados na `collection-core`, sem tela nem rota. A alocação liga um deck a um item
  da coleção e tem uma linha por par.
- **Quatro lugares leem alocações:** `listItems()`, os avisos de `updateItem()` e `removeItem()`, a junção de itens iguais
  em `mergeItems()` e a comparação.
- **Toda gravação na coleção passa por `writeCollection()`,** que atende uma por vez em cada conta.
- **O detalhe da carta já mostra os decks dela,** em "Onde está", também sem internet.
- **Ainda não há preços.**
- **A base de cartas não guarda legalidade nem identidade de cor.** O Scryfall fornece as duas em cada carta, nos campos
  `legalities` e `color_identity` (conferido em 25/12/2026). Novos campos exigem recarregar a base, o que o app faz sozinho
  quando `CARD_FIELDS_VERSION` aumenta.

Regras lidas em 25/12/2026 nas páginas de [Commander](https://magic.wizards.com/en/formats/commander),
[Modern](https://magic.wizards.com/en/formats/modern), [Vintage](https://magic.wizards.com/en/formats/vintage) e dos
outros formatos, no site da Wizards, e em https://mtgcommander.net/index.php/rules/. Só terrenos **básicos** escapam do
limite de cópias. Na base do app, 14 cartas trazem limite próprio no texto: 11 sem limite, Seven Dwarves (7), Nazgûl (9) e
Once More with Feeling (1).

## Goals / Non-Goals

**Goals:**

- Montar um deck de 100 cartas no PC sem sair da página dele.
- Fazer do aviso de falta de cópias uma informação, nunca um passo a mais.
- Deixar funções prontas para o scan, a busca global e a importação de listas, que também alocam.

**Non-Goals:**

- Dizer se uma carta pode ser comandante ou se dois podem ser usados juntos. São seis mecânicas de dupla, lidas do texto
  da carta, com muito risco de aviso errado.
- Bloquear qualquer alteração por causa do formato.
- Criar o campo de visibilidade do deck. Sem compartilhamento, todo deck já é privado; a `friends-privacy` cria o campo
  quando houver o que liberar. A tarefa que o previa sai do plano.

## Decisions

### 1. Dados

| Modelo | Mudança |
|---|---|
| `Deck` | `nameKey`, único por conta, como em `Location` |
| `Allocation` | `board`, com `main` ou `side`, que entra na chave: deck, item e parte |
| `Allocation` | `commander`, falso por padrão; a migration só o aceita em `main` |

A mesma carta pode estar nas principais e no sideboard, em duas linhas. Com isso, quem lê alocações precisa **somar por
deck**; senão, o detalhe e os avisos citariam o mesmo deck duas vezes. `mergeItems()` passa a juntar por deck e parte, e o
item que fica é comandante se um dos dois era.

**Alternativas:**
- *Duas quantidades na mesma linha:* dispensa mudar a chave, mas permite linha com zero nas duas e complica a regra do
  comandante.
- *Guardar os comandantes em `Deck`:* exigiria limpar a referência sempre que a carta saísse do deck ou se juntasse a
  outra.

### 2. Formato em um só campo

`Deck.format` guarda o código de um formato da lista ou o texto escrito em "Outro". Antes de gravar, o texto é comparado
com a lista, sem diferenciar maiúsculas nem acentos: quem escreve "commander" ou "EDH" recebe o formato Commander, com a
opção de comandante. A lista e essa conversão ficam em `src/lib/decks.ts`, usadas pela tela e pelo servidor.

**Alternativa:** *um segundo campo para o texto livre.* Permitiria combinações sem sentido, como "Modern" com texto.

### 3. O servidor grava e devolve o aviso

As funções ficam em `src/server/decks/` e usam `writeCollection()`, para a conta das cópias não disputar com outra aba.

| Rota | O que faz |
|---|---|
| `GET` e `POST /api/decks` | Lista e cria |
| `PATCH` e `DELETE /api/decks/[id]` | Muda nome e formato; exclui |
| `POST /api/decks/[id]/cartas` | Adiciona um item, somando se já estiver naquela parte |
| `PATCH` e `DELETE /api/decks/[id]/cartas/[itemId]` | Muda quantidade, parte ou comandante; retira |

Nas duas últimas linhas, o pedido diz a parte: principais ou sideboard.

Ao adicionar ou aumentar, a resposta traz `shortage`, nulo se as cópias bastam. Senão, traz quanto a pessoa possui, quanto
ficou alocado e os outros decks com as quantidades. O aviso vem **depois** de gravar, como no aviso que a coleção já tem.
Se a falta vem de um deck só, o aviso não cita outros.

**As cópias livres são contadas por item,** isto é, por edição, acabamento, condição e idioma, como diz o CA-DEC-01. Quem
tem a mesma carta em outra edição vê, na busca do deck, quantas de cada uma estão livres e escolhe a que quiser.

Deck ou item de outra conta responde como inexistente. Os erros usam `CollectionError`, com códigos novos.

### 4. Conferência do formato

`checkDeck()`, em `src/lib/deck-rules.ts`, recebe o formato e as cartas do deck e devolve a situação e os motivos. É uma
função sem banco nem tela, com uma tabela de regras por formato. **Nada é gravado:** a situação é calculada a cada leitura,
e um deck passa a ilegal sozinho quando uma carta é banida.

- **Situação:** `illegal`, se algo infringe a regra; `incomplete`, se só faltam cartas ou comandante; `ok`; ou `unchecked`,
  em formatos escritos em "Outro".
- **Mesma carta** é o mesmo `oracleId`, e não o mesmo item: duas edições somam.
- **Terreno básico** é o que tem "Basic" e "Land" no tipo, o que inclui os nevados e Wastes.
- **Limite próprio** sai do texto em inglês, da frase "A deck can have…". Não há lista de nomes para manter. Ele não
  libera uma carta banida nem restrita.
- **Cores:** toda carta principal precisa caber na soma das identidades dos comandantes. Sem comandante, não se confere.

`Card` ganha `legalities`, um JSON só com os sete formatos do app, e `colorIdentity`. Os dois ficam nulos até a recarga;
nesse caso, o resultado diz que essas regras não foram conferidas. A tela mostra a data dos dados, de
`CardSync.fileUpdatedAt`, porque uma carta banida hoje pode levar até uma semana para aparecer.

**Alternativas:**
- *Guardar a situação no deck:* ficaria errada a cada mudança na lista de banidas.
- *Manter as listas de banidas no código:* exigiria atualizar o app a cada anúncio.

### 5. Telas

- **`/decks`:** cada deck com nome, formato, comandantes, total de cartas e etiqueta, em ordem alfabética, e "Criar deck".
- **`/decks/[id]`:** nome, formato, totais (62/100) e etiqueta no alto, com os motivos logo abaixo;
  comandantes; cartas por tipo; sideboard no fim. A lista é a visão inicial, e a escolha entre lista e grade fica no aparelho, separada da escolha da coleção.
- **Adicionar, no deck:** uma janela com busca na coleção, no modelo da que a comparação já usa. Mostra cada item com
  edição, acabamento, condição, idioma e cópias livres. Depois de adicionar, continua aberta, com o foco de volta na
  busca, e o aviso aparece nela.
- **Adicionar, na carta:** um passo novo no detalhe, com deck, quantidade e parte. Sem decks, leva a criar o primeiro.
- **Tocar em uma carta do deck:** abre a imagem e as ações: quantidade, mover, comandante (só em Commander) e retirar.
- **Excluir o deck:** pede confirmação e diz que as cartas continuam na coleção.
- **Etiquetas:** "Incompleto" é neutra, e "Ilegal" usa a cor de alerta. As duas têm texto, para não depender da cor. Os
  motivos dizem o que fazer, como "101 cartas; o Commander pede 100" e "Repetida: Command Tower (2)". São independentes do
  aviso de falta de cópias, que trata do que a pessoa possui.

Os grupos vêm do tipo em inglês, que toda impressão tem na base. Uma carta com vários tipos entra no primeiro desta ordem:
terreno, criatura, planeswalker, batalha, mágica instantânea, feitiço, artefato, encantamento, outras. Assim, um terreno
artefato conta como terreno, e uma criatura artefato, como criatura. Em cartas de duas faces, vale a da frente. Na tela, os
terrenos ficam por último, antes de "Outras".

### 6. Sem internet

A página do deck exige conexão, porque o MVP só prevê a coleção sem internet. O formato da cópia do aparelho não muda.
Toda gravação em decks dispara o mesmo aviso de mudança da coleção, para a cópia atualizar os decks de cada carta.

### 7. Testes

Unidade cobre formatos, grupos e cada regra de formato; integração, as regras, a migration e o acesso entre
contas; ponta a ponta, as telas no PC e no celular. As cartas já cadastradas em `tests/support/cards.ts` servem.

**Meta de desempenho:** abrir um deck de 100 cartas em até 300 ms no servidor, a mesma da coleção.

### 8. Ajustes feitos na implementação

Só técnicos ou de disposição; nenhum muda os requisitos. Registrados em 25/12/2026.

- **O corte do deck.** No alto da página e em cada linha da lista, um desenho mostra o deck visto de cima, dentro da
  caixa: um fio por carta, os comandantes na frente, um vão entre os tipos e o espaço vazio do que falta. As cartas além
  das 100 saem na cor de alerta. Repete o que os textos já dizem, então o leitor de tela o ignora.
- **`PATCH` de uma carta muda uma coisa por pedido:** quantidade, comandante ou mover cópias. Mover mais cópias do que
  há, porque outra aba as tirou, move as que houver.
- **Limites de texto:** 60 caracteres no nome do deck, como nos locais, e 40 no formato escrito em "Outro".
- **O formato não vem escolhido** ao criar um deck, porque REQ-DEC-01 diz que ele não é uma suposição do sistema.
- **A soma por deck ficou em `src/server/collection/allocations.ts`,** usada pela coleção, pela comparação e pelo aviso de
  falta de cópias.
- **`legalities` nula é o que diz que a carta está sem dados.** O Prisma lê uma lista nula como vazia, e `colorIdentity`
  sozinha não distinguiria uma carta sem cor.
- **Registro que saiu do arquivo do Scryfall usa os dados de outra edição.** A carga não o alcança mais, e o deck ficaria
  sem conferência ou com a legalidade antiga. Na base carregada em 25/12/2026, todas as edições de uma carta têm a mesma.
- **Carta banida ou restrita não aparece também como repetida:** o motivo mais forte já diz o que fazer. "Repetida" só
  é usada quando o limite é uma cópia; nos outros casos, o motivo é "Acima do limite de cópias".
- **As cartas com problema são marcadas na lista e na grade,** a pedido do dono do projeto em 25/12/2026, além dos motivos no
  alto; REQ-DEC-14 mudou junto. Na lista, o motivo fica sob o nome; na grade, abaixo da imagem, com o contorno do bolso
  na cor de alerta, porque nada cobre a imagem oficial. Os comandantes no alto seguem a grade. O sideboard de Commander não
  é marcado, porque não é conferido.
- **A página de não encontrado ganhou uma versão dentro do app,** com o mesmo conteúdo: a geral repetiria o cabeçalho.
- **`Dialog` passou a aceitar `data-autofocus`.** O `autoFocus` do React age antes de a janela abrir, e ela o desfaz.
- **Os campos de quantidade e de lista ou grade** saíram de `item-fields.tsx` e `view-mode-toggle.tsx` para servir também
  aos decks.

## Risks / Trade-offs

- **[A migration muda a chave de `Allocation`]** → Nenhuma tela criou decks até hoje, então não há dados reais a converter.
  Linhas criadas à mão viram principais.
- **[Uma consulta esquecida cita o mesmo deck duas vezes]** → A tarefa 2.1 ajusta e testa as quatro.
- **[A falta é avisada mesmo com cópias livres em outra edição]** → É a regra por item. As cópias livres de cada edição
  aparecem na hora de escolher.
- **[Outras changes também alteram o `schema.prisma`]** → Uma por vez, como manda o `AGENTS.md`.
- **[A legalidade pode estar até uma semana atrasada]** → A tela mostra a data dos dados.
- **[A recarga baixa a base inteira uma vez a mais]** → São 219 MB, e o app segue funcionando com a base atual. Se outra
  change também acrescentar campos, convém entregá-las perto uma da outra.
- **[A Wizards muda o texto dos limites próprios]** → Um teste confere as frases conhecidas; uma frase nova cai no limite
  comum, e o pior caso é um aviso a mais, nunca um bloqueio.
- **[O total em reais demora]** → Os decks saem sem valor até a `pricing-ligamagic`.

## Migration Plan

1. A migration acrescenta as colunas, preenche `nameKey` dos decks existentes com o próprio `id`, para não falhar com
   nomes repetidos, e troca a chave de `Allocation`.
2. Outra migration acrescenta as duas colunas de `Card`, vazias. Ao subir, o app recarrega a base e as preenche.
3. Para reverter antes de haver sideboard, volta-se o código e desfaz-se a chave. Depois, seria preciso juntar as linhas
   das duas partes.

## Decisões do dono do projeto

### P1. Valor total do deck

**Decisão em 25/12/2026: A.**

- **A. Na `pricing-ligamagic` (escolhida).** Os decks podem ser concluídos sem esperar os preços.
- B. Aqui, com a change aberta até haver preços.

### P2. Formatos

**Decisão em 25/12/2026: B.**

- A. Lista fechada, com "Outro". Era a recomendação.
- **B. A lista, com texto livre em "Outro" (escolhida).** O deck mostra o nome certo de qualquer formato.
- C. Só texto livre.

### P3. Quantos comandantes

**Decisão em 25/12/2026: A.**

- **A. Até dois (escolhida).** Cobre Partner e Background.
- B. Um, como dizia a spec.

### P4. Sideboard

**Decisão em 25/12/2026: B.**

- A. Fora desta change. Era a recomendação, por não constar de nenhum documento.
- **B. Incluir agora (escolhida).** Evita mudar o banco de novo e serve à importação de listas.

### P5. De onde adicionar

**Decisão em 25/12/2026: A.**

- **A. Do deck e do detalhe da carta (escolhida).**
- B. Só do deck.

### P6. Aparência do deck

**Decisão em 25/12/2026: A.**

- **A. Lista por tipo, com opção de grade (escolhida).**
- B. Só lista.
- C. Só grade.

### P7. Nomes repetidos

**Decisão em 25/12/2026: A.**

- **A. Não podem se repetir na conta (escolhida).** O aviso identifica o deck pelo nome.
- B. Podem.

### P8. Como sinalizar um deck fora do formato

**Decisão em 25/12/2026: C.**

- A. "Incompleto" e "Fora do formato". Era a recomendação.
- B. Uma só etiqueta. Todo deck em montagem ficaria em alerta até a última carta.
- **C. "Incompleto" e "Ilegal" (escolhida).** É o termo dos jogadores, e é mais curto.

### P9. Terrenos repetidos

**Decisão em 25/12/2026: A.**

- **A. Só os básicos são livres (escolhida).** É a regra oficial.
- B. Todos os terrenos livres.

### P10. Quais regras conferir

**Decisão em 25/12/2026: A.**

- **A. Contagem, cópias, cartas permitidas e cores (escolhida).**
- B. Também se o comandante e a dupla são válidos.
- C. Só contagem e cópias, sem dados novos.

### P11. Onde entregar os avisos de formato

**Decisão em 25/12/2026: A.**

- **A. Nesta change (escolhida).** Os decks já saem com os avisos.
- B. Em outra change do MVP, logo depois.

### Definido a partir das decisões e aprovado com o design

1. O sideboard vale para qualquer formato e **conta como cópia alocada**.
2. Escrever "EDH" em "Outro" cria um deck Commander.
3. Mudar o formato de um deck Commander retira a marca dos comandantes; as cartas ficam.
4. A página do deck não abre sem internet.
5. Em Commander, o sideboard não conta para as 100 cartas nem é conferido, porque o formato não o usa. Ele serve como lista
   de reserva.
6. Um deck Commander sem comandante é "Incompleto", não "Ilegal".
7. Formatos escritos em "Outro" não são conferidos e não têm etiqueta.
8. Um deck com o mínimo de 60 cartas ou mais não tem aviso de tamanho nos formatos que não são Commander.
