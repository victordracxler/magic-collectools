# Design: interface-foundation

> **Status: aprovado pelo dono do projeto em 22/12/2026,** com a opção A em P1, P2 e P3 (ver [Decisões do dono do projeto](#decisões-do-dono-do-projeto)). Na mesma data, depois da aprovação, ele incluiu a visão inicial em grade (decisão 10).

## Context

O motivo e o escopo estão em `proposal.md`; os requisitos, nos deltas. O que condiciona a solução:

- **As cores estão espalhadas.** 19 arquivos usam classes `zinc-*` com pares `dark:`. `globals.css` só declara `color-scheme`.
- **Os componentes básicos existem em dobro,** em `src/components/collection/ui.tsx` e `src/components/account/ui.tsx`, e a página inicial repete os botões.
- **A largura de 1.024 px (`max-w-5xl`) está em três lugares:** `page-main.tsx`, `site-header.tsx` e `src/app/(app)/layout.tsx`.
- **A navegação atual** é uma faixa com Coleção e Locais abaixo do cabeçalho, igual no PC e no celular.
- **`/offline` é estática e não tem sessão.** Ela usa o mesmo cabeçalho e os mesmos componentes da coleção, e o que ela precisa tem de estar guardado no aparelho.
- **O estilo é Tailwind 4,** configurado em CSS, sem biblioteca de componentes.

## Goals / Non-Goals

**Goals:**

- Mudar uma cor, um raio ou um botão em um só lugar.
- Deixar as próximas changes acrescentarem telas e itens de navegação sem refazer o layout.
- Dar ao app a cara do Fichário sem disputar atenção com as cartas.

**Non-Goals:**

- Mudar o que as telas atuais fazem ou a disposição da coleção, que é da `collection-binder`. A exceção é a visão inicial (decisão 10).
- Criar uma biblioteca de componentes completa. Entra só o que as telas atuais usam.
- Personalizar cores ou acrescentar temas.

## Decisions

### 1. Direção visual: Fichário

A coleção é tratada como um fichário de cartas: uma **folha** guarda o conteúdo, cada carta fica em um **bolso** e as **abas** separam o que está guardado em cada lugar. A metáfora só aparece onde ajuda a organizar. O resto é neutro, porque as cartas já trazem cor demais.

As telas de referência estão em [`docs/interface/`](../../../../docs/interface/README.md).

**Alternativas apresentadas ao dono do projeto:**

- *Lista de jogo:* tabela densa, com uma faixa da arte em cada linha. Mostra cerca de 30% mais linhas, mas depende de recortar a arte de todas as cartas.
- *Vitrine:* a carta escolhida em grande, com as outras em prateleiras. Valoriza uma carta, mas é a mais lenta para organizar em volume.
- **Fichário (escolhida).** Do outro caminho veio só o detalhe da carta no celular, com a arte ao fundo, na `collection-binder`.

### 2. Cores por função, não por tom

As cores viram variáveis CSS com nome de função, em `globals.css`, expostas ao Tailwind com `@theme inline`. Os componentes usam `bg-sheet` ou `text-muted`, sem `zinc-*` nem `dark:`.

| Token | Uso | Obsidiana & champanhe | Galeria de colecionador |
|---|---|---|---|
| `background` | Página | `#1D1B22` | `#E6E4DF` |
| `sheet` | Folha, campos, barra do celular | `#292630` | `#F8F7F4` |
| `pocket` | Bolso de carta, aba inativa, item escolhido | `#37333F` | `#D8D5CE` |
| `ink` | Texto principal | `#F4F0E8` | `#25222A` |
| `muted` | Texto de apoio e contorno de controles | `#BBB4BE` | `#5B5660` |
| `line` | Divisões decorativas | `#4A4553` | `#BDB8B1` |
| `accent` | Foco, seleção e ação principal | `#E6CB96` | `#79531F` |
| `on-accent` | Texto sobre o destaque | `#241D10` | `#FFFFFF` |
| `danger` | Erro e ação destrutiva | `#F2A79E` | `#9B1C1C` |
| `on-danger` | Texto sobre o perigo | `#2A0F0C` | `#FFFFFF` |
| `warning` | Fundo do aviso de conexão | `#4A3A16` | `#F3DFAE` |
| `on-warning` | Texto sobre o aviso | `#F4DDA8` | `#4A3208` |

**Contraste calculado.** Sobre `background`, `sheet` e `pocket`, os piores casos são: `muted`, 6,1:1 no escuro e 4,9:1 no claro; `accent`, 7,8:1 e 4,7:1; `danger`, 6,3:1 e 5,6:1. Todos passam de 4,5:1. A tarefa 1.1 repete a conta em um teste, para uma mudança de cor não quebrar o REQ-IFC-04 sem ninguém notar. `line` não entra na conta e, por isso, nunca é o único contorno de um controle.

**Alternativas:**

- *Trocar os tons nas classes atuais:* menos mudança agora, mas mantém dois valores em cada componente, e a `selectable-themes` teria de mexer em todos.
- **Tokens por função (escolhida).** A `selectable-themes` só precisa dizer quando cada conjunto vale.

### 3. A aparência segue o dispositivo por CSS

Os valores claros ficam em `:root`, e os escuros, em `@media (prefers-color-scheme: dark)`. Não há JavaScript, então a página não pisca ao abrir e `/offline` funciona sem mudança. `viewport.themeColor` e o `manifest` usam a cor `background`.

A `selectable-themes` acrescenta depois um atributo no elemento raiz, que vence a preferência do dispositivo.

### 4. Texturas discretas

O escuro tem um grão sutil, e o claro, uma textura leve de papel, só na cor `background`. A folha e os bolsos são lisos, para o texto não ficar sobre textura. É uma imagem pequena e repetida, no próprio build, aplicada uma vez no `body`. Não há filtro calculado pelo navegador, que pesaria ao rolar uma coleção grande.

### 5. Uma família de letra: Familjen Grotesk

Serve a títulos e textos, em três pesos: 400, 600 e 700. Tem personalidade suficiente para o app não parecer um modelo pronto e continua legível em tabelas. Os números usam `tabular-nums` nas colunas.

O arquivo fica no repositório, com a licença OFL ao lado, e é carregado com `next/font/local`.

**Alternativas:**

- *`next/font/google`:* baixa a fonte durante o build, que passaria a depender de rede, inclusive no Docker e no CI.
- *Letra do sistema:* nada para baixar, mas o app muda de cara em cada aparelho.
- **Arquivo no repositório (escolhida).** O service worker guarda a fonte com o build, para `/offline` também usá-la.

| Papel | Tamanho | Peso |
|---|---|---|
| Título da página | 34 px; 28 px no celular | 700 |
| Nome da carta no detalhe | 25 px | 700 |
| Texto e controles | 16 px | 400 ou 600 |
| Rótulos e apoio | 14 px, o mínimo do app; 13 px só nos itens da barra do celular | 400 ou 500 |

### 6. Formas e medidas

- **Cantos:** folha, 12 px; controles, 10 px; bolso, 6 a 10 px, conforme o tamanho da carta.
- **Bolso:** margem de 7 a 10 px em volta da carta, com contorno em `line` e um brilho leve no alto. A carta aparece sempre inteira.
- **Sombra:** só a folha e o que fica por cima dela. Bolsos em repouso não têm sombra.
- **Seleção:** contorno de 3 px em `accent`. Nunca só mudança de cor.
- **Controles:** 44 px de altura no mínimo.
- **Uma ação principal por região,** preenchida com `accent`. As outras têm só contorno.
- **Movimento:** só em resposta a uma ação, até 150 ms, e nenhum com `prefers-reduced-motion`.

### 7. Largura da página

`PageMain` passa a ter duas larguras: a padrão, de até 1.440 px (P1), e a de leitura, de até 672 px, para formulários e textos. Um só componente define as margens, e o cabeçalho usa o mesmo.

### 8. Navegação a partir de uma lista só

`src/lib/navigation.ts` declara as áreas, com endereço, texto e lugar no celular (barra ou "Mais"). O topo do PC e a barra do celular leem essa lista. Cada change acrescenta a sua linha quando entrega a tela, e nenhuma área aparece antes disso.

- **PC:** faixa única no alto, com o nome do app, as áreas e "Conta". Substitui as duas faixas atuais.
- **Celular:** o cabeçalho fica só com o nome do app e o aviso de conexão. A barra tem três partes de largura fixa, esquerda, centro e direita, para o scan ficar no meio mesmo com áreas faltando.
- **Hoje existem** Coleção e Locais. A barra nasce com Coleção, Scan e Mais.
- **Conta** abre um menu com o nome do usuário e "Sair". A `selectable-themes` acrescenta a escolha do tema nele.
- **Corte entre as duas:** 1.024 px. Abaixo disso, as sete áreas do fim do MVP não cabem em uma linha, e tablets em pé usam a barra. Só CSS decide qual aparece.
- **Área segura:** a barra respeita `env(safe-area-inset-bottom)`, e `PageMain` reserva a altura dela.
- **`/offline` não tem a barra,** porque não há sessão nem outra área que funcione sem internet.

### 9. Componentes comuns em `src/components/ui`

Reúne o que hoje está em `collection/ui.tsx` e `account/ui.tsx`: `Button`, `TextField`, `SelectField`, `Message`, `CloseButton` e `CardImage`. Entram dois novos: `Sheet` (folha) e `CardPocket` (bolso). As abas chegam com a `collection-binder`, que é quem as usa.

Os componentes próprios de um assunto, como os textos de erro da conta, continuam na pasta dele.

### 10. A coleção abre em grade

Quem nunca escolheu uma visão no aparelho vê a grade, no PC, no celular e sem internet. O app continua lembrando a última escolha, então quem já escolheu a lista continua nela. Troca a decisão da `collection-core`, em que a coleção abria em lista por mostrar mais cartas.

No código, a primeira opção de `useViewMode` é a padrão; basta inverter a ordem e ajustar os testes que contam com a lista na abertura. Estava na `collection-management-ui` e veio para cá para valer desde a primeira entrega do Fichário.

### 11. Ajustes feitos na implementação

Em 23/12/2026. Nenhum muda requisito.

- **Largura de leitura:** é um bloco, `ReadingWidth`, usado dentro de `PageMain`, e não uma opção dele. O layout com login envolve todas as páginas e não sabe qual vai mostrar.
- **Cores fora dos tokens:** o tema apaga as cores prontas do Tailwind. Uma classe `zinc-*` não gera estilo nenhum. A cor da barra do navegador fica em `src/lib/theme-colors.ts`, e o teste de contraste confere se é igual a `background`.
- **Fonte sem internet:** a lista padrão do service worker não inclui `.woff2`. `serwist/[path]/route.ts` passou a declarar a lista, com ele.
- **Área segura:** a página usa `viewport-fit=cover`; sem isso, o iPhone informa zero, e a barra ficaria sob o traço do sistema.
- **Espaço da barra:** `--bar-space` e `--bar-clear`, em `globals.css`, valem zero onde não há barra. O fim da página, o aviso de versão nova, o do scan e a rolagem pelo teclado usam essas medidas.
- **Lado do scan:** `navigation.ts` diz só se a área fica na barra ou em "Mais". O ícone e o lado em relação ao scan ficam em `app-navigation.tsx`, e o TypeScript recusa uma área da barra sem os dois.
- **Renovar a sessão:** a consulta que faz isso estava no botão "Sair", que agora só existe com o menu aberto. Foi para `KeepSession`, no layout.
- **Espera e falha (REQ-IFC-03):** salvar, remover e sair mostram a espera no botão. Sem um código da API que explique a falha, a mensagem diz qual ação não deu certo, no lugar de "Algo deu errado". Sair da conta falhava em silêncio e agora avisa.
- **Também em `components/ui`:** `Dialog`, que as três janelas da coleção repetiam, e `PageTitle`.
- **Revisão visual, com as telas prontas:** nenhuma cor, fonte ou regra mudou.
  - Na grade, a quantidade é um número à direita do nome; o leitor de tela continua ouvindo "4 cópias".
  - Sem resultado nos filtros, "Limpar filtros" aparece junto do aviso no celular, onde os filtros ficam recolhidos. Sem locais, a tela oferece "Adicionar carta".
  - A edição atual não se repete ao editar: já está no título da janela. Só a edição recém-escolhida aparece ali.
  - Avisos e folhas de tela vazia seguem a largura de leitura, e um aviso vazio não ocupa espaço.
  - O aviso do scan diz também o que fazer enquanto isso: adicionar cartas pelo nome.

## Decisões do dono do projeto

### Já decidido

Em 22/12/2026: a base visual é uma change própria, antes da `card-comparison`; a direção é o Fichário; a barra do celular tem Coleção, Decks, Scan, Buscar e Mais; tocar no scan antes de ele existir mostra um aviso; a coleção abre em grade.

### P1. Largura máxima no PC

**Decisão em 22/12/2026: A.**

- **A. 1.440 px (escolhida).** É a largura das telas de referência. Em monitores maiores, sobra margem dos lados.
- B. Sem limite. Mostra mais cartas em monitores grandes, mas afasta demais a coleção do painel de detalhe.

### P2. O que "Mais" abre

**Decisão em 22/12/2026: A.**

- **A. Um painel que sobe da barra (escolhida).** Não tira a pessoa da tela em que está.
- B. Uma página própria. Mais simples, mas são dois carregamentos para chegar a Locais.

### P3. Textura do fundo

**Decisão em 22/12/2026: A.**

- **A. Grão no escuro e papel no claro (escolhida).** É o que as telas de referência mostram.
- B. Fundo liso. Um pouco mais limpo, e o app perde parte da ideia de material.

## Risks / Trade-offs

- **[A troca de cores toca em quase todas as telas]** → Uma tarefa por grupo de telas, com os testes ponta a ponta atuais passando a cada uma e sem mudar textos nem comportamento.
- **[A barra fixa pode encobrir conteúdo ou o teclado do celular]** → Espaço reservado no fim da página, área segura respeitada e teste que confere o último item de uma lista longa.
- **[Com só duas áreas, a barra fica vazia no começo]** → É passageiro: Comparar, Decks e Buscar chegam nas próximas changes do MVP.
- **[A `selectable-themes` ainda pode mudar a forma de escolher a aparência]** → Aqui só existe a preferência do dispositivo, e os tokens não dependem de como ela é escolhida.
- **[Os testes atuais procuram a navegação antiga]** → São ajustados na mesma tarefa que a substitui.

## Migration Plan

Nenhuma mudança no banco nem na cópia guardada no aparelho; `SNAPSHOT_VERSION` continua igual. Para reverter, volta-se o código.
