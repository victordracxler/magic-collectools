# Tasks: import-decklists

## 1. Parsers de listas

- [ ] 1.1 Parser de listas Moxfield e Archidekt.
- [ ] 1.2 Parser de listas Manabox e de texto puro.
- [ ] 1.3 Levar o sideboard e os comandantes indicados na lista para as partes do deck criadas na `decks-allocation` (REQ-DEC-02 e REQ-DEC-10). Verificar: uma lista com sideboard cria o deck com as duas contagens certas.

## 2. Criação do deck

- [ ] 2.1 Criar o deck com o formato escolhido; marcar cada carta como possuída/alocada ou faltante (CA-IMP-02). Decidir no design se as faltantes entram como cartas de fora da coleção (REQ-DEC-16).
- [ ] 2.2 Aviso de alocação acima do possuído sem bloquear a criação do deck.
- [ ] 2.3 Resumo prévio com linhas não reconhecidas e motivos.

## 3. Validação

- [ ] 3.1 Testar uma lista em cada formato.
- [ ] 3.2 Rodar `openspec validate`.
