# Tasks: scan-continuous

> Segue o design aprovado em 26/12/2026. As marcas [P1] a [P6] remetem às decisões em `design.md`.
>
> Cada tarefa: escrever o teste citado, vê-lo falhar, implementar o mínimo e vê-lo passar. Textos visíveis ficam em
> `src/messages/pt-BR.json`. **A ordem importa:** a 2.4 decide, com cartas reais, se o resto segue como está.

## 1. Design e plano

- [x] 1.1 **Aprovação do design pelo dono do projeto**, com P1 a P6 respondidas. Verificado: aprovação e data no topo de `design.md`.
- [x] 1.2 Ajustar a proposta, o delta e estas tarefas às escolhas. Verificado: `openspec validate --all` sem erros.

## 2. Leitura no celular

- [x] 2.1 **Trazer o leitor para o app (REQ-SCA-10) [P1].**
  - Arquivos: `package.json`, com `onnxruntime-web` na versão exata; modelos, dicionário e licença em `src/scan/models/`; `src/app/serwist/[path]/route.ts`; criar `src/scan/assets.ts` e `src/scan/assets.test.ts`.
  - Teste que falha primeiro: o SHA-256 de cada modelo é o registrado; a lista do service worker não traz nenhum arquivo do leitor; o segundo uso não baixa de novo.
  - Verificar: `npm test`, `npm run build` e `./scripts/testar-compose.sh`; anotar aqui quanto o celular baixa e se o WASM vai comprimido.
  - Medido em 26/12/2026: 10,1 MB na primeira vez e nada nas seguintes. O WASM vai comprimido (14,8 MB viram 3,8 MB); os modelos, não.
- [x] 2.2 **Ler nome e rodapé de um quadro (REQ-SCA-02, 03 e 10) [P1].**
  - Arquivos: criar `src/scan/text.ts`, `src/scan/text.test.ts`, `src/scan/reader.ts`, `src/scan/reader-messages.ts`, `src/scan/reader.worker.ts` e `tests/e2e/scan.spec.ts`, com cartas desenhadas pelo próprio teste em `tests/support/scan-video.ts`.
  - Teste que falha primeiro: o dicionário fica alinhado, com "Áugure de Crânios" lido com os acentos; uma carta inclinada 3° é lida; um quadro sem carta não devolve nome; nenhum pedido de rede leva imagem.
  - Verificar: `npm test` e `npm run build && npm run test:e2e`.
- [x] 2.3 **Achar a carta e a edição pelo texto (REQ-SCA-01 e 10) [P2, P4].**
  - Arquivos: criar `src/server/cards/identify.ts`, `src/app/api/scan/identificar/route.ts` e `tests/integration/scan.test.ts`.
  - Teste que falha primeiro: um nome com uma letra errada é achado; "Snap" não vira "Aether Snap"; texto qualquer não acha nada; nome em português e em inglês dão a mesma carta, com o idioma de cada um; a frente de uma dupla face basta; edição, número e idioma do rodapé levam à impressão exata; sem rodapé, a edição vem como incerta, a não ser que seja a única; sem idioma no rodapé e com um nome igual ao inglês, vem inglês, e com um igual só em português e espanhol, português; a comum vence a promocional de mesmo número; a rota exige sessão.
  - Verificar: `npm run test:integration`; na base real, tempo abaixo de 300 ms, anotado aqui.
  - Medido em 26/12/2026, na base real, com os 330 textos lidos no teste de viabilidade: mediana de 10 ms e máximo de 145 ms. Dos 110 de cada nível, achou 108 no fácil, 107 no médio e 91 no difícil. Houve uma carta errada, no médio: de "Phyrexian Altar", em duas linhas, só a primeira foi lida, e existe uma ficha "Phyrexian". O idioma veio certo em todas as cartas certas.
- [ ] 2.4 **Primeiro teste com cartas reais (REQ-PLA-10).**
  - Arquivos: criar `src/scan/camera.ts`, `src/lib/scan-client.ts`, `src/components/scan/` e a página `src/app/(app)/scan/page.tsx`, que por enquanto só mostra o que reconheceu, sem gravar e sem link na navegação.
  - Verificar: pelo `./scripts/celular.sh`, no app instalado, o dono do projeto mostra ao menos 20 cartas: em português e inglês, novas e antigas, com e sem protetor, foil e dupla face. Anotar aqui, por grupo, quantas foram reconhecidas, quantas edições vieram certas e o tempo.
  - Ensaio em 27/12/2026, com imagens de cartas em um monitor, que não conta para a meta: 20 cartas reconhecidas e ao menos uma não, em 2,1 s na mediana, com duas acima de 3 s. Nenhuma edição veio do rodapé, o que levou à faixa maior (seção 11 do design). O leitor ficou ativo 26% do tempo. Faltam as cartas físicas.
  - **Parar e rever o design** se menos de 8 em 10 forem reconhecidas ou se o tempo comum passar de 3 s. Registrar também se o PWA basta ou se o APK precisará de recursos nativos (REQ-PLA-09).

## 3. O lote

- [ ] 3.1 **Gravar cada carta em um lote (REQ-SCA-05, REQ-NF-03).**
  - Arquivos: `prisma/schema.prisma`, a migration `lotes_de_scan`, criar `src/server/scan/batches.ts` e as rotas em `src/app/api/scan/lotes/`; alterar `src/server/collection/write.ts` e `tests/integration/scan.test.ts`.
  - Não fazer junto com outra change que mude o `schema.prisma`.
  - Teste que falha primeiro: a carta entra com os atributos do lote; repetir o mesmo envio não soma de novo; duas cópias iguais somam no mesmo item, com dois registros; começar outro lote apaga só o registro do anterior; quando dois itens se juntam, os registros vão com eles; outra conta não vê nem altera o lote.
  - Verificar: `npm run test:integration` e `./scripts/testar-compose.sh`.
- [ ] 3.2 **Escanear para um deck (REQ-SCA-05 e 06) [P5].**
  - Arquivos: `src/server/scan/batches.ts`, `src/server/decks/cards.ts` e `tests/integration/scan.test.ts`.
  - Teste que falha primeiro: a carta entra na coleção e nas principais do deck; sem cópias livres, aloca e devolve o nome do outro deck; se o deck tinha a carta de fora, a cópia ocupa o lugar dela, mantendo a parte do deck e a marca de comandante, e o total não muda.
  - Verificar: `npm run test:integration`.
- [ ] 3.3 **Corrigir uma leitura (REQ-SCA-07 e 09, CA-SCA-03).**
  - Arquivos: `src/server/scan/batches.ts`, a rota de cada carta do lote e `tests/integration/scan.test.ts`.
  - Teste que falha primeiro: trocar a edição de uma leitura deixa só a impressão correta; com 3 cópias no item, só uma muda; trocar para foil cria ou soma ao item foil; a alocação no deck acompanha; trocar por outra carta e remover a leitura funcionam.
  - Verificar: `npm run test:integration`.
- [ ] 3.4 **Desfazer o último lote (REQ-SCA-08) [P6].**
  - Arquivos: `src/server/scan/batches.ts`, `src/app/api/scan/lotes/` e `tests/integration/scan.test.ts`.
  - Teste que falha primeiro: tudo o que entrou sai, e as cópias que já existiam ficam; o deck volta ao que era, com a carta de fora no lugar; uma carta editada depois também sai; se a pessoa já removeu uma, o resto é desfeito sem erro; um item em outro deck continua nele como de fora; desfazer duas vezes não tira mais nada.
  - Verificar: `npm run test:integration`.

## 4. A tela

- [ ] 4.1 **Decidir quando uma carta conta (REQ-SCA-01 e 02) [P3].**
  - Arquivos: criar `src/scan/session.ts` e `src/scan/session.test.ts`.
  - Teste que falha primeiro: um só quadro não confirma; dois iguais confirmam; a carta parada na moldura conta uma vez; ao sair e voltar, conta de novo; outra carta por cima conta sem intervalo; uma leitura falha no meio não conta em dobro; 2 s sem reconhecer geram a dica.
  - Verificar: `npm test`.
- [ ] 4.2 **Escanear em sequência (REQ-SCA-01, 04 e 05, REQ-NF-02 e 09).**
  - Arquivos: `src/app/(app)/scan/page.tsx`, `src/components/scan/`, no lugar da tela de teste, e `src/lib/scan-client.ts`; criar `src/scan/sound.ts`; alterar `src/messages/pt-BR.json` e `tests/e2e/scan.spec.ts`.
  - Teste que falha primeiro: com o vídeo de 10 cartas, as 10 entram sem toque, cada uma com som e confirmação visual; a imagem da lista é a oficial; mudar o local no meio vale só para as seguintes; uma gravação que falha fica na lista e entra ao tentar de novo; o aviso de falta de cópias nomeia o outro deck; em 360 px nada rola para o lado.
  - Verificar: `npm run build && npm run test:e2e`, com capturas nos dois temas.
- [ ] 4.3 **Corrigir, conferir e desfazer na tela (REQ-SCA-07, 08 e 09) [P2].**
  - Arquivos: `src/components/scan/` e `tests/e2e/scan.spec.ts`, reaproveitando `item-fields.tsx` e `printing-picker.tsx`.
  - Teste que falha primeiro: "Conferir edição" aparece só nas incertas e some ao corrigir; "É foil" troca com um toque; a dupla face mostra as duas imagens; "Não é esta carta" leva à busca; desfazer pede confirmação com o total e continua disponível ao reabrir o app.
  - Verificar: `npm run build && npm run test:e2e`.
- [ ] 4.4 **Câmera ou internet indisponíveis (REQ-PLA-04 e 08).**
  - Arquivos: `src/scan/camera.ts`, `src/components/scan/` e `tests/e2e/scan.spec.ts`.
  - Teste que falha primeiro: permissão negada, aparelho sem câmera e câmera em uso trazem cada um o seu motivo e o caminho para Buscar; sem internet, a tela diz que precisa dela; sair da tela desliga a câmera.
  - Verificar: `npm run build && npm run test:e2e`.
- [ ] 4.5 **Ligar o botão central da navegação móvel ao scan,** no lugar do aviso criado na `interface-foundation` (REQ-PLA-13).
  - Arquivos: `src/components/app-navigation.tsx`, `src/messages/pt-BR.json` e `tests/e2e/navigation.spec.ts`.
  - Teste que falha primeiro: no celular, tocar no botão abre `/scan`; no PC, o scan não aparece na navegação.
  - Verificar: `npm run build && npm run test:e2e`.

## 5. Validação

- [ ] 5.1 **Aceite com cartas reais no app instalado no Android (CA-SCA-01).** Verificar: 10 cartas em sequência, sem tocar na tela, todas identificadas e adicionadas. Resultado, aparelho e data anotados aqui.
- [ ] 5.2 **Nenhuma foto guardada (CA-SCA-02).** Verificar: após a 5.1, inspecionar banco, disco do servidor e armazenamento do app no celular; só há referências às imagens oficiais.
- [ ] 5.3 **Corrigir uma identificação errada com carta real (CA-SCA-03).** Verificar: a coleção fica só com a impressão correta. Conferir também uma foil e uma dupla face.
- [ ] 5.4 Atualizar o README e `openspec/project.md`, conferir cada cenário de `openspec/specs/scan/spec.md` e do delta contra o que foi entregue e rodar todas as verificações do `AGENTS.md`. Verificar: lista no PR com o teste de cada cenário e `openspec validate --all` sem erros.
