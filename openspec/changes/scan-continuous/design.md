# Design: scan-continuous

> **Status: aprovado pelo dono do projeto em 26/12/2026,** com a opção A em P1 a P6, inglês como idioma na dúvida (P4) e os pontos
> conferidos na aprovação (ver [Decisões do dono do projeto](#decisões-do-dono-do-projeto)).
>
> **Acréscimo aprovado pelo dono do projeto em 27/12/2026:** a seção 12, com a opção A em P7 e P8.

## Context

O motivo e o escopo estão em `proposal.md`; os requisitos, no delta. O que condiciona a solução:

- **A carta precisa ser reconhecida em português e em inglês.** A base tem os nomes nos dois idiomas, com 543.221 impressões de
  38.532 cartas.
- **O nome não diz a edição.** Só 15.141 das 34.850 cartas, sem contar fichas e cartas de arte, têm uma única impressão em inglês.
  O que diferencia as outras está no rodapé: o número e, nas cartas de 2015 em diante, também o código da edição e o idioma.
- **Gravar exige internet no MVP** (REQ-PLA-04). O scan pode, então, consultar o servidor.
- **Alocar já tem função pronta.** `addCard()` cadastra e aloca na mesma gravação e devolve o aviso de falta de cópias.
- **Não há registro de lote.** `addItem()` soma cópias iguais, e hoje nada diz quais vieram de um scan.

### Teste de viabilidade (26/12/2026)

Feito fora do repositório, com 110 cartas sorteadas da base (40 em português e 70 em inglês, de 1993 a 2026). A imagem oficial de
cada uma virou uma foto simulada de 1080 × 1920, com inclinação, desfoque, ruído, sombra e reflexo em três níveis.
**Não substitui o teste com cartas reais:** não há foil, protetor plástico, mão na frente nem foco da câmera.

Carta reconhecida em **um único quadro**, de 110:

| Leitor | Fácil | Médio | Difícil |
|---|---|---|---|
| PP-OCRv6 tiny (6,2 MB) | 108 | 106 | 91 |
| PP-OCRv5 latin (8,1 MB, mais 1,8 MB para localizar o texto) | 108 | 106 | 92 |
| Tesseract, com o texto já localizado pelo PP-OCR | 95 | 98 | não medido |

Com o PP-OCRv6 tiny:

| | Fácil | Médio | Difícil |
|---|---|---|---|
| Edição certa, de 110 | 89 | 81 | 50 |
| Edição dada como segura | 85 | 73 | 40 |
| Dessas, erradas | 5 | 4 | 1 |

- **Carta errada:** nenhuma em 220 leituras nos níveis fácil e médio; 5 em 330 no difícil.
- **Vários quadros ajudam.** No difícil, 106 das 110 foram reconhecidas em ao menos um de três quadros, e 97 em dois ou mais. Uma
  carta teve o mesmo erro em dois quadros.
- **Toda edição "segura" e errada era da The List,** reimpressão que repete o rodapé da original e só muda um símbolo pequeno.

Tempo por leitura, em uma thread, no Chromium. As colunas 4x e 6x usam a desaceleração de processador do navegador, como
estimativa de um celular:

| Parte | PC | 4x mais lento | 6x mais lento |
|---|---|---|---|
| Nome | 53 ms | 223 ms | 363 ms |
| Rodapé | 166 ms | 631 ms | 1.013 ms |

O PP-OCRv5 latin levou cerca de três vezes mais para ler as linhas. A busca aproximada do nome no banco levou de 64 a 153 ms.

## Goals / Non-Goals

**Goals:**

- Do momento em que a carta para diante da câmera até o som, cerca de 1,5 s em um celular intermediário. O número é uma meta, a
  confirmar no aparelho.
- Nunca registrar uma carta com base em um só quadro.
- Errar para o lado de não reconhecer: a pessoa mostra de novo, em vez de caçar um erro na coleção.
- Descobrir cedo, com cartas reais, se o PWA basta (REQ-PLA-10).

**Non-Goals:**

- Detectar foil pela câmera. Reflexo não é prova; vale o acabamento do lote, com correção à mão.
- Ler cartas em japonês, coreano, russo ou chinês. O teste não as cobriu; elas entram pela busca.
- Distinguir The List da impressão original.
- Escanear sem internet (REQ-PLA-06) ou no PC (REQ-IFC-01).
- Aplicar uma edição fixa ao lote inteiro.

## Decisions

### 1. Ler o texto no celular e procurar no servidor

O celular lê o nome e o rodapé. Só o **texto** vai para o servidor, que o compara com a base e devolve a carta. A imagem não sai do
aparelho, não vai para arquivo nem para cache e é descartada após cada leitura (REQ-SCA-03).

O leitor é o **PP-OCRv6 tiny**, da PaddlePaddle, com licença Apache-2.0, executado pelo `onnxruntime-web`. Reconhece tantas cartas
quanto o maior e lê as linhas em cerca de um terço do tempo.

**Alternativas:**
- *Tesseract:* menor e mais conhecido, mas perdeu mais cartas, sobretudo as antigas.
- *Comparar a imagem com as oficiais:* não depende de texto legível, mas exige calcular e guardar uma assinatura de cada
  imagem da base, e a mesma arte se repete em várias edições. Fica como reforço, se o teste real mostrar que o texto não basta
  (seção 12).
- *`TextDetector`, do próprio navegador:* a documentação do Chrome o coloca atrás de uma opção experimental.
- *Reconhecer no servidor:* ver P1.

### 2. Arquivos do leitor

- O pacote `onnxruntime-web` entra na versão exata, usando só a variante WASM.
- Os dois modelos e o dicionário ficam no repositório, com a licença e o SHA-256 de cada um conferido em teste. São 6,2 MB. O build
  não depende de baixar nada de terceiros.
- O arquivo WASM, de 14,8 MB (3,8 MB comprimido), sai do pacote no build.
- **O download só acontece ao abrir o scan pela primeira vez,** com o progresso na tela, e fica guardado no aparelho. Os
  arquivos do leitor não entram na lista que o service worker guarda na instalação.
- Uma só thread. Usar várias exige cabeçalhos de isolamento que afetam as imagens do Scryfall, e o ganho medido foi de cerca de 25%.

### 3. Uma camada só para câmera e leitura

Tudo fica em `src/scan`, sem React e sem chamadas à API, como pede REQ-PLA-10. Trocar o leitor por um nativo, em um APK, muda só essa
pasta.

| Arquivo | Papel |
|---|---|
| `camera.ts` | Pede a câmera traseira, liga e desliga, lanterna se houver e os motivos de falha |
| `reader.worker.ts` | Leitor, em um Web Worker, para a tela não travar |
| `corners.ts` | Acha os quatro cantos da carta; função pura (seção 12) |
| `text.ts` | Localiza as linhas e transforma o resultado do modelo em texto |
| `session.ts` | Decide quando uma carta foi confirmada e quando esperar a próxima; função pura, testável sem câmera |
| `sound.ts` | Som e vibração |

### 4. O ciclo de cada carta

A tela mostra a câmera com uma moldura do tamanho da carta. O app acha os cantos da carta e lê só as faixas do nome e do rodapé dela;
sem os cantos, usa as da moldura (seção 12).

1. **Procurando:** lê o nome quando a cena muda (seção 11). Texto que não se parece com carta nenhuma é ignorado.
2. **Confirmando:** dois quadros seguidos com a mesma carta a confirmam. O rodapé é lido até trazer a edição, em no máximo três
   quadros.
3. **Registrada:** som, vibração, moldura verde e a carta oficial no alto da lista. Edição incerta tem outro som e a marca da P2.
4. **Aguardando a próxima:** a mesma carta só conta de novo conforme a P3.

A gravação acontece em paralelo com a leitura seguinte. **Demora é visível** (REQ-NF-02): passados 2 s com uma carta na moldura sem
reconhecê-la, a tela diz o que tentar: aproximar, reduzir o reflexo ou adicionar pelo nome.

### 5. Do texto à carta

`POST /api/scan/identificar` recebe as linhas lidas e devolve a carta, a impressão mais provável, o idioma e se a edição é segura.

- **Nome:** o banco traz os candidatos parecidos, e o servidor os ordena pela diferença de letras entre os nomes inteiros. Assim,
  "Snap" não vira "Aether Snap". Aceita a partir de 80% de semelhança; nomes curtos exigem mais. Título em duas linhas, de algumas
  versões especiais, também é testado com as linhas juntas.
- **Dupla face e divididas:** vale o nome da face da frente ou o nome inteiro.
- **Edição:** entre as impressões daquela carta, pontua código da edição, número e ano do rodapé. É segura quando a carta só tem uma
  impressão ou quando uma só se destaca. Entre a comum e a promocional de mesmo número, fica a comum.
- **Nomes repetidos:** 237 nomes em inglês pertencem a mais de uma carta. O rodapé desempata; se não bastar, vai como incerta.
- **Idioma:** vale o código do rodapé; sem ele, o do nome lido, quando esse nome só existe em um idioma. Se nenhum dos dois decidir,
  inglês (P4). Um nome igual em português e espanhol, mas diferente em inglês, vai como português.

### 6. O lote

Duas tabelas novas:

| Modelo | O que guarda |
|---|---|
| `ScanBatch` | A conta, quando começou e quando terminou |
| `ScanEntry` | Uma carta escaneada: o item que recebeu a cópia, o deck, se ocupou o lugar de uma carta de fora e se a edição está a conferir |

- **Um lote é uma sessão,** de "Começar" a "Concluir". Mudar destino ou atributos no meio vale para as próximas cartas e continua no
  mesmo lote.
- **Só o último lote de cada conta é guardado,** e começar outro apaga o registro do anterior, não as cartas dele. O desfazer
  continua disponível depois de fechar o app.
- **Cada carta entra na hora,** com quantidade 1. Se a sessão cair, o que já entrou está gravado e continua desfazível.
- **Sem duplicar:** o celular cria o identificador de cada leitura. Repetir o envio após uma falha de rede não soma de novo.
- **Falha à vista** (REQ-NF-03): a carta que não foi gravada fica na lista, com "Tentar de novo".
- **Quando itens se juntam,** `mergeItems()` passa a levar junto os registros do scan.

### 7. Destino e avisos

- **Só coleção:** usa a gravação de hoje, que já entrega as cópias livres aos decks que esperavam a carta.
- **Coleção e deck:** cadastra e aloca nas principais, na mesma gravação. Sem cópias livres, o aviso com o outro deck aparece na
  linha da carta, sem parar o scan (REQ-SCA-06). Se o deck já tem a carta de fora, a cópia ocupa o lugar dela, na ordem que o app já
  usa: comandante, principais e sideboard (P5).

### 8. Corrigir e desfazer

- **Corrigir** abre a carta a partir da lista, com edição, acabamento, idioma, condição e local, nos campos que já existem. Foil e
  dupla face têm atalho próprio (REQ-SCA-09): "É foil" troca com um toque, e a dupla face mostra as duas imagens.
- **"Não é esta carta"** abre a busca por nome ou remove aquela leitura.
- A correção move **uma cópia,** a daquela leitura, e o item errado some se ficar sem cópias.
- **Desfazer o lote** pede confirmação e diz quantas cartas saem. Devolve cada deck ao que era, inclusive as cartas de fora cujo lugar
  foi ocupado. Um item que fique sem cópias e esteja em outro deck continua nele como carta de fora (REQ-COL-05).

### 9. A tela

`/scan`, aberta pelo botão central da barra do celular. Antes de começar: destino e atributos do lote, com os últimos usados. O toque
em "Começar" também libera o som, que o navegador bloqueia sem um toque.

- Durante a sessão, a tela do celular não apaga, e a câmera desliga ao sair, ao concluir ou ao trocar de app.
- Sem câmera ou sem permissão, a tela explica o motivo e leva a Buscar (REQ-PLA-08). Sem internet, diz que o scan precisa dela.
- Funciona também no navegador do celular; o aceite vale para o app instalado.

### 10. Testes

- **Unidade:** `session.ts`, com sequências de leituras; `corners.ts`, com cartas desenhadas em perspectiva; `text.ts`; SHA-256 dos
  modelos.
- **Integração:** textos com erros reais do teste de viabilidade contra a base de teste; lote, repetição de envio, correção, desfazer
  e isolamento entre contas.
- **Ponta a ponta:** um vídeo gerado na página, com cartas desenhadas pelo teste, entra no lugar da câmera. O repositório não leva
  imagem oficial.
- **Cartas reais:** no Android do dono do projeto, em três momentos: logo após o leitor (2.4), com os cantos (2.7) e no aceite (5.1).

### 11. Detalhes decididos na implementação

Em 26/12/2026, na leitura (tarefas 2.1 a 2.4):

- **Os modelos ficam em `src/scan/models`,** e não em `public/ocr`. O empacotador do Next os publica, junto com o WASM, com o conteúdo
  no nome do arquivo. Isso dispensa um passo de cópia no build, e uma versão nova nunca usa um arquivo velho.
- **O script que abre o leitor fica fora da lista do service worker.** Ele recebe os parâmetros depois do `#` do endereço, e uma
  resposta guardada os perde: o leitor não abria no app instalado.
- **`reader-messages.ts` separa o que os dois lados do leitor compartilham.** Se o worker importa o arquivo que o abre, o build não
  termina.
- **O código da edição só vale ao lado do idioma,** como em "NCC • PT". Sozinho, ONE ou WAR pode ser uma palavra do texto da carta.
- **O leitor só trabalha quando há algo novo para ler** (`src/scan/pace.ts`). No primeiro uso no celular, em 26/12/2026, o
  celular esquentou bastante: as leituras seguiam sem pausa, até com a carta já reconhecida. Agora, uma miniatura do quadro diz se a
  cena mudou. Com a carta reconhecida e parada, não há leitura; com a moldura vazia, há no máximo uma por segundo.
- **O rodapé é procurado até 21% abaixo da moldura.** No ensaio com imagens de cartas em um monitor, em 27/12/2026, o nome foi lido em 20 cartas e
  o código da edição em nenhuma. Em 24 imagens simuladas, com a carta 18% maior que a moldura, o nome saiu em 22 e o rodapé em
  nenhuma. Com a faixa maior, em 20 imagens, a edição sai igual com a carta de 90% a 125% da moldura. A leitura do rodapé passa a
  levar cerca de 70% mais tempo, só enquanto a carta é confirmada.
- **Fichas, cartas de arte, promocionais e The List** só são escolhidas se nenhuma impressão comum tiver tantas pistas quanto elas.

### 12. Achar a carta fora da posição ideal

Acréscimo de 27/12/2026 (REQ-SCA-11 e 12).

**O problema.** `BANDS`, em `reader.worker.ts`, supõe que a carta está no lugar da moldura. Fora dele, o nome e o rodapé saem das faixas. A faixa
maior do rodapé (seção 11) cobriu parte dos casos e custou cerca de 70% mais tempo de leitura.

**De onde vêm os números.** Uma análise do scan do ManaBox e uma comparação de métodos foram feitas fora do repositório, em 27/12/2026. Os
documentos estão na pasta vizinha `rea-manabox/saida/`: `contexto-openspec-scanner.md`, com a decisão, a comparação e um detector de referência
em Python, e `relatorio-scanner.md`, com o funcionamento do ManaBox. São apoio: o necessário para implementar está aqui. Do ManaBox entram só
ideias, sem código, modelo nem dados.

Foram 120 cartas em inglês, em 480 fotos **simuladas**, com um só quadro cada:

| | Carta certa | Edição certa |
|---|---|---|
| Leitor de hoje, pela moldura | 77% | 53% |
| Leitor de hoje, com os cantos achados | 94% | 68% |
| Só a arte, com cantos | 99% | 48% |
| Arte e rodapé, com cantos | 99% | 76% |

O leitor de hoje foi de 95% (alinhada) a 62% (perto ou longe) e 57% (inclinada); com os cantos, ficou entre 92% e 95% em todas as posições.
**Não substitui cartas reais:** faltaram foil, protetor, mão, foco e cartas em português.

**Etapas.** Decididas pelo dono do projeto em 27/12/2026. Cada uma só começa se a anterior não bastar:

| Etapa | O que é | Tarefa |
|---|---|---|
| 1. Referência | Cartas físicas no scan atual | 2.4 |
| 2. Cantos | Achar os cantos e repetir com as mesmas cartas | 2.5 a 2.7 |
| 3. Arte | Provar o reconhecimento pela arte fora do app | 2.8 |
| 4. APK | O mesmo app em Capacitor, com o scan nativo, se a arte valer a pena e for lenta demais no navegador | `android-apk`, depois do MVP |

Ainda em 27/12/2026, o dono do projeto adiantou os cantos: a 2.5 e a 2.6 podem ser feitas antes da 2.4, porque as cartas físicas ainda não
estavam à mão. A referência não se perde: no dia do teste, a versão sem cantos (commit `337448c`) é aberta antes da nova, com as mesmas
cartas.

Foram recusados: refazer o scan do zero, porque leitor, ritmo e busca funcionam; refazer o app com outra base, porque o scan já está isolado em
`src/scan`; um APK separado só para o scan, que seriam dois apps para manter; e trocar o texto pela imagem, que erra mais a edição.

**Achar os cantos.** `corners.ts` recebe a imagem em tons de cinza e a posição da moldura e devolve quatro cantos ou nada. Roda no worker do leitor.

1. Reduz o quadro para 400 pontos de largura.
2. Separa a carta do fundo de mais de um modo, por bordas e por contraste local. Nenhum serve sozinho para mesa clara, escura e estampada.
3. Pega os contornos maiores, ignora os que encostam na borda da imagem e aproxima cada um de quatro lados.
4. Ajusta uma reta ao meio de cada lado e cruza as retas: os cantos da carta são arredondados, e o vértice fica fora dela.
5. Aceita só o que tem forma de carta: convexo, com lados opostos na razão de 0,6 ou mais; proporção, **já descontada a perspectiva**, de 0,671 a
   0,781 (a carta tem 0,716); e cantos a menos de 45% da largura da moldura dos cantos dela, o que descarta a carta ao lado.

6. Aceita só o que tem uma borda de verdade sob os quatro lados. O contraste local cria um halo em volta da carta, e ele passava por ela.

Os limites de forma são os da medição externa. A largura de 400 pontos e a etapa 6 saíram da implementação.

**Ler com a perspectiva corrigida.**

- `grabCard()` corta a carta que está perto demais. A câmera passa a entregar o quadro inteiro do vídeo, com a posição da moldura, ainda só em
  memória (REQ-SCA-03). A parte que a tela mostra não basta: a faixa larga do rodapé (seção 11) passa dela.
- O `drawImage` do canvas gira e aumenta, mas não corrige perspectiva. Com os cantos, cada faixa e cada linha é montada ponto a ponto a partir
  dos pixels do quadro.
- A faixa do rodapé fica mais justa que a da moldura: de 89% a 106% da altura da carta, contra 85% a 121%. A folga cobre o erro mais comum
  dos cantos, que é pegar a linha de dentro da borda preta em uma mesa escura.
- **Sem os cantos, tudo segue como hoje,** com as faixas largas. É o que garante não piorar.

**Medido na implementação, em 27/12/2026.** O leitor sem cantos (commit `337448c`) e o novo leram as mesmas 100 cenas simuladas no
Chromium, com um só quadro cada: cartas em português e inglês em cinco mesas (clara, preta, madeira, estampada e entre outras cartas). **Não
substitui cartas reais.**

| | Carta certa, antes | Com cantos | Edição certa, antes | Com cantos |
|---|---|---|---|---|
| Alinhada | 96% | 96% | 80% | 84% |
| Longe | 0% | 88% | 0% | 76% |
| Perto | 88% | 92% | 76% | 80% |
| Inclinada | 16% | 88% | 8% | 76% |
| **Total** | **50%** | **91%** | **41%** | **79%** |

- A leitura completa, com nome e rodapé, levou 658 ms, contra 611 ms, com vários navegadores ao mesmo tempo.
- O pior fundo é o de outras cartas encostadas: 75% de cartas certas, contra 35% antes. Quando os cantos não são achados ali, a leitura
  pela moldura pode pegar o nome da vizinha, como já acontecia.

**O que conta como "a carta saiu".** Hoje, `identify()`, em `watch-cards.ts`, devolve `null` tanto para "não é carta" quanto para falha de rede, e
duas seguidas apagam a última carta contada. Em `session.ts`, a leitura terá quatro resultados:

| Resultado | Quando | Efeito na contagem |
|---|---|---|
| Carta | o servidor achou | o da seção 4 |
| Sem resposta | falha de rede ou do servidor | nenhum |
| Ilegível | há cantos ou texto, mas nenhuma carta | nenhum sobre a carta já contada; não confirma uma nova |
| Vazio | nem cantos nem texto | após dois quadros, a carta saiu |

Uma cópia igual posta por cima não conta sozinha, porque a moldura não fica vazia: ela entra pelo "+1" (P3).

Em um fundo estampado, o app pode demorar a esquecer a última carta e não contar uma cópia igual mostrada em seguida. A pessoa percebe e usa o "+1".
O erro oposto, contar a mais, passaria despercebido.

**A prova da arte** só acontece se a etapa 2 não atingir a meta da P7. É feita fora do app e do repositório, com um índice de todas as artes, cerca de 56
mil (a medição usou 3.200), e umas 100 fotos reais, incluindo cartas de outros jogos. O app continua sem salvar fotos: elas vêm da câmera do
celular. O ponto de partida é o DINOv2-small em int8, de 24,5 MB e licença Apache-2.0. O tempo é o maior risco: 274 ms por imagem em um PC, ou de 1,1
a 1,6 s no celular, pela estimativa do teste de viabilidade. Vira change própria se trouxer ao menos 5 pontos a mais em carta ou edição, com no
máximo 1% de carta errada; se só o tempo não couber, o dono do projeto decide entre esperar o APK e aceitar a demora. Essa change terá de mudar
REQ-SCA-03 e REQ-SCA-10, porque um resumo da imagem iria ao servidor.

## Risks / Trade-offs

- **[A simulação pode ser otimista]** → O primeiro teste com cartas reais vem antes do banco e da tela final. Se menos de 8 em 10
  cartas forem reconhecidas ou se o tempo passar de 3 s, o lote e a tela esperam os cantos (seção 12). Se nem com eles passar, a implementação
  para e o design é revisto.
- **[Cantos errados pioram uma leitura que daria certo]** → Na simulação, 14% das fotos tiveram cantos errados, e o nome saiu certo em 88% delas.
  Se o nome não for achado com os cantos, o quadro seguinte é lido pela moldura.
- **[O detector de cantos pesa no celular]** → No Chromium, 49 ms em um PC e 185 ms com o processador 4 vezes mais lento (tarefa 2.5). Só roda
  quando há leitura. Falta medir no celular.
- **[Foil e protetor plástico refletem]** → Vários quadros, lanterna opcional e a dica na tela. É o que o primeiro teste mais observa.
- **[Edição errada passa despercebida]** → Só vai como segura a que tem prova no rodapé; as outras ficam marcadas. The List é a exceção
  conhecida e se corrige à mão.
- **[Carta antiga sem número]** → Vai quase sempre como incerta. A alternativa seria comparar imagens.
- **[Cerca de 10 MB na primeira vez]** → Só para quem abre o scan, uma vez, com progresso. A tarefa confere se o servidor comprime o
  WASM; sem isso, seriam 21 MB.
- **[Modelos aumentam o repositório público em 6,2 MB]** → Aceito, para o build não depender de terceiros. A licença vai junto.
- **[Muda `schema.prisma`]** → Não fazer ao mesmo tempo que a `home-page` ou a `card-rulings`.

## Migration Plan

1. A migration só cria as duas tabelas; nada existente muda.
2. O botão central da barra continua com o aviso atual até a tela estar completa. A ligação é a última tarefa de código.
3. Para reverter, volta-se o código. As tabelas podem ficar, vazias ou não.

## Decisões do dono do projeto

P1 a P6 são de 26/12/2026. Em 27/12/2026, o dono do projeto decidiu as etapas da seção 12, que elas ficam nesta change, P7, P8 e o
ajuste da P3.

### P1. Onde a carta é lida

- **A. No celular (escolhida).** A foto nunca sai do aparelho. Custa cerca de 10 MB no primeiro uso, e a velocidade depende do
  aparelho.
- B. No servidor, só em memória. Nada para baixar, mas cada quadro viaja pela rede, o servidor precisa de mais processador e a foto sai
  do aparelho.

### P2. Quando a edição não fica clara

No nível médio do teste, isso aconteceu com 33 das 106 cartas reconhecidas.

- **A. Entra a mais provável, com a marca "Conferir edição" (escolhida).** O scan não para, e a lista filtra as marcadas para
  corrigir no fim.
- B. O scan para e pergunta. Nada entra em dúvida, mas quebra o "10 cartas sem tocar na tela" (CA-SCA-01).
- C. A carta não entra e fica em uma lista de pendentes.

### P3. A mesma carta duas vezes seguidas

Quem tem 4 cópias iguais vai mostrá-las em sequência.

- **A. Conta de novo quando a carta sai da moldura ou outra é posta por cima, e a última carta tem um botão "+1"
  (escolhida).** Ajustada pelo dono do projeto em 27/12/2026: uma cópia **igual** posta por cima, sem a moldura ficar vazia, só conta
  pelo "+1". Distingui-la da mesma carta parada dependeria de adivinhar pelo movimento, com risco de contar em dobro.
- B. Nunca conta sozinha; só pelo "+1". Não há risco de contar em dobro, mas exige tocar na tela.

### P4. O idioma da cópia

O delta pede um idioma padrão do lote, mas o app costuma conseguir ler o da carta: em 43 das 48 de 2015 em diante, no nível fácil.

- **A. O lote ganha a opção "Automático", que já vem marcada (escolhida).** Usa o idioma lido e, **na dúvida, inglês**,
  e não português, que era a recomendação. Escolher um idioma no lote continua possível.
- B. Sempre o idioma do lote. Uma pilha misturada exige trocar o campo ou corrigir.

### P5. Escanear para um deck que já tem a carta como "Fora da coleção"

- **A. A cópia escaneada ocupa o lugar dela (escolhida).** O deck continua com o mesmo total. Combina com montar a lista antes e
  escanear as cartas depois.
- B. Soma. O deck fica com as duas, e a pessoa apaga a de fora.

### P6. Desfazer depois de editar uma carta do lote

Por exemplo, a pessoa escaneia, muda o local de uma carta no dia seguinte e então desfaz o lote.

- **A. A cópia sai mesmo editada (escolhida).** É o que "remove todos os itens daquela sessão" (REQ-SCA-08) diz.
- B. A editada fica, e o app avisa quantas ficaram.

### P7. Quando os cantos bastam

O piso (8 em 10 cartas e 3 s) e a meta de tempo (1,5 s) não dizem quando parar de melhorar.

- **A. Ao menos 18 de 20 cartas, nenhuma errada e tempo mediano de até 2 s (escolhida).** Cobra mais que o piso sem exigir a perfeição; no
  ensaio com o monitor, a mediana foi de 2,1 s.
- B. O piso. Termina antes, mas duas cartas perdidas em dez incomodam em uma pilha.
- C. As 20 cartas. Quase certamente leva à prova da arte.

### P8. Como achar os cantos

- **A. Código próprio, em TypeScript (escolhida).** Sem download novo, e `text.ts` já agrupa pontos e ajusta retas. Exige mais testes.
- B. OpenCV.js. As funções vêm prontas, mas é outro arquivo WASM para baixar, de tamanho e tempo ainda não medidos.

### Pontos conferidos na aprovação

Foram apresentados com o design e aprovados junto com ele:

- Cada leitura vale 1 cópia e, com destino em um deck, vai para as principais. Só entra no sideboard ou como comandante se ocupar o
  lugar de uma carta de fora que já estava assim (P5).
- Só o último lote pode ser desfeito, e apenas até começar outro.
- Cartas em japonês, coreano, russo e chinês ficam fora do scan e entram pela busca.
- Um nome igual em português e espanhol, mas diferente em inglês, como "Relâmpago" e "Relámpago" sem o acento, não pode ser de uma
  carta em inglês. Sem o rodapé legível, o app registra português.
- A meta de 1,5 s e os limites do primeiro teste real, 8 em 10 cartas e 3 s, valem como referência para o teste.
