# Tarefas: home-page

> Segue o design aprovado em 23/12/2026. Só começa depois de a `interface-foundation` ser concluída, pouco antes de publicar o app [P4]. As marcas [P1] a [P4] remetem às decisões em `design.md`.
>
> Em cada tarefa, escrever primeiro o teste indicado, vê-lo falhar, implementar o mínimo e vê-lo passar. Textos visíveis ficam em `src/messages/pt-BR.json`.

## 1. Cartas do dia

- [ ] 1.1 **Guardar na base os sinais de Universes Beyond e de aviso de conteúdo (REQ-HOM-05) [P1].**
  - Arquivos: alterar `prisma/schema.prisma`; gerar a migration com `npm run db:migrate -- --name sinais_das_cartas`; alterar `src/server/cards/scryfall.ts`, `src/server/cards/scryfall.test.ts`, `src/server/cards/sync.ts`, `tests/support/scryfall-cards.json` e `tests/integration/cards.test.ts`.
  - Não fazer junto com outra change que mude o `schema.prisma`, como a `selectable-themes`.
  - Teste que falha primeiro: unidade, uma carta com `universesbeyond` em `promo_types` é marcada, inclusive sem o selo triangular; uma com `content_warning` também; sem os campos, os dois são falsos; integração, uma base da versão anterior é recarregada e passa a ter os sinais, e a coleção não muda.
  - Verificar: `npm test`, `npm run test:integration` e `./scripts/testar-compose.sh` passam.

- [ ] 1.2 **Sortear as cartas do dia (REQ-HOM-03, 04 e 05) [P1].**
  - Arquivos: criar `src/server/cards/showcase.ts` e `tests/integration/showcase.test.ts`; alterar `tests/support/cards.ts`.
  - Interface: uma função que recebe só a hora atual, para os testes, e devolve até oito cartas com nome e imagem, na ordem dos bolsos.
  - Teste que falha primeiro: em 60 dias seguidos, cada folha tem quatro cartas em português e quatro em inglês, um Sol Ring e uma de Universes Beyond em bolsos diferentes, sem repetir carta; a mesma data dá sempre o mesmo resultado, e o dia vira à meia-noite de Brasília; fichas, terrenos básicos, cartas de duas partes, com aviso de conteúdo, sem imagem boa ou substituídas nunca aparecem; o sorteio volta ao começo quando passa do último id; se faltar um grupo, vêm os outros, e o resultado é refeito na próxima visita; com a base vazia ou o banco fora do ar, a lista vem vazia, sem erro; cadastrar coleções não muda o resultado.
  - Verificar: `npm run test:integration` passa e, na base real, o primeiro sorteio do dia leva menos de 300 ms.

## 2. Página

- [ ] 2.1 **Mostrar a apresentação e a folha (REQ-HOM-01 e 02) [P2, P3].**
  - Arquivos: criar `src/components/home/binder-sheet.tsx`; alterar `src/app/(site)/page.tsx`, `src/messages/pt-BR.json`, `tests/support/cards.ts` e `tests/e2e/home.spec.ts`.
  - Teste que falha primeiro: com 1.440 por 900 px, as oito cartas do dia e o bolso vazio aparecem inteiros ao lado do texto, sem rolar; com 360 por 640 px, título, frase e as duas ações aparecem sem rolar, a folha vem abaixo em três colunas e a página não rola para o lado; a frase não cita decks; a folha não é anunciada por leitores de tela nem recebe foco; quem já entrou vai para a coleção.
  - Verificar: `npm run build && npm run test:e2e` passa em PC e celular, e capturas nas duas aparências vão no PR.

- [ ] 2.2 **Manter a página sem cartas ou imagens (REQ-HOM-03).**
  - Arquivos: alterar `src/components/home/binder-sheet.tsx`, `src/app/(site)/page.tsx` e `tests/e2e/home.spec.ts`.
  - Teste que falha primeiro: com uma imagem que não abre, o bolso mostra o nome da carta e os outros não mudam; sem nenhuma carta para sortear na base, aparecem só o texto e as ações, sem folha e sem erro.
  - Verificar: `npm run build && npm run test:e2e` passa em PC e celular.

## 3. Verificação final

- [ ] 3.1 **Registrar a change em `openspec/project.md`.** Incluir a `home` na tabela de specs e a `home-page` na de changes, e citar a página inicial na pendência "Regras de uso do Scryfall". Verificar: `openspec validate --all` sem erros.
- [ ] 3.2 **Conferir no aparelho.** O dono do projeto abre a página inicial pelo `./scripts/celular.sh`, sem entrar na conta, no claro e no escuro. Verificar: resultado e data registrados aqui.
- [ ] 3.3 Conferir cada cenário de REQ-HOM-01 a 05 contra o que foi entregue e rodar todas as verificações do `AGENTS.md`. Verificar: lista no PR com o teste de cada um e `openspec validate --all` sem erros.
