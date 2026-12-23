# Tasks: scan-continuous

## 1. Fundação do scan

- [ ] 1.1 Acesso à câmera no PWA instalado + permissão (explicar motivo e oferecer adição manual se negada, REQ-PLA-08), em uma única camada de abstração para câmera e scan (REQ-PLA-10).
- [ ] 1.2 Pipeline contínuo de identificação (OCR do nome + match no Scryfall, a validar).

## 2. Fluxo

- [ ] 2.1 Loop com feedback sonoro e visual a cada identificação; atributos do lote e destino (coleção ou coleção + deck).
- [ ] 2.2 Correção de impressão (edição/foil); caminho explícito para foil e dupla face.
- [ ] 2.3 Desfazer o último lote por completo.
- [ ] 2.4 Alocação pelo scan com aviso, sem bloqueio (REQ-DEC-03/04).
- [ ] 2.5 Ligar o botão central da navegação móvel à tela de scan, no lugar do aviso de indisponível criado na `interface-foundation` (REQ-PLA-13). Verificar: no celular, tocar no botão abre o scan.

## 3. Validação

- [ ] 3.1 Teste com cartas reais no app instalado: 10 cartas em sequência sem tocar na tela (CA-SCA-01).
- [ ] 3.2 Confirmar que nenhuma foto de câmera existe no armazenamento após a sessão (CA-SCA-02).
- [ ] 3.3 Testar correção de identificação errada (CA-SCA-03).
- [ ] 3.4 Rodar `openspec validate`.
