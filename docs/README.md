# docs/

Documentos de referência do projeto **magic-collectools**. Estes arquivos contam a história do alinhamento e detalham o app final — mas **não** são a fonte da verdade para o desenvolvimento.

## O que há aqui

- **[mvp-draft.md](mvp-draft.md)** — rascunho de alinhamento do MVP (versão 2, atualizado em 04/12/2026). É o documento de trabalho usado para alinhar o escopo com o dono do projeto: o que foi confirmado, o corte do MVP aprovado, o que fica para depois do MVP e o que está fora do escopo. Mantido aqui como registro histórico; se algo nele divergir de uma spec, vale a spec.
- **[magic-collectools-app-final.pdf](magic-collectools-app-final.pdf)** — especificação detalhada do app final (24 páginas, em português): visão, escopo em quatro camadas, histórias de usuário, regras de negócio numeradas e critérios de aceite por domínio, infraestrutura, estrutura OpenSpec e pendências em aberto.
- **[interface/](interface/README.md)** — telas de referência da direção visual escolhida em 22/12/2026, com o que elas mostram e o que não mostram. Orientam o desenvolvimento; o comportamento é o das specs.

## Fonte da verdade

Para desenvolver, leia **`openspec/`** na raiz do repositório — em especial:

- [`../openspec/project.md`](../openspec/project.md) — visão, escopo, matriz MVP × app final, specs, changes e pendências;
- [`../openspec/specs/`](../openspec/specs/) — as specs permanentes, uma pasta por capacidade, com os requisitos normativos;
- [`../openspec/changes/`](../openspec/changes/) — as changes do MVP, com proposal, tasks e deltas de spec.

Toda mudança de comportamento começa por uma change OpenSpec aprovada (ver "Como contribuir" no [README da raiz](../README.md)), nunca por edição direta destes documentos.
