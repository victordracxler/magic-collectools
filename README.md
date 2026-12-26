# Magic Collectools

Organizador de coleção e decks de **Magic: The Gathering** — no PC, pelo navegador, e no celular, por app instalado — com scan contínuo pela câmera e valor da coleção em reais.

> **Status atual:** MVP aprovado em 04/12/2026. As changes [`mvp-foundation`](openspec/changes/archive/2026-12-22-mvp-foundation), [`collection-core`](openspec/changes/archive/2026-12-22-collection-core), [`interface-foundation`](openspec/changes/archive/2026-12-23-interface-foundation), [`collection-binder`](openspec/changes/archive/2026-12-23-collection-binder), [`card-comparison`](openspec/changes/archive/2026-12-25-card-comparison), [`selectable-themes`](openspec/changes/archive/2026-12-25-selectable-themes), [`decks-allocation`](openspec/changes/archive/2026-12-25-decks-allocation), [`deck-cards-outside-collection`](openspec/changes/archive/2026-12-25-deck-cards-outside-collection) e [`global-search`](openspec/changes/archive/2026-12-26-global-search) foram concluídas e arquivadas. Já existem a base do app, o Docker com banco, as contas com e-mail e senha, o app instalável, com consulta sem internet, a coleção (cadastrar, filtrar, editar e guardar cartas em locais, com uma aba para cada local), a busca por nome e filtros, em todas as cartas ou só na coleção, a comparação de cartas lado a lado, os decks (com formato, comandantes e sideboard, aviso quando faltam cópias, etiqueta para o deck incompleto ou ilegal, marca nas cartas com problema e cartas fora da coleção, marcadas como tal) e a base visual e de navegação, com tema claro, escuro ou o do sistema, à escolha de cada conta.

## O problema

O app usado hoje para gerenciar a coleção, o Manabox, não permite organizar a coleção e os decks no computador. Revisar uma coleção de **642 cartas**, montar e ajustar **4 decks** e conferir valores fica lento e confinado à tela do celular.

A ideia é simples: **organizar no PC, escanear no celular**. Nenhuma tarefa essencial de organização pode existir só no celular.

## O que o app faz

- **Coleção:** lista de cartas com quantidade, edição, foil/não-foil, idioma, condição (padrão: Near Mint) e onde está guardada (pasta, caixa ou deck).
- **Decks:** decks de diversos formatos, com o formato especificado por deck; em decks Commander, é possível definir o comandante. Dá para ver, em cada carta, em quais decks ela está.
  - **Alocação por quantidade, com aviso e sem bloqueio:** se a mesma carta for adicionada a decks diferentes e só houver 1 cópia, o app avisa mostrando qual outro deck tem essa carta presente, mas permite a alocação e o gerenciamento dos decks. Não reutilizar a mesma carta física entre decks é um hábito pessoal do dono do projeto, **não** uma restrição do app para os usuários.
- **Scan pela câmera:** modo contínuo, como no Manabox — mostrar a carta para a câmera, sem clicar em botão para fotografar. O app identifica a carta, dá feedback sonoro e visual e adiciona; aí mostra-se a carta seguinte. Correção na hora se identificar errado, com desfazer do último lote. As fotos capturadas pela câmera **não são salvas**; só são usadas as imagens oficiais das cartas, em alta qualidade, via API (Scryfall e fontes como Moxfield).
- **Preço:** preço atual de cada carta na **LigaMagic, em R$**, com data e fonte, e valor total estimado da coleção e de cada deck. Scryfall como fallback. **Não** são guardados preços pagos e **não** há alertas de preço.
- **Busca:** busca global em todas as cartas de Magic (via Scryfall), com filtros de nome, edição, tipo, cor, custo de mana e raridade, e opção de adicionar a carta encontrada à coleção e/ou a um deck; e busca só nas cartas da coleção.
- **Comparação:** ver cartas lado a lado, duas no celular e mais no PC, para decidir qual entra no deck.
- **Importação e exportação:** importar a coleção do Manabox via CSV e importar listas prontas de decks (Moxfield, Archidekt, Manabox ou texto). Exportar coleção e decks em CSV/JSON a qualquer momento.
- **Plataforma:** PC via navegador; celular via app instalado (PWA) ou via navegador — no navegador do celular pode não ter todas as funcionalidades do app instalado. Scan via câmera no app instalado é imprescindível (critério de aceite do MVP). Offline: visualizar a coleção, ver as imagens das cartas e buscar na coleção. **APK Android depois do MVP** (decisão de 21/12/2026: PWA no MVP, APK depois, com a arquitetura preparada desde o início).

## Objetivos do projeto

1. Substituir o Manabox no dia a dia do dono do projeto: importar as 642 cartas, organizar os 4 decks, escanear cartas novas e ver o valor total, no PC e no celular.
2. Responder imediatamente a "onde está esta carta?" — em qual deck, em qual pasta/caixa.
3. Manter o valor da coleção sempre visível e atualizado, em reais, com fonte e data.
4. Crescer de forma ordenada, por especificação: primeiro o MVP, depois o app final (amigos e interesses, Google OAuth, gerenciamento offline, estatísticas, lista de trocas/vendas, wishlist, cartas faltando e histórico de preços).
5. Ser multiusuário, com privacidade por padrão: coleção e decks nascem privados; compartilhar com amigos é sempre uma escolha explícita e revogável.

## MVP x app final

| Capacidade | MVP | App final |
|---|---|---|
| Auth com e-mail e senha | Sim | Sim |
| Auth com Google OAuth | Não | Sim |
| Coleção completa | Sim | Sim |
| Decks com formato e comandante | Sim | Sim |
| Alocação com aviso, sem bloqueio | Sim | Sim |
| Scan contínuo no app instalado | Sim | Sim |
| Preço LigaMagic em R$ e totais | Sim | Sim |
| Busca na coleção e busca global | Sim | Sim |
| Comparar cartas lado a lado | Sim | Sim |
| Importação Manabox CSV e listas de decks | Sim | Sim |
| Exportação CSV/JSON | Sim | Sim |
| PC via navegador / PWA no celular | Sim | Sim |
| APK Android | Não (PWA instalável) | Sim, depois do MVP |
| Interface em pt-BR | Sim | Sim |
| Outros idiomas da interface (ex.: inglês, espanhol) | Não | Sim, depois do MVP |
| Offline: ver coleção, imagens e buscar | Sim | Sim |
| Offline: gerenciar a coleção | Não | Sim |
| Amigos, privacidade e interesses | Não | Sim |
| Notificações só dentro do app | Não | Sim |
| Wishlist, trocas/vendas e estatísticas | Não | Sim (depois) |
| Cartas faltando e histórico de preços | Não | Sim (depois) |

**Teste do MVP:** importar as 642 cartas, organizar os 4 decks, escanear cartas novas, ver o valor total, usar no PC e no celular.

**Fora do escopo:** chat interno (sem mensagens diretas, comentários ou chat de negociação — nem no MVP, nem depois, salvo decisão explícita do dono do projeto) e scan de várias cartas em uma única foto (tirado do escopo por enquanto). Também nunca haverá registro de preço pago nem alertas de preço.

A visão completa está em [openspec/project.md](openspec/project.md) e na especificação detalhada em [docs/magic-collectools-app-final.pdf](docs/magic-collectools-app-final.pdf).

## Stack proposta

| Camada | Escolha proposta |
|---|---|
| Aplicação | Next.js + TypeScript + Tailwind CSS — um único código para PC (navegador) e celular (PWA instalável) |
| Banco de dados | PostgreSQL + Prisma |
| Autenticação | E-mail e senha no MVP, com Better Auth; Google OAuth somado no app final |
| Dados das cartas | Scryfall como fonte da verdade: nome, edição, raridade, texto e imagem |
| Preços | Adaptador LigaMagic (fonte principal, R$) com cache diário; Scryfall como fallback |
| Imagens | URLs oficiais do Scryfall por `scryfall_id`; Moxfield como alternativa |
| Infraestrutura | Docker + docker-compose (app + banco), volume persistente, migrations na subida |

A stack é uma proposta, a confirmar nos designs das changes. A LigaMagic não tem API pública oficial, então o adaptador de preço precisa lidar com isso e mostrar sempre data e fonte; se a consulta falhar, mostra o último preço cacheado.

## Estrutura do repositório

```
magic-collectools/
├── README.md                 # este arquivo
├── AGENTS.md                 # instruções para agentes de IA
├── .env.example              # variáveis de ambiente (sem valores reais)
├── .gitignore
├── Dockerfile                # imagens do app e das migrations
├── docker-compose.yml        # banco, migrations, app, e-mail local e túnel para o celular
├── .github/workflows/        # CI: qualidade, integração, ponta a ponta, Docker, segredos e specs
├── prisma/                   # schema e migrations do banco
├── src/                      # código do app (rotas, componentes, servidor, textos)
├── tests/                    # testes de integração e ponta a ponta
├── docs/
│   ├── README.md             # o que há em docs/
│   ├── interface/            # telas de referência da direção visual
│   ├── mvp-draft.md          # rascunho de alinhamento (histórico)
│   └── magic-collectools-app-final.pdf  # especificação detalhada do app final
└── openspec/                 # FONTE DA VERDADE para o desenvolvimento
    ├── project.md            # visão, escopo, MVP x final, pendências
    ├── specs/                # specs permanentes, uma pasta por capacidade
    │   ├── auth/spec.md
    │   ├── collection/spec.md
    │   ├── card-comparison/spec.md
    │   ├── decks/spec.md
    │   ├── scan/spec.md
    │   ├── search/spec.md
    │   ├── pricing/spec.md
    │   ├── import-export/spec.md
    │   ├── interface/spec.md
    │   ├── themes/spec.md
    │   ├── platform/spec.md
    │   ├── friends-privacy/spec.md
    │   ├── friend-interests/spec.md
    │   ├── notifications/spec.md
    │   ├── wishlist/spec.md
    │   ├── trade-stats/spec.md
    │   └── infra/spec.md
    └── changes/              # changes do MVP (proposal + tasks + deltas de spec)
        ├── archive/          # changes concluídas: mvp-foundation, collection-core, interface-foundation, collection-binder, card-comparison, selectable-themes, decks-allocation, deck-cards-outside-collection e global-search
        ├── collection-management-ui/  # adiada para depois do MVP
        ├── card-rulings/     # depois do MVP, com design aprovado
        ├── scan-continuous/
        ├── pricing-ligamagic/
        ├── import-manabox-csv/
        └── import-decklists/
```

## Como rodar

> O app já tem as contas (cadastro, login e recuperação de senha), a coleção, que pode ser consultada sem internet, a busca em todas as cartas, a comparação de cartas e os decks. Preços, importação e scan chegam nas próximas changes.
>
> Ao criar uma conta, abra o e-mail de confirmação em http://localhost:8025: no ambiente local, nenhuma mensagem sai da máquina.

Há dois jeitos, conforme o que você quer fazer:

| Situação | Como rodar |
|---|---|
| Mudar o código e ver o resultado na hora | [Durante o desenvolvimento](#durante-o-desenvolvimento): app no Node.js, banco e e-mail no Docker |
| Só usar o app, ou conferir a versão de produção | [Tudo no Docker](#tudo-no-docker), sem precisar de Node.js |

### Preparação (uma vez)

Você precisa de Git, Docker com Docker Compose e, para desenvolver, Node.js 24 (versão em `.nvmrc`).

Na pasta do projeto, crie o `.env`:

```bash
cp .env.example .env
```

Abra o arquivo e preencha os dois campos marcados com `PREENCHA`, `POSTGRES_PASSWORD` e `BETTER_AUTH_SECRET`; ele sugere como gerar cada valor. Nunca commite o `.env`.

**Base de cartas:** na primeira vez que sobe, o app baixa do Scryfall os dados de todas as cartas (cerca de 220 MB) e leva alguns minutos para gravá-los. Até lá, a tela Buscar mostra "Preparando a base de cartas". Depois, ela é atualizada a cada semana. Para não baixar nada, use `CARDS_SYNC=off` no `.env`; sem a base, não dá para adicionar cartas.

### Durante o desenvolvimento

Na primeira vez, e sempre que as dependências mudarem:

```bash
npm ci
```

No dia a dia, suba o banco e o e-mail, aplique as migrations e inicie o app:

```bash
docker compose up -d --wait db mailpit
npm run db:deploy
npm run dev
```

| Endereço | O que é |
|---|---|
| http://localhost:3000 | App; as mudanças no código aparecem sozinhas |
| http://localhost:3000/api/health | Mostra `{"status":"ok"}` se o app alcança o banco |
| http://localhost:8025 | E-mails enviados pelo app, que não saem da máquina |

Para encerrar, use `Ctrl+C` no app e `docker compose stop` para o banco e o e-mail.

Antes de enviar o código, rode as verificações do CI, com o banco e o Mailpit ligados:

```bash
npm run lint && npm run format:check && npm run typecheck && npm test && npm run test:integration
```

```bash
npm run build && npm run test:e2e
```

O segundo comando precisa do navegador de testes. Instale-o uma vez com `npx playwright install chromium` (no Linux, acrescente `--with-deps` se faltarem bibliotecas).

### Tudo no Docker

```bash
docker compose up -d --build --wait app mailpit
```

Isso sobe o banco, aplica as migrations e abre o app em http://localhost:3000. É a versão de produção: para ver uma mudança no código, rode o comando de novo.

Se for voltar ao `npm run dev`, pare antes o app do Docker com `docker compose stop app`, porque os dois usam a porta 3000.

### No celular, com o app instalado

O navegador só permite instalar o app e usá-lo sem internet em endereços HTTPS. Este comando sobe a versão de produção e cria um link HTTPS temporário para o app do seu computador:

```bash
./scripts/celular.sh
```

> Enquanto o link estiver aberto, qualquer pessoa que o tenha chega à tela de login do seu app. Feche-o ao terminar.

Se o `npm run dev` estiver aberto, pare-o antes: ele usa a mesma porta. Também dá para pedir a um agente de IA: "rode o app e me mande o link para acessar no celular".

1. No Chrome do Android, abra o link e entre na sua conta. O e-mail de confirmação chega ao Mailpit, em http://localhost:8025 no computador.
2. Adicione algumas cartas e espere a página mostrar que todas as imagens estão no aparelho. No menu **⋮** do Chrome, toque em **Adicionar à tela inicial** e em **Instalar**.
3. Ative o modo avião e abra o app pelo ícone. Deve aparecer a tela "Coleção sem internet", com as suas cartas, as imagens e a busca.

Depois de mudar o código, rode o comando de novo: o app é atualizado e o link continua o mesmo. Para fechar o link e voltar o app a http://localhost:3000:

```bash
./scripts/celular.sh parar
```

O próximo link será outro, então desinstale do celular o app antigo.

### Comandos úteis do Docker

| Comando | O que faz |
|---|---|
| `docker compose ps` | Mostra o que está rodando |
| `docker compose logs -f app` | Acompanha os logs do app (troque `app` por `db`, `migrate` ou `mailpit`) |
| `docker compose exec db psql -U magic magic_collectools` | Abre o banco no terminal |
| `docker compose stop` | Para tudo, sem remover nada |
| `docker compose down` | Remove os containers e **mantém os dados** |
| `docker compose down -v` | Remove os containers e **apaga os dados do banco** |

### Problemas comuns

- **"Variáveis de ambiente com problema":** falta preencher algo no `.env`; a mensagem diz qual variável.
- **`/api/health` responde `unavailable`:** o banco está parado ou a senha não confere. Veja `docker compose ps`.
- **A senha do banco não é aceita:** ela é gravada na primeira subida, e mudar o `.env` depois não a altera. Volte à senha antiga ou, se puder perder os dados, recrie o banco com `docker compose down -v`.
- **Entrar ou criar conta falha ao abrir o app por outro endereço ou porta:** `BETTER_AUTH_URL` precisa ser o endereço que aparece no navegador. Ajuste no `.env` e reinicie o app.
- **"Muitas tentativas":** espere um minuto. Sem `TRUSTED_IP_HEADER`, o limite soma os acessos de todos; ao publicar o app atrás de um proxy, configure essa variável (veja o `.env.example`).
- **O app mostra uma versão antiga:** a versão de produção fica guardada no navegador. Toque em "Atualizar" no aviso de nova versão ou recarregue a página. O `npm run dev` remove essa cópia sozinho.
- **Porta ocupada:** defina `APP_PORT` (só no Docker), `POSTGRES_PORT`, `MAILPIT_SMTP_PORT` ou `MAILPIT_WEB_PORT` no `.env`. Para o `npm run dev`, use `npm run dev -- --port 3001`.

### Se o seu `.env` é anterior ao Docker do app

Compare-o com o `.env.example` atual e:

1. renomeie `NEXTAUTH_SECRET` para `BETTER_AUTH_SECRET` e `NEXTAUTH_URL` para `BETTER_AUTH_URL`;
2. apague `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET`;
3. preencha `EMAIL_SERVER_HOST`, `EMAIL_SERVER_PORT` e `EMAIL_FROM` com os valores do exemplo;
4. **mantenha a senha do banco**: ela foi gravada no volume na primeira subida.

### Comandos do projeto

| Comando | O que faz |
|---|---|
| `npm run dev` | Sobe o app com recarga automática |
| `npm run build` | Gera o build de produção |
| `npm run start` | Serve o build de produção |
| `npm run lint` | ESLint, que também recusa texto fixo nas telas |
| `npm run format` | Formata o código com Prettier |
| `npm run format:check` | Confere a formatação, sem alterar arquivos |
| `npm run typecheck` | Confere os tipos |
| `npm test` | Testes de unidade |
| `npm run test:integration` | Testes com PostgreSQL e Mailpit, em um banco separado com sufixo `_test` |
| `npm run test:e2e` | Testes ponta a ponta, em um banco com sufixo `_e2e`; exige `npm run build` antes, sempre que o código mudar |
| `npm run db:migrate` | Cria e aplica uma migration a partir do `schema.prisma` |
| `npm run db:deploy` | Aplica as migrations pendentes |
| `./scripts/celular.sh` | Sobe o app com um link HTTPS temporário para o celular; com `parar`, fecha o link |
| `./scripts/testar-compose.sh` | Testa a subida do Docker do zero, isolada do ambiente local |

Os textos da interface ficam em `src/messages/pt-BR.json`, nunca escritos direto nos componentes.

## Como contribuir

Este projeto usa **OpenSpec** ([Fission-AI/openspec](https://github.com/Fission-AI/openspec)) — desenvolvimento guiado por especificação. A regra central é:

> **Nenhuma feature entra em implementação sem uma change aprovada pelo dono do projeto.**

As specs em `openspec/specs/` são a fonte da verdade, não o histórico de conversas nem este README. Mudança de regra de negócio começa por uma change que altera a spec — nunca por alteração silenciosa de código.

### Fluxo obrigatório por change

1. **Explore** — quando a solução ainda não está clara (por exemplo, a tecnologia do scan), investiga-se antes de propor. Pode ser uma conversa, um spike ou uma pesquisa documentada na change.
2. **Propose** — cria-se a change em `openspec/changes/<nome-da-change>/`, com:
   - `proposal.md` — por quê e o quê (problema, escopo, o que fica fora);
   - `design.md` — como (decisões técnicas, alternativas consideradas);
   - `tasks.md` — passos de implementação, em ordem, cada um verificável;
   - `specs/<capacidade>/spec.md` — o delta da spec, com requisitos no formato `SHALL` / `WHEN` / `THEN` e cenários no formato Dado/Quando/Então.
3. **Revisão e aprovação** — a change só avança com aprovação explícita do dono do projeto. Comentários de revisão devem ser respondidos na change, não só no código.
4. **Apply** — implementam-se as tasks da change aprovada, **e só elas**. Nada fora do escopo da change entra no mesmo PR.
5. **Archive** — ao concluir, os deltas são incorporados às specs permanentes em `openspec/specs/` e a change vai para `openspec/changes/archive/`.

Validação: rode `openspec validate` antes de considerar uma change pronta.

Ferramentas: CLI do OpenSpec (`openspec init` no repo; `npm install -g @fission-ai/openspec@latest` ou `brew install openspec`, Node 22.20+), com skills para assistentes de IA — o que permite usar Muse, Claude, Codex e outros no mesmo repo, todos lendo as mesmas specs. As regras para esses assistentes estão em [AGENTS.md](AGENTS.md). Para instalar as skills em outra ferramenta, rode `openspec init --tools <ferramenta> --scope global` (por exemplo, `codex` ou `cursor`).

### Issues e pull requests

- **Antes de abrir um PR, abra (ou vincule) uma issue** descrevendo o problema ou a proposta, e a change OpenSpec correspondente. PR sem change aprovada não é aceito, salvo correções triviais de documentação ou de texto (typo, link quebrado).
- **Uma change pode ter vários PRs; um PR nunca mistura changes.** Quando a change é grande, divida-a em PRs pequenos e em sequência, conforme o `tasks.md`, cada um deixando `main` funcionando. Não misture refatorações grandes e correções no mesmo PR.
- **Título do PR:** `change(<nome-da-change>): <resumo curto>`, por exemplo: `change(scan-continuous): scan contínuo no app instalado`.
- **Descrição do PR:** link para a change, o que foi feito, o que ficou fora, como testar (incluindo o critério de aceite da spec) e, se houver, prints ou vídeo do fluxo.
- **Branch:** crie a partir de `main`, com o nome `change/<nome-da-change>`, mais um sufixo quando houver vários PRs, como `change/mvp-foundation-docker` (ou `fix/<assunto>` para correções triviais sem change). Não commite direto em `main`.
- **Commits:** seguem os [Commits Convencionais](https://www.conventionalcommits.org/pt-br/v1.0.0-beta.4/), com o tipo em inglês e a descrição curta em português. Exemplos: `feat(scan): adiciona modo contínuo com feedback sonoro`, `fix(decks): corrige aviso de alocação`.
- **Branch principal:** `main`. Não há branch de desenvolvimento separada por enquanto — a definir se o projeto crescer.

### O que revisar antes de enviar

- [ ] A change foi aprovada pelo dono do projeto? (Se não, o PR fica em rascunho.)
- [ ] `openspec validate` passa?
- [ ] Os requisitos da spec têm cenário Dado/Quando/Então e cobrem o que o código faz?
- [ ] O código implementa **só** o que a change aprovou — sem extras, sem "aproveitar para" mudar outra coisa?
- [ ] Nenhum segredo foi commitado? (Veja a seção abaixo.)
- [ ] Lint, formatação, tipos, testes e build passam? (O GitHub Actions confere a cada push.)
- [ ] O comportamento foi testado com dados reais quando a spec exige — por exemplo, o scan deve ser testado com cartas reais antes de fechar o MVP.
- [ ] A documentação afetada foi atualizada (README, `docs/` ou a própria spec)?

### Segredos e segurança

- **Nunca commite segredos:** senhas, tokens, chaves de API, `client_secret`, conteúdo de `.env`, credenciais de banco ou do Google OAuth. Variáveis de ambiente vão em `.env` (local, ignorado pelo Git); o repositório só tem o `.env.example`, com placeholders.
- Senhas de usuário são guardadas com hash, nunca em texto claro.
- Fotos capturadas pela câmera **não** são salvas em lugar nenhum: o frame é processado só em memória e descartado. Só se guardam `scryfall_id` + URL da imagem oficial.
- Repositório público: revise o diff antes de cada push como se qualquer pessoa pudesse lê-lo — porque pode.

### O que NÃO propor

- **Chat interno** — fora do escopo de forma permanente, salvo decisão explícita do dono do projeto. Não proponha mensagens diretas, comentários ou chat de negociação.
- **Scan de várias cartas em uma única foto** — fora do escopo por enquanto. Nenhuma change deve propor detecção multi-carta sem reabrir essa decisão com o dono do projeto.
- **Bloqueio de alocação em decks** — a alocação é com aviso, sem bloqueio. Não proponha impedir o usuário de alocar uma carta em dois decks por falta de cópias.
- **Preço pago ou alertas de preço** — nunca entram no projeto.
- Funcionalidades fora da spec sem change: se a ideia não está em `openspec/specs/` nem em `openspec/project.md`, ela começa como issue + change, não como código.

### Dúvidas e decisões

- Dúvidas sobre regras de negócio: abra uma issue e marque o dono do projeto — não adivinhe a regra no código.
- Divergência entre este README, `docs/` e uma spec: **vale a spec** (`openspec/specs/`), e a divergência deve ser registrada e resolvida em change.
- Sugestões de stack, ferramentas ou processo são bem-vindas como issue, com o porquê e o impacto — a decisão final é do dono do projeto.

## A definir

- Formato de cada um dos 4 decks atuais (para os dados iniciais de teste).
- Deck de teste: "World Shaper" foi sugerido, não confirmado.
- Provedor de e-mail real, a escolher junto com o deploy (no ambiente local, usa-se o Mailpit).
- Credenciais do Google OAuth (só na fase do app final).
- Destino e domínio do deploy.
- Bloqueio de usuários (hoje só existe remoção de amizade).
- Detalhamento fino de wishlist, trocas/vendas e estatísticas (será definido nas changes dessas funcionalidades).

## Links

- Especificação do app final: [docs/magic-collectools-app-final.pdf](docs/magic-collectools-app-final.pdf)
- Rascunho de alinhamento: [docs/mvp-draft.md](docs/mvp-draft.md)
- Visão e escopo (OpenSpec): [openspec/project.md](openspec/project.md)
- OpenSpec: https://github.com/Fission-AI/openspec
- Scryfall: https://scryfall.com/docs/api
