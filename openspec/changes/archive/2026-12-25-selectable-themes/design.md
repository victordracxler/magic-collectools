# Design: selectable-themes

> **Status: aprovado pelo dono do projeto em 22/12/2026,** com a opção A em P1 e P2 (ver [Decisões do dono do projeto](#decisões-do-dono-do-projeto)).

## Contexto

Ver `proposal.md` para a motivação e as specs desta change para o comportamento.

- A `interface-foundation` vem antes. Ela entrega as duas aparências como tokens de cor em `src/app/globals.css`, seguindo `prefers-color-scheme`, e o menu da conta.
- A raiz da página (`src/app/layout.tsx`) é uma só para as páginas públicas, as telas com login e a consulta sem internet. Só `src/app/(app)/layout.tsx` conhece a conta.
- `/offline` é uma página estática, igual para todos, que lê a cópia guardada no aparelho.
- O aparelho pertence a uma conta por vez: `clearDevice()`, em `src/lib/offline/store.ts`, apaga a cópia ao sair ou quando outra conta entra.
- O modelo `User` não tem preferências visuais.

## Objetivos e não objetivos

**Objetivos:**

- Fazer os dois temas e a opção de seguir o sistema valerem em todas as telas com login e na consulta sem internet.
- Levar a escolha para os outros aparelhos da conta, inclusive quando feita sem internet.
- Preservar a escolha mais recente, e não a que chegar por último.

**Não objetivos:**

- Criar outros temas, personalizar cores ou mudar as que a `interface-foundation` definiu.
- Criar uma fila genérica de alterações sem internet ou permitir editar a coleção sem conexão.
- Animar a navegação entre coleção, detalhe e comparação.

## Decisões

### 1. A preferência fica na conta

`User` ganha dois campos opcionais: o tema (`obsidianChampagne`, `collectorGallery` ou `system`) e a hora da escolha. Sem valor, a pessoa nunca escolheu. `system` é uma escolha explícita, que também vale para os outros aparelhos.

**Alternativa considerada:** uma tabela genérica de configurações. Traria estrutura para um único valor.

### 2. Rota própria, restrita à sessão

`GET` e `PUT /api/conta/tema` usam `withUser()`. A conta vem da sessão, nunca do corpo do pedido. A resposta traz sempre o tema que ficou valendo.

### 3. A hora é a do servidor

O aparelho não envia a hora da escolha, e sim **há quanto tempo ela foi feita**: zero, se há conexão, ou o tempo decorrido, se ela esperou na fila. O servidor desconta esse tempo da própria hora e compara com a escolha já salva. Se a nova for anterior, mantém a salva e a devolve, e o aparelho passa a usá-la. Em empate, vale a última que o servidor processou. Tempo negativo conta como zero.

**Alternativas consideradas:**

- *Comparar a hora de cada aparelho:* um celular um ano adiantado venceria todas as escolhas seguintes, e o tema não mudaria mais.
- *Valer a última que chegar:* uma escolha antiga, guardada sem internet, desfaria uma mais nova.
- **Tempo decorrido, com a hora do servidor (escolhida).**

### 4. Uma escolha guardada no aparelho

O aparelho guarda, em `localStorage`, um só registro: a conta, o tema em uso e, se ainda não foi enviado, a hora local da escolha. Uma nova escolha substitui a anterior. O registro não faz parte da cópia da coleção.

- Toda escolha entra ali e se aplica na hora. Com conexão, é enviada em seguida; se o envio falhar, continua pendente. Só há um envio por vez.
- O envio só acontece com a sessão da mesma conta.
- `clearDevice()` também apaga o registro. Assim, sair ou entrar com outra conta descarta o que não foi enviado (P2). Ao sair, o app tenta enviar antes.

**Alternativa considerada:** guardar em IndexedDB, como a coleção. A leitura não é imediata, e `/offline` piscaria com o tema errado ao abrir.

### 5. Como o tema chega à página inteira, sem piscar

- **Telas com login:** `(app)/layout.tsx` marca `data-theme` no elemento que envolve o app, já no servidor. Em `globals.css`, `html:has([data-theme="…"])` escolhe os tokens da página inteira, inclusive janelas e fundo, e vence `prefers-color-scheme`. O projeto já usa `html:has()`.
- **Páginas públicas:** não têm a marca. Voltam sozinhas à aparência do dispositivo, mesmo com uma conta aberta.
- **`/offline`:** um trecho curto de script, antes do conteúdo, lê o registro do aparelho e põe a marca.
- **Sem escolha ou com `system`:** não há marca, e vale o dispositivo.
- **Cor da barra do navegador:** acompanha o tema em uso, por `generateViewport` em `(app)/layout.tsx` e pelo mesmo script em `/offline`.

**Alternativas consideradas:**

- *Marcar o elemento `html` na raiz:* ela também serve às páginas públicas e a `/offline`. Ler a sessão ali tiraria `/offline` do cache e aplicaria o tema onde não deve.
- *Uma raiz para cada grupo de páginas:* funciona, mas duplica a raiz e recarrega a página inteira ao passar de um grupo a outro.
- **Marca na área do app, com `:has()` (escolhida).**

### 6. Onde fica o seletor

No menu da conta (`src/components/account/account-menu.tsx`), que no celular fica em “Mais”, e na tela `/offline`. Em `/offline`, ele só aparece se o aparelho tiver uma conta, porque sem ela não há a quem ligar a escolha.

### 7. Movimento

A transição é breve, de até 150 ms, e só acontece quando a pessoa troca a opção. `prefers-reduced-motion` a desliga. O seletor funciona por teclado e mostra a opção em uso sem depender só da cor.

### 8. Ajustes feitos na implementação

Em 25/12/2026. Nenhum muda requisito.

- **Marca na área do app:** `ThemeSync` (`src/components/offline/theme-sync.tsx`) envolve as telas com login e `/offline`. Ele põe `data-theme`, já no HTML do servidor, e cuida do envio. As tarefas previam a marca direto no layout, mas ela precisa mudar na hora da escolha.
- **Conta conferida antes de enviar:** a rota grava na conta da sessão, que pode já ser outra no aparelho. Por isso, o aparelho pergunta antes de quem é a sessão e só envia se for a mesma conta.
- **Uso do `GET`:** ao reconectar ou ao abrir `/offline` com internet, o aparelho sem nada pendente pergunta à conta o tema que vale.
- **Quando tenta de novo:** ao reconectar, ao abrir o app e antes de sair. Se a conexão voltar com um envio ainda falhando, há outra tentativa em seguida. Cada envio tem prazo de 8 segundos.
- **Transição:** a troca usa a View Transition do navegador, que passa a tela inteira de uma aparência à outra em 150 ms, inclusive texturas e janelas. Animar as cores de cada elemento deixaria os textos atrasados. Em navegador sem o recurso, a troca é imediata.
- **Barra do navegador:** `ThemeSync` põe a cor em uso antes das que vieram na página, porque o navegador usa a primeira que vale, e a retira ao sair do app.
- **Amostras no seletor:** cada opção mostra uma folha do fichário nas cores do tema. `data-palette` aplica os próprios tokens à amostra, sem repetir cores.
- **`/offline`:** o seletor fica em um botão “Tema”, no cabeçalho, para não depender de rolar a coleção. O botão e “Conta” usam o mesmo componente, `HeaderMenu`.
- **Aviso de pendência:** enquanto a escolha não chega à conta, o seletor diz que ela já vale no aparelho e vai para a conta quando houver conexão (REQ-IFC-03).
- **Precisão da hora:** o tempo de rede do envio conta como parte da escolha. Duas escolhas em aparelhos diferentes, com menos de um instante entre elas, podem se inverter.

## Decisões do dono do projeto

### Já decidido

Em 22/12/2026: dois temas e a opção de seguir o sistema; escolha guardada na conta e possível sem internet; vale a mais recente; seletor no menu da conta e na tela sem internet; páginas públicas seguem o dispositivo.

### P1. Nomes no menu

**Decisão em 22/12/2026: A.**

- **A. “Escuro: Obsidiana & champanhe” e “Claro: Galeria de colecionador” (escolhida).** Dá para entender sem conhecer os nomes.
- B. Só os nomes dos temas.

### P2. Escolha não enviada quando outra conta entra no aparelho

**Decisão em 22/12/2026: A.**

- **A. É descartada (escolhida).** O app já apaga tudo da conta anterior nessa troca, e a perda é só uma preferência de tema.
- B. Fica guardada até a primeira conta voltar. Exige manter no aparelho dados de quem saiu.

## Riscos e compensações

- **O relógio do aparelho pode mudar entre a escolha e o envio** → o tempo decorrido sai errado só nessa escolha, e a próxima a corrige.
- **Ao abrir o app com uma escolha pendente, o servidor ainda mostra o tema antigo** → o aparelho aplica a escolha assim que a tela carrega e a envia. Pode haver uma troca visível, uma única vez.
- **Os valores escuros valem em dois casos, pelo dispositivo e pela escolha** → ficam juntos em `globals.css`, e o teste de contraste da `interface-foundation` cobre ambos.
- **O navegador pode recusar o `localStorage`** → a escolha vale enquanto a página está aberta e, com conexão, fica salva na conta.

## Plano de migração

1. A migration só acrescenta campos opcionais. Contas existentes começam sem escolha e seguem o dispositivo.
2. Para reverter, volta-se o código. Os campos podem ficar no banco sem efeito.
