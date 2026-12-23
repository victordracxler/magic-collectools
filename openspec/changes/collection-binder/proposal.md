# Proposta: collection-binder

## Por quê

As telas da coleção já permitem ver, filtrar e editar, mas o detalhe abre em uma janela que cobre a coleção, e chegar às cartas de uma caixa exige abrir os filtros. Esta change completa a direção visual Fichário na coleção: abas por local, carta consultada ao lado da lista e um detalhe de celular que valoriza a carta. Entrega [MVP].

## O que muda

- [MVP] Mostrar os locais de guarda como abas sobre a coleção, na lista e na grade.
- [MVP] Em telas largas, mostrar o detalhe do item ao lado da coleção.
- [MVP] Em telas estreitas, abrir um painel rápido ao tocar em uma carta, com “Ver carta” para o detalhe completo, que tem a arte da carta ao fundo.
- [MVP] Mostrar a miniatura da carta em cada linha da lista e as argolas do fichário na folha.

## Capabilities

### Novas capacidades

Nenhuma.

### Capacidades modificadas

- `collection`: detalhe ao lado da coleção (REQ-COL-11), painel rápido e detalhe completo (REQ-COL-12) e locais como abas (REQ-COL-16).

## Impacto

- **Origem no PDF:** cap. 5 · HU-COL-01..04 · RN-COL-01 · RN-COL-06 · RN-COL-07 · CA-COL-02. As abas, o painel e o visual são decisões do dono do projeto em 22/12/2026.
- **Código:** `src/components/collection/`, `src/components/offline/`, um componente de abas em `src/components/ui/`, `src/messages/pt-BR.json` e os testes de coleção e de consulta sem internet.
- **Dados e dependências:** nenhuma tabela, rota de API nem pacote novo. A cópia guardada no aparelho não muda.
- **Ordem:** depende da `interface-foundation`, que entrega cores, folha, bolso, larguras, navegação e a coleção aberta em grade. Nenhuma outra change do MVP depende desta.
- **Referência visual:** [`docs/interface/`](../../../docs/interface/README.md).
- **Fora desta change:**
  - mudar o local de várias cartas de uma vez, que é da `collection-management-ui`, adiada para depois do MVP;
  - comparação, decks, preços, scan e busca global, que são das changes delas;
  - cartas fora da coleção.
