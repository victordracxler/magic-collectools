# Tasks: scan-continuous

> Segue o design aprovado em 26/12/2026, com o acréscimo de 27/12/2026. As marcas [P1] a [P8] remetem às decisões em `design.md`.
>
> Cada tarefa: escrever o teste citado, vê-lo falhar, implementar o mínimo e vê-lo passar. Textos visíveis ficam em
> `src/messages/pt-BR.json`. **A ordem importa:** a 2.4 dá a referência com cartas reais, e a 2.7 diz se os cantos
> bastam.

## 1. Design e plano

- [x] 1.1 **Aprovação do design pelo dono do projeto**, com P1 a P6 respondidas. Verificado: aprovação e data no topo de `design.md`.
- [x] 1.2 Ajustar a proposta, o delta e estas tarefas às escolhas. Verificado: `openspec validate --all` sem erros.
- [x] 1.3 **Aprovação do acréscimo de 27/12/2026 pelo dono do projeto** (seção 12 do design), com P7 e P8 respondidas. Verificado: aprovação e data no topo de `design.md`.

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
  - Feita com a versão sem cantos (commit `337448c`), no mesmo dia da 2.7. A 2.5 e a 2.6 podem vir antes (decisão do dono do projeto em 27/12/2026).
  - Para servir de referência à 2.7, anotar também o aparelho, a luz, o fundo e a lista das cartas, por edição e número.
  - **Se menos de 8 em 10 forem reconhecidas ou se o tempo comum passar de 3 s,** os grupos 3 e 4 esperam a 2.7; senão, o grupo 3 pode andar junto com a 2.5 e a 2.6, e o 4 vem depois da 2.7. Registrar também se o PWA basta ou se o APK precisará de recursos nativos (REQ-PLA-09).
- [x] 2.5 **Achar os cantos em uma imagem (REQ-SCA-11) [P8].**
  - Arquivos: criar `src/scan/corners.ts` e `src/scan/corners.test.ts`.
  - Teste que falha primeiro: uma carta desenhada em perspectiva pelo próprio teste, em fundo claro, escuro e estampado, tem os quatro cantos com erro menor que 3% da largura; um retângulo de 9 por 16, uma carta deitada e uma carta ao lado da moldura não são aceitos; uma imagem lisa não devolve nada.
  - Verificar: `npm test`; medir o tempo em Chromium, sem e com o processador 4 e 6 vezes mais lento, e anotar aqui. **Se passar de 300 ms a 4 vezes, parar e rever a P8.**
  - Medido em 27/12/2026, em cenas simuladas de 1080 × 1920: mediana de 49 ms, 185 ms a 4 vezes e 283 ms a 6 vezes; máximo de 61, 244 e 379 ms. Reduzir a imagem soma 7, 30 e 45 ms. Em 240 cenas, os cantos saíram com erro de até 3% em 61% e de até 10% em 88%; nos outros 12%, nada foi achado e vale a moldura.
- [x] 2.6 **Ler a carta já corrigida (REQ-SCA-03 e 11).**
  - Arquivos: `src/scan/camera.ts`, `src/scan/camera.test.ts`, `src/scan/reader-messages.ts`, `src/scan/reader.ts`, `src/scan/reader.test.ts`, `src/scan/reader.worker.ts`, `src/components/scan/watch-cards.ts`, `tests/support/scan-video.ts` e `tests/e2e/scan.spec.ts`.
  - Teste que falha primeiro: uma carta girada 12° e outra com 75% da moldura são lidas com edição e idioma; uma carta da cor do fundo, alinhada, continua sendo lida; os testes atuais do scan passam sem mudança; nenhum pedido de rede leva imagem.
  - Verificar: `npm test` e `npm run build && npm run test:e2e`.
  - Medido em 27/12/2026, em 100 cenas simuladas: carta certa de 50% para 91% e edição certa de 41% para 79% (seção 12 do design).
- [ ] 2.7 **Repetir o teste com as mesmas cartas (REQ-SCA-11, REQ-PLA-10) [P7].**
  - Verificar: pelo `./scripts/celular.sh`, com as cartas, o aparelho, a luz e o fundo da 2.4, primeiro alinhadas e depois inclinadas e fora de distância; resultados anotados aqui ao lado dos anteriores. Nenhum grupo pode piorar. A decisão do dono do projeto e a data ficam em `design.md`.
  - **Parar e rever o design** se nem com os cantos 8 em 10 forem reconhecidas ou se o tempo comum passar de 3 s.
- [ ] 2.8 **Provar o reconhecimento pela arte, fora do repositório, só se a 2.7 não atingir a P7.** Se atingir, marcar como dispensada, com o motivo.
  - Arquivos: nenhum do app. Script, índice e fotos ficam fora do repositório, que é público.
  - Verificar: anotados em `design.md`, para as mesmas fotos, carta certa, edição certa, carta errada, cartas de outros jogos aceitas, tempo no celular e tamanho do download, ao lado dos números do texto com cantos; e a escolha do dono do projeto, com a data: parar, propor uma change para a arte ou levar os números à `android-apk`.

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

- [ ] 4.1 **Decidir quando uma carta conta (REQ-SCA-01, 02 e 12) [P3].**
  - Arquivos: criar `src/scan/session.ts` e `src/scan/session.test.ts`.
  - Conferir também a troca por uma carta de imagem muito parecida: hoje, `pace.ts` pode não perceber que a cena mudou.
  - Teste que falha primeiro: um só quadro não confirma; dois iguais confirmam; a carta parada na moldura conta uma vez; ao sair e voltar, conta de novo; outra carta por cima conta sem intervalo; uma cópia igual por cima, sem a moldura ficar vazia, não conta sozinha; uma leitura falha no meio não conta em dobro; várias falhas de rede seguidas, ou várias leituras ilegíveis com a carta na moldura, também não; 2 s sem reconhecer geram a dica.
  - Verificar: `npm test`.
- [ ] 4.2 **Escanear em sequência (REQ-SCA-01, 04, 05 e 12, REQ-NF-02 e 09).**
  - Arquivos: `src/app/(app)/scan/page.tsx`, `src/components/scan/`, no lugar da tela de teste, e `src/lib/scan-client.ts`; criar `src/scan/sound.ts`; alterar `src/messages/pt-BR.json` e `tests/e2e/scan.spec.ts`.
  - Teste que falha primeiro: com o vídeo de 10 cartas, as 10 entram sem toque, cada uma com som e confirmação visual; o "+1" soma uma cópia da última carta; a imagem da lista é a oficial; mudar o local no meio vale só para as seguintes; uma gravação que falha fica na lista e entra ao tentar de novo; com a carta já contada na moldura, a identificação falha por alguns segundos e volta, e a carta segue contada uma vez; o aviso de falta de cópias nomeia o outro deck; em 360 px nada rola para o lado.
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
