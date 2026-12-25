# AGENTS.md

Instruções para agentes de IA que trabalham neste repositório, em qualquer ferramenta.

O Magic Collectools organiza coleção e decks de Magic: The Gathering, no PC pelo navegador e no celular como PWA. É um app Next.js com PostgreSQL, desenvolvido por especificação com OpenSpec. O repositório é **público**.

## Regras que valem sempre

1. **Sem change aprovada, não há código.** Só o dono do projeto aprova, de forma explícita. Correções triviais (typo, link quebrado) dispensam change.
2. **Implemente só as tarefas da change.** O que notar fora do escopo, relate; não corrija junto.
3. **Não invente regra de negócio.** Se nenhum documento define, pergunte. Se a implementação exigir mudar uma regra, pare e proponha a mudança na spec antes.
4. **Nenhum segredo ou dado pessoal** em código, artefatos, commits, logs ou mensagens de erro. Não exiba o conteúdo do `.env`.
5. **Escreva em português do Brasil:** artefatos, textos da interface, comentários, commits e PRs. Identificadores no código ficam em inglês; rotas e nomes de testes, em português.
6. **Push, PR, merge e arquivamento** só quando a pessoa pedir. Nunca commite direto em `main`.
7. **Relate o que verificou de verdade.** Teste que não rodou ou que depende de celular ou cartas reais é pendência, não tarefa concluída.

## Onde está cada informação

Leia o que a tarefa pede, não tudo.

| Para saber | Leia |
|---|---|
| O comportamento exigido (**fonte da verdade**) | `openspec/specs/<capacidade>/spec.md` |
| Visão, escopo do MVP, glossário e pendências | `openspec/project.md` |
| Limites do MVP e regras para escrever artefatos | `openspec/config.yaml` |
| O que está em andamento | `openspec list` e `openspec/changes/<change>/` |
| Por que a base técnica é assim | `openspec/changes/archive/2026-12-22-mvp-foundation/design.md` |
| Como rodar, problemas comuns, regras de PR | `README.md` |
| História de usuário, RN e CA de origem | `docs/magic-collectools-app-final.pdf` |

`docs/mvp-draft.md` é só histórico. Se dois documentos divergirem, vale a spec; aponte a divergência, não a resolva em silêncio.

## Fluxo com OpenSpec

Se a sua ferramenta tiver a skill da etapa, use-a. A instalação padrão não traz todas; na falta de uma, siga a CLI. O CI usa a versão 2.4.2; sem instalação global, troque `openspec` por `npx --yes @fission-ai/openspec@2.4.2`.

| Etapa | Skill | CLI |
|---|---|---|
| Ver a situação | `openspec` | `openspec list` e `openspec status --change <change>` |
| Investigar | `openspec-explore` | (sem comando) |
| Criar uma change | `openspec-propose` | `openspec new change <change>` |
| Escrever o artefato que falta | `openspec-continue-change` | `openspec instructions <artefato> --change <change>` |
| Implementar | `openspec-apply-change` | `openspec instructions apply --change <change>` |
| Conferir | `openspec-verify-change` | `openspec validate --all` |
| Arquivar | `openspec-archive-change` | `openspec instructions archive --change <change>` |

**Antes de implementar,** confirme que:

- `openspec status` mostra os quatro artefatos prontos: `proposal`, `specs`, `design` e `tasks`;
- a aprovação está registrada no topo do `design.md`, com a data. Ter `tasks.md` não significa estar aprovada.

**Ao implementar,** marque cada tarefa em `tasks.md` só depois de fazer a verificação que ela descreve. Registre no `design.md` qualquer decisão técnica que mudar.

**Particularidades daqui:**

- As specs permanentes já contêm os requisitos do MVP. Por isso, os deltas `ADDED` geram o aviso de que o arquivamento seria recusado; siga `operations.archive` em `openspec/config.yaml`.
- Os cenários usam Dado/Quando/Então, então os avisos da CLI sobre GIVEN/WHEN/THEN são esperados. Erros não são.

**Com outra ferramenta de planejamento,** o plano dela é rascunho: requisitos, decisões e tarefas precisam terminar na change.

## Superpowers junto ao OpenSpec

Quem usa o Superpowers (Claude Code, Copilot CLI e afins) segue esta divisão: o OpenSpec é a fonte da verdade e o Superpowers é a camada de execução. As instruções deste arquivo têm precedência sobre as skills, então é aqui que os caminhos padrão delas são redirecionados. **Nunca crie artefatos em `docs/superpowers/`** nem plano paralelo fora da change.

- **`brainstorming`:** o design aprovado vai para `openspec/changes/<change>/design.md`, com a aprovação e a data no topo, como manda o fluxo acima. Se a conversa mudar escopo ou comportamento, atualize `proposal.md` e os deltas em `specs/` antes de pedir aprovação. Não pergunte o que `openspec/specs/` ou `openspec/config.yaml` já respondem. Para decidir se uma ideia vira change, use `openspec-explore`; não faça duas conversas de design para a mesma change.
- **`writing-plans`:** o plano é o `tasks.md` da change. Cada tarefa nomeia os arquivos, o teste que falha primeiro e como verificar o resultado. Sem arquivo de plano separado.
- **Implementação (`subagent-driven-development`, `executing-plans`, `test-driven-development`):** só pela etapa `openspec-apply-change`, só em change aprovada e só nas tarefas dela, marcando cada checkbox depois da verificação. TDD vale dentro de cada tarefa: teste falhando, código mínimo, teste passando.
- **`systematic-debugging`:** livre para diagnosticar. Se a correção mudar comportamento especificado, pare e proponha a mudança na spec antes do código, como manda a regra 3. Correção trivial dispensa change, como manda a regra 1.
- **Fechamento (`requesting-code-review`, `verification-before-completion`, `finishing-a-development-branch`):** revisão e verificação antes do PR; arquivamento só depois do merge, pela etapa `openspec-archive-change`. Push, PR, merge e arquivamento continuam dependendo de pedido, como manda a regra 6.
- **`using-git-worktrees`:** vale a seção "Vários agentes ao mesmo tempo" deste arquivo, inclusive banco e Mailpit compartilhados e `POSTGRES_DB` próprio por worktree.

## Regras do produto fáceis de violar

- **Alocar carta em deck avisa, mas nunca bloqueia,** mesmo sem cópias suficientes.
- **Todo preço exibido traz fonte e data.** Nunca guardar preço pago nem criar alerta de preço.
- **Foto da câmera nunca é salva,** nem temporariamente em disco. O app só mostra imagens oficiais.
- **Coleção e decks nascem privados.** Nenhuma resposta ou erro revela dados de outra conta.
- **Offline é só leitura** no MVP. A única exceção é a escolha do tema (REQ-THE-03).
- **Nada essencial existe só no celular.**
- **Chat interno está fora do projeto,** e scan de várias cartas em uma foto está fora do escopo.

## Mapa do código

| Caminho | Conteúdo |
|---|---|
| `src/app/(site)` e `src/app/(app)` | Páginas públicas e páginas que exigem login |
| `src/app/api` | Rotas de API |
| `src/server` | Só servidor: contas, sessão, banco, e-mail e variáveis de ambiente |
| `src/lib` | Regras e funções usadas no navegador ou nos dois lados |
| `src/lib/offline` e `src/sw.ts` | Cópia da coleção no aparelho e service worker |
| `src/components` | Componentes, por assunto |
| `src/messages/pt-BR.json` | Todos os textos visíveis, inclusive os de e-mail |
| `prisma` | Schema e migrations |
| `tests/integration`, `tests/e2e` e `tests/support` | Testes com banco real, testes no navegador e apoio |

Testes de unidade ficam ao lado do código, como `*.test.ts`. O adaptador de preços irá em `src/server/pricing` e a câmera em `src/scan`, isolados do resto.

## Convenções do código

- **Autorização:** toda página protegida chama `requireUser()`, mesmo com o layout já chamando; toda rota de API protegida usa `withUser()`. Ambas estão em `src/server/session.ts`. Filtre as consultas pelo usuário da sessão, nunca por um id vindo do cliente.
- **Servidor:** módulos em `src/server` começam com `import "server-only"`. Acesse o banco com `getDb()`.
- **Textos:** use `next-intl` e o catálogo. O lint recusa texto fixo em componentes.
- **Erros:** a API devolve um código, e a interface o traduz.
- **Variáveis de ambiente:** declare em `src/server/env.ts`, no `.env.example` e, se o container precisar, no `docker-compose.yml`. Erros citam o nome da variável, nunca o valor.
- **Cache:** o service worker nunca guarda página com sessão nem resposta de `/api`.
- **Snapshot offline:** ao mudar o formato, aumente `SNAPSHOT_VERSION` em `src/lib/offline/snapshot.ts`.
- **Banco:** mude `schema.prisma` e gere a migration com `npm run db:migrate -- --name <nome>`. Nunca edite uma migration já aplicada. Não edite `src/generated`.
- **Comentários:** só para o porquê que o código não mostra.

### Dependências

As versões são exatas, sem `^`. Não atualize nem acrescente pacotes fora do que a change prevê. Três estão presas de propósito:

- **TypeScript 6 e ESLint 9:** o `eslint-config-next` atual não aceita os mais novos.
- **Prisma 7:** instale `prisma` e `@prisma/client` sempre na mesma versão; a tag `latest` já apontou para um release candidate da 8.

O Next.js 16 pode diferir do que você conhece. A documentação da versão instalada está em `node_modules/next/dist/docs`.

## Comandos e verificação

Requer Node.js 24, Docker e um `.env` preenchido (veja o README). Prepare o ambiente com:

```bash
npm ci
docker compose up -d --wait db mailpit
npm run db:deploy
```

Rode o que corresponde à sua mudança e, antes de um PR, tudo:

| Mudança | Verificação |
|---|---|
| Qualquer código | `npm run lint && npm run format:check && npm run typecheck && npm test` |
| Servidor, API, banco ou e-mail | `npm run test:integration` |
| Telas, offline ou service worker | `npm run build && npm run test:e2e` |
| Docker, migrations ou variáveis | `./scripts/testar-compose.sh` |
| Arquivos em `openspec/` | `openspec validate --all` |

- Os testes ponta a ponta usam o build de produção: sem um novo `npm run build`, testam código antigo.
- Integração e ponta a ponta usam bancos próprios (`_test` e `_e2e`) e não tocam nos dados de desenvolvimento.
- `docker compose down -v` **apaga o banco** local. Não rode sem a pessoa pedir.
- Teste o comportamento, com banco e e-mail reais; não os simule.

## Quando a pessoa pedir para rodar o app

Faça os passos você mesmo e responda com o link; não devolva instruções para ela executar.

| Pedido | O que rodar | Link |
|---|---|---|
| Testar no celular | `./scripts/celular.sh` | O que o script mostrar em "Abra no celular" |
| Usar no computador | `docker compose up -d --build --wait app mailpit` | http://localhost:3000 |
| Fechar o link do celular | `./scripts/celular.sh parar` | |

- O pedido de link para o celular já autoriza abrir o túnel. Sem esse pedido, não abra: ele deixa o app acessível pela internet.
- O primeiro build demora mais que os seguintes. O script termina sozinho e deixa o app e o túnel no ar.
- Rode de novo após mudar o código: o link continua o mesmo enquanto o túnel estiver aberto.
- Não altere `BETTER_AUTH_URL` no `.env`; o script cuida do endereço.
- Se a porta 3000 estiver ocupada por um `npm run dev` que você não iniciou, pergunte antes de encerrá-lo.
- Na resposta, mande o link, diga que o e-mail de confirmação de uma conta nova chega em http://localhost:8025, no computador, e lembre de pedir para fechar o link ao terminar.

## Vários agentes ao mesmo tempo

- **Um agente por pasta.** Para trabalho paralelo, cada um usa seu `git worktree` e sua branch.
- **Uma change por agente.** Em uma mesma change, divida por grupos de `tasks.md` que não mexam nos mesmos arquivos.
- **Um agente por vez** altera `prisma/schema.prisma` e as migrations. `src/messages/pt-BR.json` e `package-lock.json` também geram conflitos: mantenha as mudanças pequenas.
- **Banco e Mailpit são compartilhados.** Suba-os só na pasta principal; em outro worktree, o Compose criaria um segundo ambiente nas mesmas portas. No `.env` de cada worktree, use um `POSTGRES_DB` próprio.
- **Um por vez** roda `test:e2e` (porta 3100) e `testar-compose.sh`, que usam portas fixas.
- **O estado fica no repositório, não na conversa.** Ao passar o trabalho adiante, deixe `tasks.md` atualizado, as decisões no `design.md` e diga o que falta, o que falhou e o que não foi verificado.

## Git e pull requests

- **Branch:** a partir de `main`, `change/<change>`, com sufixo se houver vários PRs (`change/mvp-foundation-docker`), ou `fix/<assunto>` para correções triviais.
- **Commits:** [convencionais](https://www.conventionalcommits.org/pt-br/v1.0.0-beta.4/), curtos, com o tipo em inglês e a descrição em português, começando pelo verbo: `feat(colecao): adiciona itens`. Tipos: `feat`, `fix`, `docs`, `test`, `refactor`, `perf`, `build`, `ci` e `chore`. Mudança incompatível leva `!` antes dos dois-pontos e um rodapé `BREAKING CHANGE:`.
- **PR:** título `change(<change>): <resumo>`. Um PR nunca mistura changes, e cada um deixa `main` funcionando. A descrição está detalhada no README, em "Issues e pull requests".
- **Antes de publicar,** leia o diff inteiro em busca de segredos e dados pessoais.
