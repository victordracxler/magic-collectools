# Proposta: collection-management-ui

> **Adiada para depois do MVP,** por decisão do dono do projeto em 22/12/2026. As telas da coleção que estavam aqui foram para a `collection-binder`, que continua no MVP.

## Por quê

Mudar o local de várias cartas exige editar uma por vez. Quem reorganiza caixas e pastas ganharia tempo movendo várias de uma vez. No MVP, a edição individual já resolve, com mais toques.

## O que muda

- [Pós-MVP] Selecionar vários itens da coleção e mudar o local de guarda de todos (caixa, pasta ou "Sem local").

## Capabilities

### Novas capacidades

Nenhuma.

### Capacidades modificadas

- `collection`: alterar em lote somente o local de guarda (REQ-COL-13).

## Impacto

- **Origem:** decisão do dono do projeto em 22/12/2026. Relaciona-se a RN-COL-02 e RN-COL-06 (cap. 5 do PDF), que não preveem edição em lote.
- **Código:** `src/server/collection/items.ts`, uma rota nova em `src/app/api/colecao/itens/lote/`, `src/components/collection/`, `src/messages/pt-BR.json` e os testes da coleção.
- **Dados e dependências:** nenhuma tabela nem pacote novo.
- **Ordem:** depende da `interface-foundation` e da `collection-binder`. Nenhuma change do MVP depende desta.
- **Fora desta change:** mudar quantidade, condição, acabamento ou idioma em lote, remover em lote e alocar em decks em lote.
