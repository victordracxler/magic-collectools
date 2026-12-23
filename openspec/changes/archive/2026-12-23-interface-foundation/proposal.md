# Proposal: interface-foundation

## Why

As telas do app não têm uma base comum: as cores estão fixas em 19 arquivos, botões e campos existem em duas versões, a página para em 1.024 px e nenhuma spec define navegação, estados de tela ou acessibilidade. Três changes já planejadas mexeriam no mesmo layout, cada uma de um jeito. Esta change define a base visual e de navegação antes delas. Entrega [MVP].

## What Changes

- [MVP] Aplicar a direção visual **Fichário** às telas que já existem, com duas aparências que seguem o dispositivo: “Obsidiana & champanhe” (escura) e “Galeria de colecionador” (clara).
- [MVP] Criar a navegação principal: no topo no PC, e em uma barra fixa com o scan no centro no celular.
- [MVP] Definir como toda tela se comporta em larguras diferentes, quando está vazia, carregando ou com erro, e o que ela precisa cumprir de acessibilidade.
- [MVP] Reunir em um só lugar os componentes repetidos: botões, campos, avisos, janelas, folha e bolso de carta.
- [MVP] Abrir a coleção em grade, enquanto a pessoa não escolher a lista.
- [MVP] Alargar a página no PC, para caber o painel ao lado da coleção e quatro cartas na comparação.

## Capabilities

### New Capabilities

- `interface`: navegação no PC, adaptação à largura da tela, estados, acessibilidade e aparência comuns a todas as telas.

### Modified Capabilities

- `platform`: acrescenta a navegação fixa no celular, com o scan no centro (REQ-PLA-13), que estava na `collection-management-ui`.
- `collection`: a coleção abre em grade na primeira visita (REQ-COL-09).

## Impact

- **Origem:** cap. 11 do PDF · HU-PLA-01 · HU-PLA-02 · RN-PLA-01 · RN-PLA-02 · CA-PLA-03; cap. 15 · RN-NF-09, sobre não depender de um único sentido; cap. 5 · HU-COL-02, para a visão da coleção. A direção visual, a navegação, a visão inicial e a ordem são decisões do dono do projeto em 22/12/2026 e não constam do PDF.
- **Código:** `src/app/globals.css`, os layouts em `src/app/`, os componentes em `src/components/` e `src/messages/pt-BR.json`.
- **Dados e dependências:** nenhuma tabela, rota de API nem pacote novo. A fonte entra como arquivo no repositório, com sua licença.
- **Ordem:** vem antes da `card-comparison`, da `collection-binder` e da `selectable-themes`, que partem desta base.
- **Referência visual:** [`docs/interface/`](../../../../docs/interface/README.md).
- **Fora desta change:**
  - escolher o tema e guardar a escolha, que é da `selectable-themes`;
  - abas por local, miniaturas na lista, argolas, painel ao lado e detalhe com a arte ao fundo, que são da `collection-binder`;
  - a tela de comparação, que é da `card-comparison`;
  - telas de decks, scan, busca, preços e importação, que são das changes delas.
