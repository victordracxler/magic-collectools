# Proposal: home-page

## Why

A página inicial é a primeira tela de quem ainda não tem conta e só mostra um título, uma frase e dois botões. Nada nela lembra Magic nem o fichário, que é a ideia central da interface. A frase ainda promete organizar decks, que não têm tela no app. Entrega [MVP].

## What Changes

- [MVP] Mostrar na página inicial uma folha de fichário com nove bolsos: oito cartas oficiais e o último bolso vazio, à espera da carta de quem visita.
- [MVP] Sortear as cartas uma vez por dia, quatro em português e quatro em inglês, sempre com um Sol Ring e uma carta de Universes Beyond.
- [MVP] Guardar, na base de cartas, quais são de Universes Beyond e quais o Scryfall marca com aviso de conteúdo. As marcadas ficam fora do sorteio.
- [MVP] Trocar a frase de apresentação por uma que descreva só o que o app já faz.
- [MVP] Manter "Criar conta" e "Entrar" como as únicas ações, visíveis sem rolar a página.
- [MVP] Continuar funcionando sem as cartas: sem a base ou sem as imagens, texto e ações permanecem.

## Capabilities

### New Capabilities

- `home`: o que a página inicial mostra a quem não entrou na conta, e de onde vêm as cartas exibidas nela.

### Modified Capabilities

Nenhuma. A spec `interface` cuida do que é comum a todas as telas e deixa o conteúdo de cada uma para a capacidade dela.

## Impact

- **Origem:** o PDF não descreve a página inicial; a proposta foi pedida pelo dono do projeto em 23/12/2026, na revisão visual da `interface-foundation`. Apoia-se no cap. 11 (HU-PLA-01 e HU-PLA-02), sobre o uso no PC e no celular, e no cap. 4 (HU-AUT-01), sobre criar conta. Não há critério de aceite (CA) próprio no PDF.
- **Código:** `src/app/(site)/page.tsx`, a carga e um módulo de sorteio em `src/server/cards/`, um componente novo e `src/messages/pt-BR.json`.
- **Dados e dependências:** duas colunas novas na tabela de cartas, com migration, e uma recarga completa da base depois da atualização, que o app já faz sozinho. Nenhuma rota de API nem pacote novo.
- **Ordem:** depende da `interface-foundation`, que entrega a folha, o bolso e as cores. Não depende da `collection-binder`. Por decisão do dono do projeto, é feita pouco antes de publicar o app.
- **Antes de publicar o app:** a pendência "Regras de uso do Scryfall", em `openspec/project.md`, passa a valer também para esta página, a única que mostra cartas a quem não tem conta.
- **Fora desta change:**
  - as telas de entrar, criar conta e recuperar senha;
  - animações, argolas e abas do fichário;
  - páginas de ajuda, preços, contato ou termos;
  - imagem de prévia ao compartilhar o link.
