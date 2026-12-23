# Design: collection-binder

> **Status: aprovado pelo dono do projeto em 22/12/2026,** com a opção A em P1 a P5 (ver [Decisões do dono do projeto](#decisões-do-dono-do-projeto)). Na mesma data, depois da aprovação, ele trocou o recorte feito pelo app pela arte pronta do Scryfall (decisão 5). Em 23/12/2026, depois de testar no celular, ele tirou o painel rápido: tocar em uma carta abre direto o detalhe completo (decisão 4).

## Contexto

Ver `proposal.md` para a motivação e `specs/collection/spec.md` para os comportamentos. Estas partes estavam na `collection-management-ui`, que ficou só com a edição em lote e foi adiada.

Como o código está hoje, em `src/components/collection/`:

- O detalhe abre em uma janela (`ItemDialog`), e uma carta agrupada abre antes a janela das edições (`GroupDialog`). O conteúdo, `ItemDetail`, já é separado da janela, para poder aparecer em outro lugar da página.
- A consulta sem internet, em `src/components/offline/offline-collection.tsx`, tem um detalhe próprio, só de leitura, e reutiliza a grade e a janela das edições.
- A cópia guardada no aparelho traz o local de cada carta, mas não a lista de locais. Um local vazio não existe para ela. O filtro de local atual também só oferece os que têm cartas.
- O aparelho guarda só a imagem de tamanho `normal` de cada carta.

## Objetivos e não objetivos

**Objetivos:**

- Consultar uma carta sem perder de vista a coleção.
- Chegar às cartas de uma caixa ou pasta com um toque.
- Ter o mesmo desenho com e sem internet.

**Não objetivos:**

- Retirar controles que já existem: agrupar edições, os outros filtros, o sentido da ordem e limpar filtros continuam.
- Selecionar várias cartas ou mudar algo em lote.
- Mudar regras dos itens, privacidade, banco ou formato da cópia guardada no aparelho.
- Copiar imagens, ícones ou marca do Manabox.

## Decisões

### 1. As abas usam o filtro de local que já existe

Elas ficam no alto da folha e leem o mesmo estado e o mesmo endereço do filtro atual, então um link com filtro continua funcionando. Só aparecem locais com cartas, com ou sem internet, além de "Tudo" e "Sem local". O local escolhido continua à mostra mesmo se ficar vazio, como o filtro já faz.

**Alternativas consideradas:**

- *Uma aba para todo local, inclusive vazio:* exige guardar a lista de locais no aparelho e mudar o formato da cópia. Os locais vazios já aparecem na página Locais.
- **Só locais com cartas (escolhida).**

### 2. Folha com argolas e lista com miniaturas

- **Grade:** rola sem parar, por decisão do dono do projeto. Onde cabem seis colunas, as argolas dividem a folha em dois lados de três; em telas menores, elas não aparecem. As cartas seguem da esquerda para a direita, passando pelos dois lados.
- **Lista:** cada linha traz a carta inteira em miniatura, os dois nomes, edição, condição, idioma, local e quantidade. Em telas largas, as argolas ficam à esquerda. A lista compacta do celular também ganha a miniatura.
- **Imagem:** a miniatura usa a mesma imagem `normal` da grade, a única guardada no aparelho. A versão pequena do Scryfall faltaria sem internet.
- As argolas são decoração, escondidas dos leitores de tela.

**Alternativas consideradas:**

- *Recorte da arte em cada linha:* identifica melhor a carta, mas depende das regras de recorte do Scryfall para a coleção toda.
- **Miniatura da carta inteira (escolhida).**

### 3. A partir de 1.200 px, o detalhe fica ao lado

O painel vale para a lista e a grade e continua à vista quando a coleção rola. Abaixo disso, a coleção ficaria apertada, e vale a decisão 4, inclusive em notebooks estreitos e tablets.

Uma carta agrupada mostra as edições no painel. Escolher uma abre o detalhe, com a volta para as edições. É o caminho das duas janelas atuais, no mesmo lugar. Se um filtro esconder a carta aberta, o painel continua com ela até a pessoa escolher outra.

**Alternativas consideradas:**

- *Página própria para cada carta:* dá um endereço à carta, mas tira a pessoa da coleção.
- *Manter a janela:* já existe, mas cobre a coleção a cada consulta.
- **Painel ao lado (escolhida),** reutilizando `ItemDetail`.

### 4. Abaixo de 1.200 px, o toque abre o detalhe completo

**Mudança do dono do projeto em 23/12/2026,** depois do teste no aparelho: antes do detalhe havia um painel rápido, com “Ver carta”. O toque a mais atrapalhava, e o painel saiu.

Tocar em uma carta abre direto o detalhe completo. Só uma carta agrupada com mais de um item abre antes um painel que sobe do rodapé, com as edições (P5). O detalhe completo tem a arte no alto, a carta inteira em um bolso por cima dela e os dados em uma folha, com a aba do local. O painel e o detalhe usam o item já carregado, sem outra busca.

O deck continua como local prioritário (REQ-COL-06). O preço só aparece quando a `pricing-ligamagic` o fornecer, com fonte e data (REQ-PRE-09).

A consulta sem internet usa os mesmos componentes, sem as ações que gravam, no lugar do detalhe próprio que tem hoje.

### 5. A arte ao fundo é a que o Scryfall já oferece recortada

**Escolha do dono do projeto em 22/12/2026,** depois da aprovação do design. O alto do detalhe completo usa a imagem `art_crop` do Scryfall, com o endereço derivado da imagem `normal`, como já é feito com a versão grande. Em cartas de duas faces, a arte acompanha a face à mostra. Ela só é pedida quando o detalhe completo abre e não é guardada no aparelho.

A arte é decoração: leitores de tela a ignoram, e a carta inteira, com artista e direitos, aparece sempre por cima. Sem internet, ou se a arte falhar, o alto usa a cor lisa `pocket`. A cor da própria carta não entra, porque a base não guarda essa informação.

**Alternativas consideradas:**

- *Recortar por CSS a imagem que já está na tela* (escolha anterior): não baixa nada a mais e funciona sem internet. Mas um corte fixo erra em molduras diferentes. A orientação de não cortar o artista e os direitos só foi vista em uma cópia das regras feita por terceiros.
- *Guardar a arte no aparelho:* o fundo apareceria sem internet, ao custo de cerca de 44 MB a mais para 642 cartas.
- **Arte pronta, só com internet (escolhida).** Custa cerca de 68 KB por detalhe aberto, na média de cinco cartas medidas.

**Regras de uso, conferidas em 22/12/2026:** o dono do projeto leu a [página de imagens do Scryfall](https://scryfall.com/docs/api/images) e não achou nada sobre recortes. Resultados de busca citam, para a `art_crop`, mostrar o crédito do artista ou a carta inteira na mesma tela. O detalhe já cumpre isso, então a carta inteira nunca pode sair dessa tela.

### 6. Ajustes feitos na implementação

Em 23/12/2026. Nenhum muda requisito.

- **Um componente para as duas telas:** `collection-binder.tsx` reúne abas, folha, painel e janelas. A consulta sem internet o usa sem a lista de locais, e por isso ele fica só para leitura. A lista dela passou a ser a mesma tabela da coleção.
- **`group-dialog.tsx` virou `group-items.tsx`:** as edições de uma carta aparecem no painel ou na janela, e o arquivo ficou só com o conteúdo.
- **Colunas pela largura da folha, não da tela:** com o painel ao lado, a folha é mais estreita. As seis colunas com argolas aparecem a partir de 896 px de folha: telas de cerca de 1.300 px com o painel, ou de 960 a 1.199 px sem ele.
- **Abas pelo teclado:** as setas andam, e Enter ou espaço escolhe. Com mouse, dois botões rolam a faixa quando as abas não cabem; no toque, ela rola com o dedo.
- **Perguntar antes de descartar (P4) vale para toda saída** do detalhe com uma edição não salva: escolher outra carta, fechar, voltar às edições ou, em telas estreitas, usar a aba do local.
- **Durante a gravação,** tocar em outra carta não faz nada até ela terminar, como já era com a janela.
- **Mudar a largura da tela durante uma edição** (girar um tablet, por exemplo) mantém o detalhe onde está até a pessoa salvar ou desistir. Sem isso, o que foi digitado se perderia.
- **Voltar do detalhe completo** leva à coleção ou, em uma carta agrupada, às edições (REQ-COL-15). O foco volta à carta de onde a pessoa saiu.
- **Entre 640 e 1.199 px,** o detalhe completo é uma folha no meio da tela, e não a tela inteira.
- **Filtro sem resultado ou local vazio:** a folha mostra bolsos vazios, com as abas ainda no lugar.

## Decisões do dono do projeto

### Já decidido

Em 22/12/2026: a direção visual é o Fichário; entram as abas por local, o detalhe ao lado, o painel rápido, a arte ao fundo, as miniaturas na lista e as argolas; a grade rola sem parar, sem páginas; a edição em lote fica para depois do MVP.

Em 23/12/2026: o painel rápido sai, e tocar em uma carta abre direto o detalhe completo.

### P1. O que as abas fazem

**Decisão em 22/12/2026: A.**

- **A. Filtram a coleção e substituem o campo "Local" dos filtros (escolhida).** Um só lugar para a mesma escolha. No detalhe, a aba leva às cartas do mesmo local.
- B. Filtram, e o campo "Local" continua. Dois controles para a mesma coisa.

### P2. Quando há muitos locais

**Decisão em 22/12/2026: A.**

- **A. A faixa de abas rola para o lado, com "Tudo" parado (escolhida).** Funciona igual no PC e no celular.
- B. As que não cabem vão para um menu "Mais locais". Fica mais curta, mas esconde locais.

### P3. O painel ao lado antes de escolher uma carta

**Decisão em 22/12/2026: A.**

- **A. O espaço fica reservado, com uma frase curta que convida a escolher (escolhida).** A grade não muda de lugar no primeiro clique.
- B. A coleção ocupa a largura toda, e o painel abre ao escolher. Mostra mais cartas no começo, mas elas se reorganizam debaixo do cursor.

### P4. Escolher outra carta com uma edição não salva

**Decisão em 22/12/2026: A.**

Hoje a janela cobre a coleção, e isso não acontece. Com o painel, um clique em outra carta perderia o que foi digitado.

- **A. Perguntar antes de descartar, só se algo mudou (escolhida).** Nada se perde sem aviso.
- B. Descartar sem perguntar. Mais direto, mas um clique errado perde a edição.

### P5. Carta agrupada no celular

**Decisão em 22/12/2026: A.** Continua valendo sem o painel rápido: há mais de uma carta possível, e é preciso escolher qual.

- **A. O painel rápido lista as edições, e tocar em uma abre o detalhe completo (escolhida).** São dois toques até o detalhe, como nas outras cartas.
- B. Escolher a edição abre o painel rápido dela, com “Ver carta”. São três toques.

## Riscos e compensações

- **O painel pode apertar a lista em telas intermediárias** → só aparece a partir de 1.200 px.
- **As miniaturas carregam mais imagens na lista** → as que estão fora da tela esperam a rolagem, e o teste com 642 itens confere isso.
- **Trocar a janela pelo painel mexe em muitos testes atuais** → são ajustados na mesma tarefa. Avisos após salvar, foco e bloqueio durante a gravação continuam valendo.
- **As regras do Scryfall podem mudar ou ter condições que não vimos** → a arte é só decoração, e a cor lisa a substitui sem outra mudança na tela. As regras gerais ainda serão conferidas antes de publicar o app.

## Plano de migração

Sem mudança no banco nem na cópia guardada no aparelho; `SNAPSHOT_VERSION` continua igual. Para reverter, volta-se o código.
