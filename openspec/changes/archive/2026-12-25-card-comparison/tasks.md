# Tasks: card-comparison

> Segue o design aprovado em 22/12/2026 e só começa depois de concluída a `interface-foundation`; a
> `collection-core` já está pronta. As telas de referência estão em `docs/interface/`. As marcas [P1] a [P7] remetem às decisões em `design.md`.
>
> **Como executar:** pela etapa `openspec-apply-change`, uma tarefa por vez: escrever o teste citado, vê-lo
> falhar, implementar o mínimo, vê-lo passar e fazer um commit. Antes do PR, rodar todas as verificações do
> `AGENTS.md`.

## 1. Design e plano

- [x] 1.1 Escrever `proposal.md`, `design.md`, o delta e este plano, e incluir a change em `openspec/project.md`, no README e na `global-search`. Verificado: `openspec validate --all` sem erros.
- [x] 1.2 **Aprovação do design pelo dono do projeto**, com P1 a P5 respondidas. Verificado: aprovação e data no topo de `design.md`.
- [x] 1.3 [P3] Acrescentar em `pricing-ligamagic/tasks.md` a linha de preço na comparação, com fonte e data. Verificado: tarefa 2.4 dela, que cita a decisão P3.

## 2. Comparação

- [x] 2.1 **Montar os dados da comparação (REQ-CMP-03, 04 e 05).**
  - Arquivos: criar `src/server/cards/comparison.ts` e `tests/integration/comparison.test.ts`.
  - Interface: `COMPARISON_MAX = 4`, em `src/lib/cards.ts`; `getComparison(userId: string, ids: string[]): Promise<{ cards: ComparedCard[]; ignored: number }>`; `ComparedCard = { id; pt: CardSide | null; en: CardSide | null; owned: number; decks: { name; quantity }[] }`; `CardSide = { name; faces: CardFace[]; imageUrl; imageBackUrl }`.
  - Teste que falha primeiro: 1 cópia em uma edição e 2 em outra somam 3; sem texto em português na impressão, usa o de outra impressão da mesma carta e, se não houver nenhum, `pt` é `null`; duas impressões da mesma carta contam uma vez; id inválido, desconhecido ou além de quatro entra em `ignored`, sem erro; a ordem do endereço é mantida; com o mesmo endereço, outra conta recebe as próprias cópias e os próprios decks.
  - Verificar: `npm run test:integration` passa.
- [x] 2.2 **Mostrar símbolos de mana.**
  - Arquivos: criar `src/lib/mana.ts`, `src/lib/mana.test.ts` e `src/components/cards/mana-text.tsx`; alterar `src/messages/pt-BR.json`.
  - Interface: `splitMana(text: string): (string | { symbol: string })[]`.
  - Teste que falha primeiro: `{2}{G}` vira dois símbolos; `{T}: Adicione {G}.` mantém o texto entre eles; `{G/U}` é um símbolo só; chave sem par continua como texto.
  - Verificar: `npm test` passa, e cada símbolo tem nome para leitor de tela.
- [x] 2.3 **Ver as cartas lado a lado (REQ-CMP-01, 03 e 04) [P1, P2, P6].**
  - Arquivos: criar `src/app/(app)/comparar/page.tsx`, `src/components/cards/comparison-table.tsx` e `tests/e2e/comparison.spec.ts`; alterar `src/messages/pt-BR.json`.
  - Teste que falha primeiro: no celular, duas cartas cabem na tela sem rolar para o lado; no PC, quatro; custo e texto das cartas ficam na mesma linha, com o título à esquerda no PC e acima no celular; carta de duas faces mostra os dois textos e o verso; carta sem português mostra o aviso; "Ver em inglês" muda todas; sem nenhuma carta em decks, a linha de decks não aparece; não existe botão de adicionar a deck (REQ-CMP-05).
  - Verificar: `npm run build && npm run test:e2e` passa, e capturas de celular e PC vão no PR.
- [x] 2.4 **Adicionar e retirar cartas (REQ-CMP-02).**
  - Arquivos: criar `src/components/cards/card-picker.tsx`; alterar `comparison-table.tsx`, `src/components/collection/item-detail.tsx`, `src/lib/navigation.ts`, `tests/e2e/comparison.spec.ts` e `src/messages/pt-BR.json`.
  - Interface: `CardPicker({ sources, exclude, onPick })`, com `sources: ("collection" | "all")[]`; nesta tarefa, só `"collection"`; a 2.5 acrescenta `"all"` e a escolha entre as duas.
  - Teste que falha primeiro: do detalhe de uma carta, "Comparar" abre a comparação com ela; buscar em português acrescenta outra; uma carta em duas edições aparece uma vez na busca; carta já presente não pode ser escolhida; retirar uma mantém as outras; recarregar mantém todas, e Voltar desfaz a última troca; com quatro no PC ou duas no celular, "Adicionar carta" fica indisponível e a tela diz por quê; coleção vazia convida a cadastrar; "Comparar" aparece na navegação do PC e em "Mais" no celular.
  - Verificar: `npm run test:e2e` passa, em desktop e celular.

- [x] 2.5 **Escolher entre a coleção e todas as cartas (REQ-CMP-06) [P7].**
  - Arquivos: criar `src/components/cards/use-card-search.ts`, tirado de `add-card.tsx`; alterar `card-picker.tsx`, `comparison-table.tsx`, `src/components/collection/add-card.tsx`, `src/server/cards/search.ts`, `src/messages/pt-BR.json`, `tests/integration/cards.test.ts` e `tests/e2e/comparison.spec.ts`.
  - Interface: `CardMatch` ganha `cardId`, a impressão da imagem mostrada; sem imagem, a mais nova.
  - Teste que falha primeiro: "Minha coleção" vem marcada e não acha uma carta que a pessoa não tem; "Todas as cartas" acha e a acrescenta, com "Nenhuma cópia"; trocar a origem mantém o nome digitado; a origem escolhida vale para a próxima carta; com a coleção vazia, ainda dá para comparar; carta já presente não pode ser escolhida.
  - Verificar: `npm run test:integration` e `npm run test:e2e` passam, em desktop e celular.

## 3. Verificação final

- [x] 3.1 **Conferir a leitura no celular.** O dono do projeto abre o app pelo `./scripts/celular.sh` e compara duas cartas suas. Verificar: ele confirma que lê os textos sem ampliar; resultado e data registrados aqui.
  - Resultado em 25/12/2026: o dono do projeto confirmou que lê os textos no celular sem ampliar.
- [x] 3.2 Conferir cada requisito do delta contra o que foi entregue e atualizar o README. Verificar: lista no PR com o teste de cada um, `openspec validate --all` e gitleaks sem achados.
  - Feito em 23/12/2026 e refeito em 25/12/2026, com o REQ-CMP-06: conferência, README, `openspec validate --all` e gitleaks (nas mudanças ainda sem commit). A lista abaixo está na descrição do PR.
  - REQ-CMP-01: `comparison.spec.ts`, "duas no celular e quatro no PC cabem sem rolar para o lado" e "cada informação fica em uma linha".
  - REQ-CMP-02: `comparison.spec.ts`, bloco "montar a comparação"; `comparison.test.ts`, bloco "quais cartas entram na comparação".
  - REQ-CMP-03: `comparison.spec.ts`, "carta de duas faces" e "soma as cópias entre edições"; `comparison.test.ts`, bloco "cópias e decks".
  - REQ-CMP-04: `comparison.spec.ts`, "só a carta sem português avisa, e Ver em inglês muda todas"; `comparison.test.ts`, bloco "textos em português e em inglês".
  - REQ-CMP-05: `comparison.spec.ts`, "não oferece adicionar a um deck nem alterar a coleção"; `comparison.test.ts`, "cada conta recebe as próprias cópias e os próprios decks".
  - REQ-CMP-06: `comparison.spec.ts`, "em todas as cartas, acha e compara uma que não está na coleção" e "com a coleção vazia, ainda dá para comparar qualquer carta"; `cards.test.ts`, "aponta a impressão da imagem".

## Workflow follow-up

- Arquivar após o merge, pela etapa `openspec-archive-change`; o delta cria a spec `card-comparison`.
- A `global-search` acrescenta os filtros à busca em todas as cartas (REQ-CMP-06).
