# Design: home-page

> **Status: aprovado pelo dono do projeto em 23/12/2026,** com a opção B, com condições, em P1 e a opção A em P2 a P4 (ver [Decisões do dono do projeto](#decisões-do-dono-do-projeto)).

## Contexto

Ver `proposal.md` para a motivação e `specs/home/spec.md` para o comportamento.

- `src/app/(site)/page.tsx` já leva quem entrou para a coleção e já é montada no servidor a cada visita.
- A frase atual vem de `App.description`, que também descreve o app instalado, em `src/app/manifest.ts`.
- A `interface-foundation` entrega `Sheet`, `CardPocket`, `CardImage`, os botões e as cores das duas aparências.
- A base de cartas fica vazia até a primeira sincronização. Em 23/12/2026, sem fichas nem terrenos básicos, tinha com imagem de alta qualidade 32.920 cartas diferentes em inglês e 1.865 em português, de 17 edições.
- A base não guarda se a carta é de Universes Beyond. No Scryfall, isso está em `promo_types`. O selo triangular não serve: falta em quase metade delas.
- Nenhuma carta de Universes Beyond em português tem imagem de alta qualidade no Scryfall. Sol Ring tem uma única.

## Objetivos e não objetivos

**Objetivos:**

- Fazer a ideia do fichário aparecer na primeira tela, com cartas de verdade.
- Manter "Criar conta" e "Entrar" sempre à vista e sempre funcionando, com ou sem cartas.

**Não objetivos:**

- Criar uma página de divulgação longa, com seções, números ou depoimentos.
- Demonstrar o app: a folha não abre cartas, não filtra e não rola.
- Animar a entrada da página.

## Decisões

### 1. Uma folha de nove bolsos, com o último vazio

A folha de fichário de verdade tem três fileiras de três bolsos. É o elemento marcante da página; o resto fica quieto. O bolso vazio usa o contorno tracejado que o app já usa para carta sem imagem e traz um convite curto. Não é um botão: a ação de criar conta existe uma vez só.

```text
PC (a partir de 1.024 px)                Celular e telas estreitas
┌──────────────────────────────────┐     ┌──────────────┐
│ Sua coleção          ┌──┬──┬──┐  │     │ Sua coleção  │
│ de Magic,            │  │  │  │  │     │ de Magic,    │
│ organizada           ├──┼──┼──┤  │     │ organizada   │
│ Frase                │  │  │  │  │     │ Frase        │
│ [Criar conta]        ├──┼──┼──┤  │     │ [Criar] [En] │
│ [Entrar]             │  │  │┄┄│  │     │ ┌──┬──┬──┐   │
│                      └──┴──┴──┘  │     │ │  │  │  │   │
└──────────────────────────────────┘     └──────────────┘
```

- **PC:** texto à esquerda, centralizado na altura, e folha à direita. A largura da folha também respeita a altura da janela, para as nove posições caberem sem rolar.
- **Celular:** texto e ações primeiro, folha depois, em três colunas estreitas. As cartas ficam pequenas, mas a folha é ilustração, e a imagem inteira continua reconhecível.
- **Título:** maior do que nas outras telas, com 2,25 rem no celular e 4,5 rem no PC, na mesma fonte. É a única página com esse tamanho.

**Alternativas consideradas:**

- *Uma fileira de cartas ao fundo, atrás do texto:* prejudica a leitura e cobre as cartas, que devem aparecer inteiras.
- *Captura de tela do app:* envelhece a cada mudança e fica ilegível no celular.

### 2. O sorteio vem da data, sem guardar nada

Um módulo novo, `src/server/cards/showcase.ts`, monta a folha em quatro grupos:

| Grupo | Cartas | Idioma |
|---|---|---|
| Sol Ring, em uma edição sorteada que não seja de Universes Beyond | 1 | inglês |
| Universes Beyond, menos Sol Ring | 1 | inglês |
| Outras | 2 | inglês |
| Outras | 4 | português |

O Sol Ring e a Universes Beyond ficam em inglês porque, em português, haveria uma só imagem boa para o primeiro e nenhuma para a segunda. As outras seis nunca são Sol Ring nem de Universes Beyond.

A data de Brasília e o nome do grupo geram um ponto de partida, e a consulta pega as próximas cartas válidas em ordem de `scryfall_id`, voltando ao começo se chegar ao fim. Os ids são aleatórios, então o resultado também é. A ordem dos bolsos sai da mesma data. Assim, todos veem o mesmo sorteio, mesmo depois de o app reiniciar, sem tabela nem tarefa agendada. O resultado fica na memória até o dia virar; uma folha incompleta não fica, para se corrigir assim que a base carregar.

Entram criaturas, mágicas instantâneas, feitiços, artefatos, encantamentos, planeswalkers e terrenos não básicos. Ficam de fora as cartas de duas partes ou duas faces, porque algumas têm a imagem deitada.

**Alternativas consideradas:**

- *Ordenar todas as cartas por um valor calculado da data:* mais simples de ler, mas um sorteio levou 2,7 s na base real. Pelo ponto de partida, cada grupo medido levou de 3 a 41 ms.
- *Guardar o sorteio em uma tabela, com uma tarefa diária:* mais peças para um resultado que a data já determina.

### 3. A base passa a guardar dois sinais do Scryfall

`Card` ganha `universesBeyond`, verdadeiro quando `promo_types` traz `universesbeyond`, e `contentWarning`, de `content_warning`. Os dois começam como falso. `CARD_FIELDS_VERSION` aumenta, e o app recarrega a base sozinho na próxima conferência, como já faz ao ganhar campos novos.

O aviso de conteúdo não foi pedido, mas o sorteio o torna necessário: o Scryfall marca assim 28 impressões, e uma delas poderia aparecer na tela pública sem ninguém escolher. Custa uma coluna na mesma migration.

**Alternativa considerada:** uma lista de edições de Universes Beyond no código. Dispensa a migration, mas precisa ser atualizada a cada lançamento e erra em edições mistas.

### 4. A falta de cartas nunca derruba a página

Hoje a página inicial abre para visitantes mesmo com o banco fora do ar (testado em 23/12/2026), e continua assim. Se a consulta falhar, o módulo devolve uma lista vazia e registra o erro sem dados pessoais. Com a lista vazia, a folha não é desenhada e o texto usa a largura de leitura. Se só faltarem algumas cartas, a folha mostra as que houver e, depois delas, o bolso vazio. Imagem que não abre segue a regra que `CardImage` já tem.

### 5. A folha é ilustração

O bloco inteiro usa `aria-hidden`, sem nada que receba foco. Quem usa leitor de tela ouve título, frase e ações, em vez de oito nomes de cartas sem relação com a tarefa.

### 6. Imagens no tamanho `normal`, carregadas conforme aparecem

É o tamanho que o app já usa. Um sorteio de teste somou cerca de 800 KB, com 100 KB por carta em média. O carregamento adiado evita baixar as que estão abaixo da tela no celular. A versão `small`, com 146 px de largura, ficaria borrada nas telas de alta densidade.

### 7. A frase é da página, não do app

A página ganha um texto próprio em `Home`. `App.description` fica como está, porque descreve o app instalado e não faz parte desta change.

## Decisões do dono do projeto

### P1. Quais cartas mostrar

**Decisão em 23/12/2026: B, com condições.** Sorteio diário, com cartas em inglês e em português, sempre com um Sol Ring e uma carta de Universes Beyond.

- A. Oito cartas conhecidas, escolhidas de uma vez. Era a recomendação: garante cores variadas e dispensa mudar a base.
- **B. Cartas sorteadas a cada dia (escolhida).** A página muda sempre. Em troca, não há garantia de cores variadas nem de cartas conhecidas, além do Sol Ring.

Definido a partir da decisão e aprovado com o design: metade em cada idioma, Sol Ring e Universes Beyond em inglês e em bolsos diferentes, e uma só de cada por dia.

### P2. O nono bolso

**Decisão em 23/12/2026: A.**

- **A. Vazio, com o texto "Aqui vai a sua" (escolhida).** Diz para que serve o app sem outra frase.
- B. Uma nona carta. Folha completa, sem convite.

### P3. A frase de apresentação

**Decisão em 23/12/2026: A.**

- **A. "Veja suas cartas como em um fichário, saiba onde guardou cada uma e consulte tudo no computador e no celular." (escolhida).** Só cita o que já existe. Decks entram na frase quando a `decks-allocation` for entregue.
- B. Manter a atual, que promete decks antes da hora.

### P4. Quando fazer

**Decisão em 23/12/2026: A.**

- **A. No MVP, pouco antes de publicar o app (escolhida).** Hoje só o dono do projeto a vê, e quem já entrou nem passa por ela.
- B. Logo depois da `interface-foundation`.
- C. Depois do MVP.

## Riscos e compensações

- **As regras de uso das imagens ainda não foram conferidas para uma página pública** → a pendência de `openspec/project.md` precisa ser resolvida antes de publicar o app. Se elas não permitirem, a folha sai, e a página continua completa sem ela.
- **O navegador de quem visita pede as imagens ao Scryfall, que vê o endereço de rede da pessoa** → é o que o app já faz com quem entrou; nenhum dado da conta vai junto.
- **Ninguém revisa o sorteio antes de ele ir ao ar** → ficam fora as cartas com aviso de conteúdo, mas pode sair uma arte de que você não goste. Ela some no dia seguinte.
- **O grupo em português vem só de 17 edições** → são 1.865 cartas, e quatro por dia demoram a se repetir. O grupo cresce se o Scryfall receber imagens melhores.
- **Até a recarga terminar, a base não sabe quais são de Universes Beyond** → nesse intervalo, a folha sai sem a carta garantida, e o resultado não fica na memória.
- **Uma carga da base no meio do dia pode mudar o grupo** → o sorteio guardado na memória continua valendo; só um reinício do app no mesmo dia poderia trocar alguma carta.
- **A recarga baixa o arquivo completo do Scryfall uma vez a mais** → é a mesma carga semanal, e o app segue funcionando com a base atual.

## Plano de migração

1. A migration só acrescenta duas colunas com valor inicial falso, sem tocar em coleções.
2. O app novo recarrega a base ao iniciar e preenche as colunas.
3. Para reverter, volta-se o código. As colunas podem ficar no banco sem efeito.
