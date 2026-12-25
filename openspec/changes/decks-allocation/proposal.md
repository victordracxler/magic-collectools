# Change: decks-allocation

## Why

Os 4 decks atuais do dono do projeto precisam existir no app, com formato e, em Commander, comandante, e é preciso saber
onde cada carta está. A alocação é por quantidade, com aviso e sem bloqueio: não reutilizar a mesma carta física entre
decks é hábito pessoal dele, não regra do sistema. Entrega [MVP].

## What Changes

- [MVP] Criar, renomear e excluir decks, com nome que não se repete na conta e formato escolhido em uma lista ou escrito.
  Excluir um deck não exclui nada da coleção.
- [MVP] Em decks Commander, designar até dois comandantes, visíveis no detalhe do deck.
- [MVP] Separar as cartas principais do sideboard.
- [MVP] Adicionar cartas da coleção por quantidade, na página do deck ou no detalhe da carta, e ajustar depois.
- [MVP] Ao alocar sem cópias livres, avisar quanto a pessoa possui, quanto está alocado e em quais outros decks, com a
  alocação já gravada.
- [MVP] Ver as cartas do deck em lista por tipo ou em grade de imagens.
- [MVP] Ver, a partir de uma carta, em quais decks ela está, com as quantidades.
- [MVP] Marcar como "Incompleto" ou "Ilegal" o deck que não segue as regras do formato, dizendo o motivo, sem nunca
  bloquear nada.
- [MVP] Acrescentar "Decks" à navegação do PC e do celular.

## Capabilities

### New Capabilities

Nenhuma.

### Modified Capabilities

- `decks`: mudam REQ-DEC-01 (lista de formatos e nome único) e REQ-DEC-02 (até dois comandantes). Entram REQ-DEC-10
  (sideboard), REQ-DEC-11 (editar o deck e suas cartas), REQ-DEC-12 (ver as cartas do deck), REQ-DEC-13 (de onde
  adicionar), REQ-DEC-14 (situação do deck no formato) e REQ-DEC-15 (regras conferidas).

Esta change também entrega, sem mudar o texto, REQ-DEC-03 a 06 e 08, que já estão em `openspec/specs/decks/spec.md`, e
"Decks" na navegação (REQ-IFC-01 e REQ-PLA-13).

## Impact

- **Origem:** PDF cap. 6 · HU-DEC-01 a 04 · RN-DEC-01 a 05, 07 e 08 · CA-DEC-01 a 03, e decisões do dono do projeto em
  25/12/2026, registradas em `design.md`. O sideboard e as regras dos formatos não constam do PDF,
  que só pede, na HU-DEC-02, um deck "completo e correto no formato".
- **Código:** a carga em `src/server/cards/`, `src/server/decks/`, `src/app/api/decks/`, `src/app/(app)/decks/`,
  `src/components/decks/`, o detalhe da carta, a navegação e as consultas da coleção que leem alocações.
- **Dados:** uma migration em `Deck` e `Allocation` e outra em `Card`, com a legalidade e a identidade de cor. A base de
  cartas é baixada de novo uma vez, sozinha, depois da atualização.
- **Dependências:** nenhum pacote novo. As changes que ela esperava já foram concluídas.
- **Fora desta change:**
  - valor total do deck (REQ-DEC-07), que passa para a `pricing-ligamagic`, porque ainda não há preços;
  - liberar decks para amigos (`friends-privacy`) e cartas faltando (REQ-DEC-09), ambos [Pós-MVP];
  - conferir se uma carta pode ser comandante, se dois comandantes podem ser usados juntos e as regras de formatos
    escritos em "Outro";
  - consultar a página do deck sem internet. O detalhe da carta continua mostrando os decks dela.
