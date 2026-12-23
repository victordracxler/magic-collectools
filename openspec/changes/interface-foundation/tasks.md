# Tasks: interface-foundation

> Segue o design aprovado em 22/12/2026. As marcas [P1] a [P3] remetem às decisões em `design.md`.
>
> **Como executar:** pela etapa `openspec-apply-change`, uma tarefa por vez: escrever o teste citado, vê-lo falhar, implementar o mínimo e vê-lo passar. As telas de referência estão em `docs/interface/`. Textos visíveis ficam em `src/messages/pt-BR.json`.

## 1. Base visual

- [x] 1.1 **Criar os tokens de cor das duas aparências (REQ-IFC-04 e 05).**
  - Arquivos: alterar `src/app/globals.css`, `src/app/layout.tsx` e `src/app/manifest.ts`; criar `src/lib/contrast.test.ts`.
  - Teste que falha primeiro: ler os tokens de `globals.css` e conferir, nas duas aparências, 4,5:1 para `ink`, `muted`, `accent` e `danger` sobre `background`, `sheet` e `pocket`, e para cada `on-*` em seu fundo.
  - Verificar: `npm test` passa, e mudar um token para uma cor fraca faz o teste falhar.
- [x] 1.2 **Carregar a fonte a partir do repositório.**
  - Arquivos: criar `src/app/fonts/` com o arquivo da Familjen Grotesk e a licença OFL; alterar `src/app/layout.tsx` e `tests/e2e/offline.spec.ts`.
  - Teste que falha primeiro: sem internet, `/offline` mostra os textos com a fonte do app.
  - Verificar: `npm run build` funciona sem acesso ao Google Fonts, e `npm run test:e2e` passa.
- [x] 1.3 **Aplicar as texturas do fundo [P3].**
  - Arquivos: alterar `src/app/globals.css`; criar as duas imagens em `src/app/`.
  - Teste que falha primeiro: em `tests/e2e/home.spec.ts`, o `body` tem a textura da aparência em uso, no claro e no escuro.
  - Verificar: `npm run test:e2e` passa, e capturas das duas aparências vão no PR.

## 2. Componentes comuns

- [x] 2.1 **Reunir botões, campos, avisos e janelas em `src/components/ui`.**
  - Arquivos: criar `src/components/ui/`; alterar `src/components/collection/ui.tsx`, `src/components/account/ui.tsx` e quem os usa, inclusive `src/app/(site)/page.tsx`.
  - Teste que falha primeiro: em `tests/e2e/home.spec.ts`, no celular, todo botão, campo e link de ação das telas públicas tem ao menos 44 px de altura e foco visível.
  - Verificar: `npm run test:e2e` passa sem mudar textos nem comportamento, e não resta definição repetida de botão ou campo.
- [x] 2.2 **Criar a folha e o bolso de carta.**
  - Arquivos: criar `src/components/ui/sheet.tsx` e `src/components/ui/card-pocket.tsx`; alterar `src/components/collection/collection-grid.tsx`, `card-info.tsx` e `src/components/offline/offline-collection.tsx`.
  - Teste que falha primeiro: em `tests/e2e/collection.spec.ts`, a imagem da carta aparece inteira dentro do bolso, na proporção oficial, na grade e no detalhe.
  - Verificar: `npm run test:e2e` passa, e a grade com 642 itens rola sem travar no perfil "celular".

## 3. Telas atuais na nova base

- [x] 3.1 **Aplicar os tokens às telas de conta e à página inicial (REQ-IFC-05).**
  - Arquivos: alterar `src/app/(site)/`, `src/app/not-found.tsx`, `src/components/account/` e `src/components/site-header.tsx`.
  - Teste que falha primeiro: em `tests/e2e/home.spec.ts`, cada tela pública usa a cor de fundo certa com o dispositivo no claro e no escuro.
  - Verificar: `npm run test:e2e` passa.
- [x] 3.2 **Aplicar os tokens à coleção, aos locais e à consulta sem internet (REQ-IFC-03 e 05).**
  - Arquivos: alterar `src/components/collection/`, `src/components/offline/`, `src/app/(app)/` e `src/app/offline/page.tsx`.
  - Teste que falha primeiro: em `tests/e2e/collection.spec.ts`, a coleção vazia oferece adicionar a primeira carta, e uma falha ao salvar mantém os valores digitados e diz o que falhou; em `offline.spec.ts`, a tela segue a aparência do dispositivo.
  - Verificar: `npm run test:e2e` passa, e `grep -rE "zinc-|dark:" src` não encontra nada.
- [x] 3.3 **Usar as novas larguras de página (REQ-IFC-02) [P1].**
  - Arquivos: alterar `src/components/page-main.tsx`, `src/components/site-header.tsx` e as páginas de `src/app/`.
  - Teste que falha primeiro: com 360 px, nenhuma tela rola para o lado; com 1.440 px, a coleção ocupa mais que os 1.024 px atuais, e os formulários continuam estreitos.
  - Verificar: `npm run test:e2e` passa em desktop e celular.
- [x] 3.4 **Abrir a coleção em grade (REQ-COL-09).**
  - Arquivos: alterar `src/components/collection/use-view-mode.ts`, `tests/e2e/collection.spec.ts` e `tests/e2e/offline.spec.ts`.
  - Teste que falha primeiro: em um aparelho sem escolha guardada, a coleção e a consulta sem internet abrem em grade; depois de escolher a lista e recarregar, abrem em lista.
  - Verificar: `npm run test:e2e` passa em desktop e celular.

## 4. Navegação

- [x] 4.1 **Criar a navegação do PC e o menu da conta (REQ-IFC-01).**
  - Arquivos: criar `src/lib/navigation.ts`, `src/lib/navigation.test.ts`, `src/components/app-navigation.tsx` e `src/components/account/account-menu.tsx`; alterar `src/app/(app)/layout.tsx`, `src/components/site-header.tsx`, `src/messages/pt-BR.json` e os testes que usam a navegação atual.
  - Interface: `AREAS: { href; label; mobile: "bar" | "more" }[]`, na ordem da spec, só com as áreas que têm tela.
  - Teste que falha primeiro: unidade, a área atual é reconhecida também em subpáginas, como `/colecao/adicionar`; ponta a ponta, no PC aparecem Coleção, Locais e Conta, a área atual está marcada com `aria-current`, Decks e Buscar não aparecem, e "Sair" funciona pelo menu.
  - Verificar: `npm test` e `npm run test:e2e` passam.
- [x] 4.2 **Criar a barra do celular (REQ-PLA-13) [P2].**
  - Arquivos: alterar `src/components/app-navigation.tsx`, `src/components/page-main.tsx` e `src/messages/pt-BR.json`; criar `tests/e2e/navigation.spec.ts`.
  - Teste que falha primeiro: no celular, a barra fica no rodapé ao rolar, o centro do scan coincide com o centro da tela, tocar nele mostra o aviso sem sair da página, "Mais" leva a Locais e a "Sair", e o último item de uma coleção longa aparece inteiro acima da barra; no PC, a barra não aparece; em `/offline`, também não.
  - Verificar: `npm run test:e2e` passa em desktop e celular.
- [x] 4.3 **Conferir teclado e movimento (REQ-IFC-04).**
  - Arquivos: alterar `tests/e2e/navigation.spec.ts` e o que os testes apontarem.
  - Teste que falha primeiro: só com o teclado, abrir uma carta e fechá-la devolve o foco a ela; "Mais" e "Conta" abrem, fecham com Esc e devolvem o foco; com movimento reduzido, nenhuma transição roda.
  - Verificar: `npm run test:e2e` passa.

## 5. Verificação final

- [x] 5.1 **Conferir no aparelho.** O dono do projeto abre o app pelo `./scripts/celular.sh`, no modo claro e no escuro. Verificar: ele confirma que a barra não atrapalha o uso com uma mão e que as cores estão como nas referências; resultado e data registrados aqui.
  - Validado pelo dono do projeto em 23/12/2026. Ele conferiu os modos claro e escuro no computador, com o DevTools do navegador simulando um celular; o link do celular não abriu nesse dia, por falha no túnel da Cloudflare.
- [x] 5.2 Conferir cada requisito dos deltas contra o que foi entregue e rodar todas as verificações do `AGENTS.md`. Verificar: lista no PR com o teste de cada um, `openspec validate --all` e gitleaks sem achados.
  - Em 23/12/2026: todos os cenários têm teste, menos "Abrir o scan pela navegação móvel", que depende da `scan-continuous`. O uso restrito da cor de destaque foi conferido no código. Três exigências sem teste próprio ganharam um em `navigation.spec.ts` e `home.spec.ts`. Verificações do `AGENTS.md` sem falhas; a lista vai na descrição do PR.

## Workflow follow-up

- Arquivar após o merge, pela etapa `openspec-archive-change`; o delta cria a spec `interface` e acrescenta o REQ-PLA-13 à `platform` e atualiza o REQ-COL-09 na `collection`.
