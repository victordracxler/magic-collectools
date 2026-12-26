# Magic Collectools — project.md

> Fonte: `magic-collectools-app-final.pdf` (Especificação do App Final, v1.0, dezembro de 2026,
> 24 páginas, em português) e `mvp-draft.md`. Este arquivo é a visão do projeto no formato
> OpenSpec. As specs em `openspec/specs/` são a fonte da verdade executável; em caso de
> divergência entre este documento e uma spec arquivada, a divergência é explicitada e
> resolvida em change, nunca ignorada.

## Visão

Um aplicativo próprio para organizar coleção e decks de Magic: The Gathering, acessível no
PC pelo navegador e no celular por app instalado, que una em um só lugar: a coleção completa
com todos os atributos de cada cópia; os decks e a resposta imediata a "onde está esta carta?";
o scan contínuo por câmera, sem botão de fotografar; e o valor da coleção em reais, a partir
do preço atual de cada carta na LigaMagic.

## Problema

O colecionador usa hoje o Manabox, mas sente falta de funcionalidades — a principal delas é
não poder organizar a coleção e os decks no computador. Sem uma visão confortável no PC,
tarefas de organização em volume (revisar 642 cartas, montar e ajustar 4 decks, conferir
valores) ficam lentas e confinadas à tela do celular.

## Contexto de partida (fatos)

- Coleção atual: **642 cartas**, divididas em **4 decks** e demais cartas fora de decks.
- Migração parte da coleção já cadastrada no Manabox, exportável em CSV.
- Deck Commander "World Shaper" (Edge of Eternities) foi sugerido como deck de teste —
  sugestão ainda **não confirmada** (ver "Pendências em aberto").
- Repositório: `magic-collectools`, público, no GitHub, branch principal `main`.

## Princípios

1. **PC e celular com papéis claros:** organizar no PC, escanear no celular. Nenhuma tarefa
   essencial de organização pode existir só no celular.
2. **Gerenciar decks nunca é bloqueado por falta de cópias:** se a mesma carta entrar em
   decks diferentes e só houver uma cópia, o app avisa — mostrando em qual outro deck ela
   já está — e permite continuar gerenciando os decks.
3. **Preço é fotografia, não promessa:** todo preço exibido carrega fonte e data. Preço
   desatualizado é mostrado como desatualizado, nunca como atual.
4. **Privacidade por padrão:** coleção e decks nascem privados. Compartilhar é sempre uma
   escolha explícita, revogável a qualquer momento.
5. **Sem atrito no scan:** escanear é um fluxo contínuo de mostrar cartas à câmera, com
   feedback imediato e correção fácil — nunca um formulário por carta.
6. **Os dados são do usuário:** exportação completa em CSV/JSON a qualquer momento, sem
   depender do aplicativo para recuperar a própria coleção.
7. **Especificação antes de código:** o desenvolvimento segue OpenSpec. O comportamento
   esperado é escrito, revisado e aprovado antes da implementação.

## Regras críticas (não negociar sem change aprovada)

- **Não reutilizar a mesma carta física entre decks é HÁBITO PESSOAL do Victor, NÃO é
  restrição do app.** Alocação é por quantidade, com **AVISO e SEM BLOQUEIO**: se a mesma
  carta for adicionada a decks diferentes e só houver 1 cópia, o app avisa mostrando qual
  outro deck tem essa carta presente, mas permite a alocação e o gerenciamento dos decks.
  (REQ-DEC-03 a REQ-DEC-05.)
- **Sem chat interno**, nem no MVP nem depois: sem mensagens diretas, comentários ou chat
  de negociação. A comunicação entre usuários se limita a convite de amizade, declaração
  de interesse e resposta do dono com status, além das notificações dentro do app.
- **Sem scan de várias cartas em uma única foto** — fora do escopo por enquanto. O scan é
  sempre de uma carta por vez, em modo contínuo.
- **Sem guardar preço pago** em nenhum lugar do sistema. **Sem alertas de preço** em
  nenhuma fase do projeto.
- **Preço atual LigaMagic em R$**, cache diário, sempre com data e fonte; Scryfall como
  fallback; se a consulta falhar, exibe o último preço cacheado com sua data original.
- **Auth no MVP: só e-mail e senha.** Google OAuth fica para o app final.
- **Offline no MVP: só leitura** — visualizar a coleção, ver as imagens das cartas e
  buscar na coleção. A única alteração possível é a do tema (REQ-THE-03). Gerenciar offline
  fica para depois.
- **Imagens da câmera NÃO são salvas**; só imagens oficiais via Scryfall/Moxfield, por
  `scryfall_id` + URL oficial.

## Stack proposta (a confirmar nos designs das changes)

| Camada | Escolha proposta |
|---|---|
| Aplicação | Next.js + TypeScript + Tailwind CSS — um único código para PC (navegador) e celular (PWA instalável) |
| Banco de dados | PostgreSQL com Prisma (modelagem e migrations) |
| Autenticação | E-mail e senha no MVP, com Better Auth (decisão na change `mvp-foundation`); Google OAuth somado no app final |
| Dados das cartas | Scryfall como fonte da verdade: nome, edição, raridade, tipos, imagem. Sincronização periódica por dados em lote (bulk), não carta a carta |
| Preços | Adaptador LigaMagic (fonte principal, R$) com cache diário; Scryfall como fallback |
| Imagens | URLs oficiais do Scryfall por `scryfall_id` (tamanhos `normal`/`large`/`png`); Moxfield como alternativa quando faltar a impressão ou o idioma. Imagem em português quando existir; se não existir, cair para a imagem em inglês da mesma impressão |
| Infraestrutura | Docker + docker-compose (app + banco), volume persistente, migrations na subida |

## Escopo em 4 camadas

### Camada 1 — App final (tudo que o produto deve se tornar)

Coleção completa, decks de diversos formatos com comandante em Commander, scan contínuo,
preços LigaMagic em R$ com totais, busca global com filtros e busca só na coleção.
Importação do Manabox (CSV) e de listas de decks (Moxfield, Archidekt, Manabox, texto puro);
exportação em CSV/JSON. Login com Google OAuth e com e-mail e senha; aplicativo multiusuário.
Amigos com convite e aceite bilateral, privacidade granular, interesses em cartas nas duas
direções, com status do dono e notificações só dentro do app. Offline completo: visualizar e
gerenciar a coleção, ver imagens das cartas e buscar na coleção sem internet. Wishlist com
preços, lista de trocas/vendas e estatísticas da coleção.

### Camada 2 — MVP (primeiro lançamento, aprovado em 04/12/2026)

Fundação (repositório, Docker, OpenSpec), autenticação só com e-mail e senha, coleção, decks
com formato e comandante, scan contínuo no app instalado, preços e totais, busca na coleção e
busca global para adicionar cartas, importação Manabox CSV e de listas de decks, PC via
navegador e PWA no celular, offline somente de leitura (visualizar, ver imagens e buscar na
coleção) e exportação CSV/JSON.

**Acrescentado em 22/12/2026, por decisão do dono do projeto:** comparar cartas lado a lado.

**Teste do MVP:** ele importa as 642 cartas, organiza os 4 decks, escaneia cartas novas, vê o
valor total, usa no PC e no celular.

### Camada 3 — Depois do MVP (parte do app final)

Google OAuth; amigos, privacidade e interesses; gerenciar a coleção offline; estatísticas e
lista de trocas/vendas; wishlist; visão de cartas faltando para completar um deck; histórico
de preços; cruzar interesses mútuos como sugestão de troca; APK Android depois do MVP (decisão de
21/12/2026: PWA no MVP, APK depois — TWA se o scan validar no PWA, Capacitor se o scan
exigir recursos nativos; sem app nativo separado); outros idiomas da interface, como inglês e
espanhol (pt-BR continua o principal).

### Camada 4 — Fora do escopo do projeto

- **Chat interno — fora do escopo, de forma permanente**, salvo decisão explícita em
  contrário do dono do produto.
- **Scan de várias cartas em uma única foto — retirado do escopo por enquanto.** Nenhuma
  change deve propor detecção multi-carta na mesma imagem sem reabrir esta decisão.
- Alertas de preço; registro de preço pago; salvamento das fotos capturadas pela câmera.

## Matriz MVP x App Final

| Capacidade | MVP | Final | Spec |
|---|---|---|---|
| Auth com e-mail e senha | Sim | Sim | auth |
| Auth com Google OAuth | Não | Sim | auth |
| Coleção completa (atributos e guarda) | Sim | Sim | collection |
| Decks com formato e comandante | Sim | Sim | decks |
| Alocação por quantidade com aviso, sem bloqueio | Sim | Sim | decks |
| Scan contínuo no app instalado | Sim | Sim | scan |
| Preço LigaMagic em R$ e totais | Sim | Sim | pricing |
| Busca na coleção | Sim | Sim | search |
| Busca global com filtros e adição | Sim | Sim | search |
| Comparar cartas lado a lado | Sim | Sim | card-comparison |
| Importação Manabox (CSV) | Sim | Sim | import-export |
| Importação de listas de decks | Sim | Sim | import-export |
| Exportação CSV/JSON | Sim | Sim | import-export |
| PC via navegador / PWA no celular | Sim | Sim | platform |
| APK Android | Não (PWA instalável) | Sim, depois do MVP | platform |
| Interface em pt-BR | Sim | Sim | platform |
| Outros idiomas da interface (ex.: inglês, espanhol) | Não | Sim, depois do MVP | platform |
| Offline: ver coleção, imagens e buscar | Sim | Sim | platform |
| Offline: gerenciar a coleção | Não | Sim | platform |
| Amigos e privacidade granular | Não | Sim | friends-privacy |
| Interesses (declarar, status, 2 áreas) | Não | Sim | friend-interests |
| Notificações só dentro do app | Não | Sim | notifications |
| Wishlist com preços | Não | Depois | wishlist |
| Lista de trocas/vendas e estatísticas | Não | Depois | trade-stats |
| Cartas faltando e histórico de preços | Não | Depois | decks / pricing |
| Rulings oficiais no detalhe da carta | Não | Depois | collection |
| Docker e repositório GitHub público | Sim | Sim | infra |
| Desenvolvimento via OpenSpec | Sim | Sim | (este projeto) |
| Chat interno | Não | Nunca | — |
| Scan multi-carta em uma foto | Não | Fora, por ora | — |
| Alertas de preço / preço pago | Não | Nunca | — |

"Depois" = especificado como evolução, a ser priorizado após o app final-base
(MVP + camada social + OAuth + offline completo).

## Specs permanentes (`openspec/specs/`)

| Spec | Cobre | Origem (PDF) |
|---|---|---|
| auth | Contas, e-mail/senha, OAuth, sessões, nome de usuário | Cap. 4 |
| collection | Itens, atributos, locais de guarda, privacidade padrão | Cap. 5 |
| decks | Formatos e suas regras, comandantes, sideboard, alocação com aviso sem bloqueio, cartas faltando (pós-MVP) | Cap. 6, 14.4 |
| scan | Scan contínuo, feedback, correção, desfazer lote | Cap. 7 |
| search | Busca global com filtros, busca na coleção, adição a partir da busca | Cap. 8 |
| card-comparison | Comparação de cartas lado a lado, da coleção ou não | Decisões de 22 e 25/12/2026, fora do PDF |
| pricing | Adaptador LigaMagic, cache, fallback, totais, histórico (pós-MVP) | Cap. 9, 14.5 |
| import-export | CSV Manabox, listas de decks, exportação CSV/JSON | Cap. 10 |
| interface | Navegação no PC, adaptação à largura, estados de tela, acessibilidade e aparência clara e escura | Cap. 11, 15; decisão 22/12/2026 |
| themes | Escolha do tema claro, do escuro ou do que segue o sistema, guardada na conta e alterável sem internet | Decisão 22/12/2026, fora do PDF |
| platform | PWA no MVP, APK Android depois, papéis PC/celular, offline e sincronização, idiomas da interface | Cap. 11, 14.5; decisão 21/12/2026 |
| friends-privacy | Convites, aceite bilateral, privacidade granular, remoção | Cap. 12 |
| friend-interests | Declaração, popup de edições, status, as duas áreas, cruzamento (pós-MVP) | Cap. 13, 14.5 |
| notifications | Notificações somente dentro do app | Cap. 12 e 13 |
| wishlist | Lista de desejos com preços | Cap. 14.1 |
| trade-stats | Lista de trocas/vendas e estatísticas da coleção | Cap. 14.2, 14.3 |
| infra | Repositório, Docker, segredos, fontes de dados e requisitos não funcionais | Cap. 15, 16 |

### Decisões de modelagem (registradas)

- **Exportação não é spec própria.** Exportação CSV/JSON vive na spec `import-export`
  (decisão seguindo o PDF, cap. 10 e 18, que trata importação e exportação juntas). A
  exportação é requisito do MVP (REQ-IMP-06).
- **Notificações é spec própria** (`notifications`), seguindo o PDF (cap. 18), porque as
  regras de "só dentro do app, sem e-mail e sem push" atravessam amigos e interesses.
- **Nomes das specs de amigos/interesses:** o PDF usa `friends` / `interests`; aqui usam-se
  `friends-privacy` / `friend-interests`, nomes já adotados no rascunho (`mvp-draft.md`).
- **Itens do cap. 14 sem spec própria:** cartas faltando → `decks` (REQ-DEC-09);
  histórico de preços → `pricing` (REQ-PRE-10); cruzamento de interesses → `friend-interests`
  (REQ-INT-13); APK Android → `platform` (REQ-PLA-09, decisão de 21/12/2026). Todos
  marcados [Pós-MVP].

## Changes

### Changes do MVP (esqueleto criado em `openspec/changes/`)

| Change | Entrega | Specs afetadas |
|---|---|---|
| mvp-foundation (concluída em 22/12/2026) | Repositório, Docker, estrutura OpenSpec, auth e-mail/senha, PWA com leitura offline | auth, infra, platform |
| collection-core (concluída em 22/12/2026) | Base de cartas do Scryfall, CRUD da coleção com todos os atributos, locais de guarda e modelo mínimo de decks | collection, infra |
| interface-foundation (concluída em 23/12/2026) | Base visual (direção Fichário, com aparência clara e escura), componentes comuns, larguras, acessibilidade, navegação no PC e no celular e coleção aberta em grade | interface, platform, collection |
| card-comparison (concluída em 25/12/2026) | Comparar cartas lado a lado, da coleção ou não, para decidir qual entra no deck | card-comparison |
| collection-binder (concluída em 23/12/2026) | Coleção no estilo Fichário: locais como abas, detalhe da carta ao lado da coleção em telas largas e completo com um toque nas estreitas, e miniaturas na lista | collection |
| decks-allocation (concluída em 25/12/2026) | Decks, até dois comandantes, sideboard, alocação com aviso, sem bloqueio, e aviso de deck incompleto ou ilegal no formato, com as cartas com problema marcadas | decks |
| deck-cards-outside-collection | Cartas que a pessoa não tem no deck, marcadas, com a opção de cadastrá-las também na coleção | decks, collection |
| scan-continuous | Scan contínuo no app instalado, correção e desfazer | scan, collection, decks |
| pricing-ligamagic | Adaptador, cache diário, fallback e totais | pricing |
| import-manabox-csv | Importação Manabox CSV e exportação CSV/JSON | import-export |
| import-decklists | Importação de listas de decks (Moxfield/Archidekt/texto) | import-export |
| global-search | Busca global com filtros, busca na coleção, adição pela busca e filtros na busca da comparação | search, collection, decks, card-comparison |
| selectable-themes (concluída em 25/12/2026) | Escolher entre as duas aparências da `interface-foundation` ou seguir a do sistema, com a escolha guardada na conta e alterável sem internet | themes, interface, platform |

A `deck-cards-outside-collection` foi implementada e conferida pelo dono do projeto em 25/12/2026, no PC e no celular.
Falta arquivá-la.

### Changes planejadas depois do MVP

Só duas já têm pasta em `openspec/changes/`: a `collection-management-ui`, adiada em 22/12/2026, e a `card-rulings`, com o
design aprovado em 25/12/2026.

| Change | Entrega | Fase |
|---|---|---|
| collection-management-ui | Mudar o local de guarda de várias cartas de uma vez | Depois |
| google-oauth | Login com Google somado ao e-mail/senha | App final |
| friends-privacy | Amigos, convites, privacidade granular e remoção | App final |
| friend-interests | Interesses, status, notificações in-app e as duas áreas | App final |
| offline-manage | Gerenciamento offline com sincronização | App final |
| wishlist | Wishlist com preços | Depois |
| trade-stats | Lista de trocas/vendas e estatísticas | Depois |
| missing-cards | Visão de cartas faltando para completar um deck | Depois |
| price-history | Histórico de preços da carta e da coleção | Depois |
| card-rulings | Rulings oficiais no detalhe da carta, com link para o Gatherer | Depois |
| android-apk | APK Android depois do MVP: TWA se o scan validar no PWA, Capacitor se exigir nativo | Depois do MVP |
| interface-languages | Outros idiomas da interface (ex.: inglês e espanhol), com seletor por usuário | Depois do MVP |

**Nota:** o PDF (cap. 18) propõe ainda uma change `offline-read` separada. Neste esqueleto
ela foi dobrada dentro de `mvp-foundation` (delta de `platform`), seguindo a lista de 8
changes do MVP definida para esta conversão; se na execução fizer sentido separar, abrir
`offline-read` como change própria antes de implementar.

## Fluxo OpenSpec

1. **Explore** — quando a solução ainda não está clara (ex.: tecnologia do scan),
   investiga-se antes de propor.
2. **Propose** — cria-se a change com proposal (por quê e o quê), design (como), tasks
   (passos) e os deltas de spec com requisitos e cenários.
3. **Revisão do dono do produto** — nenhuma change avança sem aprovação explícita.
4. **Apply** — implementam-se as tasks da change aprovada, e só elas.
5. **Archive** — ao concluir, os deltas são incorporados às specs permanentes em
   `openspec/specs/` e a change vai para `changes/archive/`.

**Convenções:** cada requisito usa linguagem normativa ("o sistema deve…", equivalente ao
*shall* do OpenSpec) e corresponde a uma regra RN do PDF — o identificador RN é citado para
rastreabilidade. Cada requisito tem pelo menos um cenário no formato Dado/Quando/Então,
derivado dos critérios de aceite (CA) do PDF. Uma change cobre um domínio ou um recorte
coerente dele. Mudança de regra de negócio começa por nova change que altera a spec — nunca
por alteração silenciosa de código. Validação: rodar `openspec validate` antes de considerar
uma change pronta.

## Glossário essencial

- **Carta (impressão):** uma impressão específica de Magic, identificada por nome, edição,
  número de colecionador e idioma — a identidade que vem do Scryfall (`scryfall_id`).
- **Cópia (item da coleção):** as unidades físicas de uma impressão que o usuário possui,
  com quantidade, foil, condição, idioma e local de guarda.
- **Alocação:** a vinculação de uma quantidade de cópias de um item a um deck. A soma das
  alocações pode superar a quantidade possuída; nesse caso o app avisa, sem bloquear.
- **Local de guarda:** onde a cópia está fisicamente (pasta, caixa ou deck). Para amigos, só
  o deck é visível, e apenas se o deck estiver liberado.
- **Ruling:** esclarecimento oficial da Wizards sobre como uma carta funciona, com data e texto em inglês. Vale para
  todas as edições e idiomas da carta.
- **Interesse:** declaração de um amigo sobre uma cópia específica (ou qualquer edição dela),
  com quantidade e status respondido pelo dono. Não é reserva nem oferta de troca.

## Pendências em aberto (não inventadas — sem resposta definida)

| Item | Estado e impacto |
|---|---|
| Formato de cada um dos 4 decks atuais | Não confirmado deck a deck. Impacta apenas os dados iniciais de teste, não o modelo — o formato é escolhido por deck (REQ-DEC-01) |
| Deck de teste | "World Shaper" foi sugerido, não confirmado. Será o deck usado nos testes de aceite de decks e scan, se confirmado |
| Idioma da interface | **Decidido em 21/12/2026:** pt-BR é o idioma principal e o único do MVP; outros, como inglês e espanhol, entram depois (REQ-PLA-11/12) |
| Provedor de e-mail | **Decidido em parte em 21/12/2026:** envio por SMTP, com Mailpit no ambiente local. O provedor real é escolhido junto com o deploy e o domínio |
| Credenciais do Google OAuth | Necessárias só na fase do app final (change google-oauth); não bloqueiam o MVP |
| Destino e domínio do deploy | Não definidos. Docker é o requisito (REQ-INF-02); a escolha do destino fica para depois do MVP funcional. Ao publicar: aceitar só HTTPS (REQ-PLA-10), definir `TRUSTED_IP_HEADER` e configurar o SMTP real |
| Seleção de repositórios na autorização do GitHub | A autorização foi concluída, mas a seleção de repositórios acessíveis ainda estava pendente por parte do dono da conta — passo necessário para automações sobre o repositório magic-collectools |
| Regras de uso do Scryfall | Lidas em 25/12/2026 em https://scryfall.com/docs/api e na [política de conteúdo de fãs](https://company.wizards.com/en/legal/fancontentpolicy) da Wizards. Falta, antes de publicar o app: incluir o aviso de que ele não é oficial nem aprovado pela Wizards, pedido pela política; conferir as telas com imagens (não cortar nem cobrir o artista e o copyright, não distorcer nem mudar as cores; com a arte recortada, mostrar o artista ou a carta inteira na mesma tela); e uma pessoa confirmar esta leitura |
| Conta obrigatória e conteúdo de fãs | A decidir pelo dono do projeto antes de publicar o app. O Scryfall aceita exigir conta, se for gratuita, mas a política da Wizards diz que não se pode exigir cadastro de e-mail para acessar conteúdo de fãs |
| Gatherer como fonte de dados | Inviável, pelo que se verificou em 25/12/2026: os termos da Wizards proíbem a coleta automática, e não foi encontrada API nem arquivo em lote. O Scryfall continua como fonte; o Gatherer só recebe links abertos pela pessoa |
| Imagens do Moxfield | **Decidido em 22/12/2026:** só Scryfall na `collection-core`. O Moxfield segue como alternativa nas specs, sem uma forma oficial de acesso conhecida |
| Bloqueio de usuários | Não definido. Hoje só existe remoção de amizade (REQ-AMI-06). Se bloqueio for desejado, entra como change sobre a spec friends-privacy |
| Detalhamento fino de wishlist, trocas e estatísticas | O cap. 14 do PDF registra o que foi alinhado; campos e telas exatos serão definidos nas changes dessas funcionalidades |

## Riscos conhecidos

- **LigaMagic sem API oficial:** a consulta pode mudar ou ser bloqueada. Mitigação: adaptador
  isolado, cache diário, fallback Scryfall e exibição honesta de data/fonte.
- **Scan em PWA:** desempenho e acesso à câmera podem variar por aparelho. Mitigação:
  critério de aceite com cartas reais no app instalado antes de fechar o MVP; APK Android
  depois do MVP (REQ-PLA-09), via TWA ou Capacitor conforme essa validação.
- **Imagens em português incompletas:** nem toda impressão tem imagem no idioma. Mitigação:
  fallback para a imagem em inglês da mesma impressão.
- **Identificação de foil e dupla face:** maior fonte de erro do scan. Mitigação: correção
  manual explícita no fluxo e desfazer de lote.
- **Repositório público:** risco de vazamento de segredos. Mitigação: variáveis de ambiente,
  `.env.example` e revisão obrigatória.

## Divergências arbitradas (PDF x rascunho)

1. **Lista de trocas no MVP:** o rascunho (`mvp-draft.md`, item 10) diz, numa frase, que a
   negociação usaria "a lista de trocas que já está no MVP". Isso contradiz o corte do MVP
   confirmado em 04/12/2026 e o PDF v1.0, nos quais lista de trocas/vendas fica para depois
   do MVP. **Arbitragem: vale o PDF / corte confirmado — lista de trocas/vendas é [Pós-MVP]**
   (spec `trade-stats`).
2. **Change `offline-read`:** o PDF (cap. 18) a lista como change separada do MVP; a lista de
   8 changes definida para esta conversão a dobra em `mvp-foundation`. **Arbitragem: dobrada
   em `mvp-foundation`, com a separação registrada acima como opção futura.**
3. **Nomes de specs:** PDF usa `friends` / `interests` / `import-export`; rascunho usa
   `friends-privacy` / `friend-interests`. **Arbitragem: usados os nomes do rascunho para
   amigos/interesses** (mais descritivos) e `import-export` do PDF.
4. **"Busca avançada":** o rascunho a cita como extra do app final sem detalhar filtros ou
   comportamento. **Arbitragem: não criada como requisito** — os filtros detalhados são os
   da busca global (REQ-BUS-02); busca avançada, se desejada, entra como change futura.
