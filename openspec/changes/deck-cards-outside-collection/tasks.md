# Tasks: deck-cards-outside-collection

> Segue o design aprovado em 25/12/2026. Cada tarefa: escrever o teste citado, vê-lo falhar, implementar e vê-lo passar.

## 1. Design e plano

- [x] 1.1 **Aprovação do design pelo dono do projeto**, com P1 a P5 respondidas. Verificado: aprovação e data no topo de `design.md`.
- [x] 1.2 Ajustar os deltas às escolhas e detalhar as tarefas. Verificado: `openspec validate --all` sem erros.

## 2. Dados e regras

- [x] 2.1 **Criar a tabela e as gravações do deck (REQ-DEC-13 e 16) [P2].**
  - Arquivos: `prisma/schema.prisma`, a migration `cartas_fora_da_colecao`, `src/server/decks/cards.ts`, `src/app/api/decks/[id]/cartas/route.ts`, `tests/support/` e `tests/integration/decks.test.ts`.
  - Teste que falha primeiro: adicionar pela carta grava a impressão mais nova com imagem em inglês, e a coleção não muda; somar, ajustar, mover, designar comandante e retirar funcionam como nas outras; o limite de dois comandantes conta as duas origens; carta inexistente responde 404.
  - Verificar: `npm run test:integration` e `./scripts/testar-compose.sh`.
- [x] 2.2 **Mostrar as duas origens no deck (REQ-DEC-16) [P1].**
  - Arquivos: `src/lib/deck-view.ts`, `src/lib/deck-rules.ts`, `src/server/decks/decks.ts`, `src/server/collection/items.ts`, `src/server/cards/comparison.ts` e os testes deles.
  - Teste que falha primeiro: a carta de fora vem com `copy` nulo e conta nas regras, somada à da coleção; o terreno básico não é marcado; a comparação cita o deck.
  - Verificar: `npm test` e `npm run test:integration`.
- [x] 2.3 **Usar sozinho as cópias livres e manter a carta ao remover (REQ-DEC-16 e REQ-COL-05) [P3, P4].**
  - Arquivos: criar `src/server/collection/outside.ts`; alterar `src/server/collection/items.ts`, `src/server/decks/cards.ts` e os testes de integração.
  - Teste que falha primeiro: com 4 de fora, cadastrar 3 de outra edição deixa 3 alocadas e 1 de fora; não usa cópia de outro deck; segue a ordem do design; o comandante continua comandante; remover o item deixa a carta no deck, e cadastrá-la de novo a traz de volta; nada passa de uma conta para outra.
  - Verificar: `npm run test:integration`.
- [x] 2.4 **Cadastrar na coleção e pôr no deck em uma só gravação (REQ-DEC-16) [P5].**
  - Arquivos: `src/server/collection/items.ts`, `src/server/decks/cards.ts` e `tests/integration/decks.test.ts`.
  - Teste que falha primeiro: o item e a alocação são criados juntos; um idêntico soma; com o deck excluído ou o acabamento inexistente, nada muda.
  - Verificar: `npm run test:integration`.

## 3. Telas

- [x] 3.1 **Buscar em todas as cartas e cadastrar junto (REQ-DEC-13 e 16) [P5].**
  - Arquivos: `src/components/decks/deck-card-picker.tsx`, `src/components/decks/add-with-copy.tsx`, `src/app/(app)/decks/[id]/page.tsx`, `src/lib/deck-client.ts`, `src/messages/pt-BR.json` e `tests/e2e/decks.spec.ts`.
  - Teste que falha primeiro: com a coleção vazia, dá para trocar para "Todas as cartas" e adicionar duas seguidas; ligada a opção, os campos vêm preenchidos em inglês, e confirmar cria o item e a alocação; em falha, o que foi preenchido continua.
  - Verificar: `npm run build && npm run test:e2e`, em PC e celular.
- [x] 3.2 **Mostrar a marca e a contagem (REQ-DEC-16 e REQ-COL-05) [P1, P4].**
  - Arquivos: `src/components/decks/deck-status.tsx`, `src/components/decks/deck-cards.tsx`, `src/components/decks/deck-page.tsx`, `src/components/decks/deck-card-detail.tsx`, `src/components/ui/card-pocket.tsx`, `src/messages/pt-BR.json` e `tests/e2e/decks.spec.ts`.
  - Teste que falha primeiro: a marca aparece na lista e na grade, e não em Forest; banida e de fora mostra as duas; cadastrar a carta a retira; remover da coleção avisa que ela continua no deck e a marca.
  - Verificar: `npm run build && npm run test:e2e`, em PC e celular e nos dois temas.

## 4. Verificação final

- [x] 4.1 Conferir cada cenário do delta, o README e `openspec/project.md`. Verificado: lista em https://github.com/victordracxler/magic-collectools/pull/47.
- [x] 4.2 O dono do projeto completa um deck real com terrenos básicos e uma carta que não tem. Verificado no PC pelo dono do projeto em 25/12/2026, com tudo certo. No celular, só os testes automáticos rodaram.

### Cenários conferidos

Para copiar no PR (tarefa 4.1).

| Cenário | Teste |
|---|---|
| REQ-DEC-13 · Várias em sequência | e2e "continua aberta, com o foco na busca e a carta já no deck" |
| REQ-DEC-13 · A partir da carta | e2e "CA-DEC-03: com dois decks criados pela tela, mostra as quantidades em cada um" |
| REQ-DEC-13 · Ainda sem decks | e2e "sem decks, oferece criar o primeiro e continua na carta" |
| REQ-DEC-13 · Buscar em todas as cartas, e REQ-DEC-16 · Carta que não tenho e terreno básico | e2e "com a coleção vazia, adiciona terrenos básicos e outra carta, e só ela é marcada"; integração "entra a edição mais nova com imagem, em inglês, e a coleção não muda" |
| REQ-DEC-16 · Fora da coleção e banida | e2e "banida e fora da coleção mostra as duas marcas" |
| REQ-DEC-16 · Adicionar também à coleção e falha ao cadastrar | e2e "adicionar também à coleção: os campos vêm em inglês, e a carta entra nos dois"; integração "adicionar também à coleção grava o item e a alocação juntos, ou nenhum dos dois" |
| REQ-DEC-16 · Passei a ter a carta | integração "cadastrar cópias, de qualquer edição, tira as de fora até onde der"; e2e "cadastrar a carta tira a marca, e removê-la da coleção a traz de volta" |
| REQ-DEC-16 · Cópias já usadas em outro deck | integração "ao adicionar, usa as cópias livres antes e nunca as de outro deck" |
| REQ-COL-05 · Remover item alocado | integração "remover da coleção deixa a carta no deck, e cadastrá-la de novo a traz de volta"; e2e "cadastrar a carta tira a marca, e removê-la da coleção a traz de volta" |
