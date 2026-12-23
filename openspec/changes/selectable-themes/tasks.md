# Tasks

> **Pré-requisitos:** aprovação do design, registrada com a data no topo de `design.md`, e a `interface-foundation` concluída, que entrega as cores, as texturas e o menu da conta.

## 1. Persistência e API da preferência

- [ ] 1.1 Escrever primeiro `tests/integration/theme-preference.test.ts` para ausência de preferência, valores `system`/`obsidianChampagne`/`collectorGallery`, isolamento entre contas, rejeição sem sessão e atualização fora de ordem; depois acrescentar a preferência opcional e sua data em `prisma/schema.prisma`, gerar a migration com `npm run db:migrate -- --name preferencia_tema` e implementar `GET`/`PUT /api/conta/tema` em `src/app/api/conta/tema/route.ts`. Verificar com `npm run test:integration` que `system` é persistido como escolha explícita e contas existentes continuam sem escolha explícita.

## 2. Aplicação global e seleção acessível

- [ ] 2.1 Criar primeiro testes em `src/lib/theme.test.ts` para preferência do sistema, opção explícita `system` e os dois temas fixos; implementar a resolução da escolha e a aplicação inicial em `src/lib/theme.ts` e `src/app/layout.tsx`. Verificar com `npm test` que páginas públicas seguem o sistema e a conta autenticada aplica sua opção.
- [ ] 2.2 Criar primeiro cenários em `tests/e2e/theme.spec.ts` para os dois temas, a opção “Seguir o tema do sistema” e páginas públicas; fazer `data-theme` selecionar os tokens existentes em `src/app/globals.css`, acrescentar a escolha ao menu em `src/components/account/account-menu.tsx`, o seletor offline em `src/app/offline/page.tsx`, e os textos em `src/messages/pt-BR.json`. Verificar com `npm run build && npm run test:e2e` a escolha por teclado, no PC e em “Mais” no celular, a cor da barra do navegador, a transição só ao trocar tema e ausência de animação coleção → detalhe → comparação; `npm test` confirma o contraste nos dois temas.

## 3. Alteração offline e sincronização entre dispositivos

- [ ] 3.1 Escrever primeiro `src/lib/offline/theme-queue.test.ts` para aplicação imediata, substituição de escolhas pendentes da mesma conta e isolamento por conta; implementar a fila específica de tema em `src/lib/offline/theme-queue.ts`, sem incluir alterações da coleção. Verificar com `npm test` os casos offline, reconexão e troca de conta.
- [ ] 3.2 Acrescentar cenários a `tests/e2e/theme.spec.ts` para escolher qualquer uma das três opções sem rede, sincronizar ao reconectar e rejeitar uma escolha explícita anterior que chegue depois, inclusive “Seguir o tema do sistema”; integrar o envio da fila em `src/components/offline/` e `src/app/(app)/layout.tsx`, mantendo a preferência vinculada à sessão correta. Verificar com `npm run build && npm run test:e2e` todos os cenários de `REQ-THE-03`, `REQ-THE-04` e da exceção offline de `REQ-PLA-04`.

## 4. Verificação integrada

- [ ] 4.1 Executar `npm run lint && npm run format:check && npm run typecheck && npm test`, `npm run test:integration`, `npm run build && npm run test:e2e` e `openspec validate --all`; revisar que todos os cenários de `specs/themes/spec.md` e `specs/platform/spec.md` têm cobertura e que o offline da coleção continua somente leitura.
