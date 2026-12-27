# Change: scan-continuous

## Why

Cadastrar cartas uma a uma por formulário torna inviável manter 642 cartas e inviabiliza
compras em loja/evento. O scan contínuo — mostrar cartas à câmera, sem botão, com feedback
imediato — é o requisito mais importante do produto e o critério de aceite do MVP.

## What Changes

Tudo é [MVP].

- Sessão de scan contínuo no app instalado (PWA): mostrar a carta → identificação automática
  → feedback sonoro e visual → carta adicionada → aguardar a carta seguinte.
- Scan sempre de uma carta por vez. Várias cartas na mesma foto estão fora do escopo.
- Destino (só coleção, ou coleção + deck) e atributos padrão do lote antes ou durante a sessão.
- Correção da impressão (edição/foil) na hora; correção manual explícita para foil e dupla face.
- Desfazer o último lote por completo.
- Foto da câmera processada só em memória e descartada; imagem exibida é sempre a oficial.
- Alocação pelo scan segue as regras dos decks (aviso, sem bloqueio).
- Leitura do nome e do rodapé no próprio celular; só o texto vai ao servidor, que acha a carta e a edição.
- Edição incerta entra como a mais provável, marcada "Conferir edição"; idioma lido da carta e, na dúvida, inglês.
- Carta inclinada, mais perto ou mais longe que a moldura também é lida: o app acha os quatro cantos e corrige a perspectiva.
- Falha de leitura ou de internet não conta de novo a carta que continua na moldura.
- O reconhecimento pela arte é provado fora do app, só se a leitura com os cantos não bastar.

## Impact

- **Specs afetadas:** `scan` (REQ-SCA-01, 03, 05, 07, 08 e 10, e os novos 11 e 12). REQ-SCA-02, 04, 06 e 09 também são
  entregues, sem mudar de texto. As specs de coleção e decks não mudam: o scan usa as regras que já existem.
- **Dados e dependências:** duas tabelas novas, o pacote `onnxruntime-web` e 6,2 MB de modelos de leitura no repositório. Quem abre o scan
  baixa cerca de 10 MB, uma vez.
- **Fora desta change:** detectar foil pela câmera, ler cartas em japonês, coreano, russo ou chinês e escanear sem internet. Também pôr no app
  o reconhecimento pela arte, que terá change própria se a prova der certo, e gerar um APK (`android-apk`).
- **Origem:** PDF cap. 7 e Apêndice A · HU-SCA-01..04 · RN-SCA-01..10 · CA-SCA-01..03 · decisões do dono do projeto em 26 e 27/12/2026.
- **Critério de aceite do MVP:** scan contínuo funcionando no app instalado, testado com
  cartas reais, antes de o MVP ser considerado pronto.
