# Tasks: deck-cards-outside-collection

> Rascunho: as tarefas de 2 e 3 são detalhadas, com arquivos e teste que falha primeiro, depois da aprovação do design.

## 1. Design e plano

- [ ] 1.1 **Aprovação do design pelo dono do projeto**, com P1 a P5 respondidas. Verificar: aprovação e data no topo de `design.md`.
- [ ] 1.2 Ajustar o delta às escolhas e detalhar as tarefas. Verificar: `openspec validate --all` sem erros.

## 2. Dados e regras

- [ ] 2.1 Criar a tabela, com a migration e as restrições (REQ-DEC-16). Verificar: `npm run test:integration` e `./scripts/testar-compose.sh`.
- [ ] 2.2 Adicionar, ajustar, mover, designar comandante e retirar cartas de fora (REQ-DEC-13 e 16). Verificar: a coleção não muda em nenhum caso; `npm run test:integration`.
- [ ] 2.3 Juntar as duas origens no deck, com a marca e as regras do formato (REQ-DEC-16). Verificar: `npm test` e `npm run test:integration`.
- [ ] 2.4 Trocar a carta de fora pela da coleção, somando à que já houver (REQ-DEC-16). Verificar: `npm run test:integration`.
- [ ] 2.5 Cadastrar na coleção e pôr no deck em uma só gravação (REQ-DEC-16). Verificar: se uma parte falha, nada muda; um item idêntico soma; `npm run test:integration`.

## 3. Telas

- [ ] 3.1 Buscar em todas as cartas ao adicionar (REQ-DEC-13). Verificar: `npm run build && npm run test:e2e`.
- [ ] 3.2 Mostrar a marca, a contagem no alto e a troca pela cópia da coleção (REQ-DEC-16). Verificar: `npm run build && npm run test:e2e`, em PC e celular e nos dois temas.
- [ ] 3.3 Oferecer "Adicionar também à minha coleção", com os campos do cadastro (REQ-DEC-16). Verificar: `npm run build && npm run test:e2e`, em PC e celular.

## 4. Verificação final

- [ ] 4.1 Conferir cada cenário do delta, o README e `openspec/project.md`. Verificar: lista no PR com o teste de cada um.
- [ ] 4.2 O dono do projeto completa um deck real com terrenos básicos e uma carta que não tem. Verificar: resultado e data registrados aqui.
