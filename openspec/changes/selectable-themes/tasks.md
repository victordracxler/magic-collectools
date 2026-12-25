# Tarefas: selectable-themes

> Segue o design aprovado em 22/12/2026. Só começa depois de a `interface-foundation` ser concluída e arquivada: ela entrega as cores, o menu da conta e a spec `interface`, que esta change altera. As marcas [P1] e [P2] remetem às decisões em `design.md`.
>
> Em cada tarefa, escrever primeiro o teste indicado, vê-lo falhar, implementar o mínimo e vê-lo passar. Textos visíveis ficam em `src/messages/pt-BR.json`.

## 1. Preferência na conta

- [x] 1.1 **Guardar o tema na conta e criar a rota (REQ-THE-02 e 04).**
  - Arquivos: alterar `prisma/schema.prisma`; gerar a migration com `npm run db:migrate -- --name preferencia_tema`; criar `src/server/theme.ts`, `src/app/api/conta/tema/route.ts` e `tests/integration/theme-preference.test.ts`.
  - Interface: `PUT` recebe o tema e há quanto tempo a escolha foi feita; `GET` e `PUT` devolvem o tema que vale.
  - Teste que falha primeiro: conta sem escolha devolve vazio; os três valores são aceitos e outro é recusado; `system` fica salvo como escolha; uma conta não lê nem muda a de outra; sem sessão, 401; uma escolha feita antes da salva não a substitui, e a resposta traz a salva; tempo negativo conta como zero.
  - Verificar: `npm run test:integration` passa.

## 2. Aplicação e seletor

- [x] 2.1 **Aplicar o tema à página inteira (REQ-THE-01 e 02, REQ-IFC-05).**
  - Arquivos: criar `src/lib/theme.ts` e `src/lib/theme.test.ts`; alterar `src/app/globals.css`, `src/app/(app)/layout.tsx` e `src/lib/contrast.test.ts`; criar `tests/e2e/theme.spec.ts`.
  - Teste que falha primeiro: unidade, sem escolha ou com `system` não há marca, e cada tema tem a sua; ponta a ponta, com o dispositivo no claro e o tema escuro salvo, a coleção já chega escura do servidor, inclusive em janelas abertas e na cor da barra do navegador, e a página de entrar continua clara; com `system`, tudo segue o dispositivo.
  - Verificar: `npm test` confirma o contraste nos dois temas, também quando escolhidos, e `npm run build && npm run test:e2e` passa.

- [x] 2.2 **Criar o seletor no menu da conta (REQ-THE-01, 02 e 05) [P1].**
  - Arquivos: criar `src/components/account/theme-picker.tsx`; alterar `src/components/account/account-menu.tsx`, `src/app/globals.css`, `src/messages/pt-BR.json` e `tests/e2e/theme.spec.ts`.
  - Teste que falha primeiro: o menu da conta, no PC, e “Mais”, no celular, mostram as três opções, com claro e escuro escritos e a atual marcada; escolher por teclado muda a tela na hora e continua valendo ao recarregar e em outro navegador da mesma conta; há transição só nessa troca, nenhuma com movimento reduzido e nenhuma entre coleção, detalhe e comparação.
  - Verificar: `npm run build && npm run test:e2e` passa em PC e celular.

## 3. Escolha sem internet

- [x] 3.1 **Guardar a escolha no aparelho (REQ-THE-03) [P2].**
  - Arquivos: criar `src/lib/offline/theme-choice.ts` e `src/lib/offline/theme-choice.test.ts`; alterar `src/lib/offline/store.ts` e `src/lib/offline/store.test.ts`.
  - Teste que falha primeiro: uma nova escolha substitui a pendente; o tempo decorrido é calculado no envio; se o envio falhar, ela continua pendente; a de uma conta não é enviada na sessão de outra; sair ou entrar com outra conta a apaga; sem `localStorage`, nada quebra.
  - Verificar: `npm test` passa.

- [x] 3.2 **Escolher em `/offline` e enviar ao reconectar (REQ-THE-03 e 04, REQ-PLA-04).**
  - Arquivos: criar `src/components/offline/theme-sync.tsx`; alterar `src/app/offline/page.tsx`, `src/app/(app)/layout.tsx`, `src/components/account/theme-picker.tsx`, `src/components/account/sign-out-button.tsx`, `src/messages/pt-BR.json`, `tests/e2e/theme.spec.ts` e `tests/e2e/offline.spec.ts`.
  - Teste que falha primeiro: sem rede, cada uma das três opções vale na hora e continua valendo ao reabrir `/offline`, que já aparece no tema certo; ao reconectar, chega à conta; uma escolha antiga enviada depois de outra mais nova não vence, e o aparelho passa a usar a mais nova; com o relógio do aparelho um ano adiantado, uma escolha posterior em outro aparelho ainda vale; em um aparelho sem conta, o seletor não aparece; sair envia a escolha pendente antes de apagá-la; editar a coleção continua indisponível.
  - Verificar: `npm run build && npm run test:e2e` passa em PC e celular.

## 4. Verificação final

- [x] 4.1 **Conferir no aparelho.** O dono do projeto troca o tema pelo `./scripts/celular.sh`, com e sem internet. Verificar: resultado e data registrados aqui.
  - Resultado: em 25/12/2026, o dono do projeto testou no celular, pelo link do script, e funcionou.
- [ ] 4.2 Conferir cada cenário das specs desta change contra o que foi entregue e rodar todas as verificações do `AGENTS.md`. Verificar: lista no PR com o teste de cada um e `openspec validate --all` sem erros.
