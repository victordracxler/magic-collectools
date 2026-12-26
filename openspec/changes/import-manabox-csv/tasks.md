# Tasks: import-manabox-csv

## 1. Importação Manabox

- [ ] 1.1 Parser do CSV do Manabox (edição, foil, condição, idioma, quantidade). Definir, com o CSV real, a correspondência da escala de condição do Manabox com M, NM, SP, MP, HP e D e a do acabamento *etched* (decisões P6 e P7 do design de `collection-core`).
- [ ] 1.2 Resumo prévio: o que será criado, atualizado ou ignorado, com motivo das linhas não reconhecidas.
- [ ] 1.3 Importar o CSV real com 642 cartas e validar edição, foil, condição e idioma (CA-IMP-01).
- [ ] 1.4 Desfazer a importação enquanto for o lote mais recente daquele tipo.

## 2. Exportação

- [ ] 2.1 Exportação CSV/JSON da coleção (todos os atributos) e dos decks (formato, comandantes e alocações, com o sideboard e as cartas de fora da coleção identificados).
- [ ] 2.2 Validar que a exportação pode ser reimportada sem perda de atributos (CA-IMP-03).
- [ ] 2.3 Validar que a exportação não contém senhas, credenciais ou dados de outros usuários.
- [ ] 2.4 Acrescentar "Importar e exportar" à navegação do PC e a "Mais" no celular, em `src/lib/navigation.ts`, criado na `interface-foundation` (REQ-IFC-01 e REQ-PLA-13). Verificar: no PC e no celular, a entrada abre a tela de importação e exportação.

## 3. Validação

- [ ] 3.1 Testar lote parcial: usuário vê exatamente o que entrou e o que falhou.
- [ ] 3.2 Rodar `openspec validate`.
