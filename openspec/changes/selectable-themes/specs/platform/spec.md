# Spec Delta

## MODIFIED Requirements

### Requirement: Offline no MVP é somente leitura [MVP]

O sistema SHALL permitir, no MVP, offline somente leitura: visualizar a coleção,
ver as imagens das cartas e buscar na coleção, com as informações das cartas. A única
alteração permitida offline é escolher a preferência de tema conforme REQ-THE-03: ela
se aplica imediatamente neste dispositivo e fica pendente para sincronização. WHEN o
aparelho está offline no MVP, THEN os botões de edição da coleção estão indisponíveis ou
claramente sinalizados como "requer conexão", sem perda de dados ao tentar usá-los.
Gerenciar (criar, editar, alocar, escanear para a coleção) offline fica para o app final
(REQ-PLA-06).

- **ID:** REQ-PLA-04
- **Rastreabilidade:** HU-PLA-03 · RN-PLA-04 · CA-PLA-01 · CA-PLA-02 · decisão do dono do produto em 22/12/2026

#### Scenario: Coleção offline em modo avião

- **Dado** o aparelho em modo avião, com o app instalado
- **Quando** o usuário abre o app
- **Então** vê a coleção sincronizada, abre o detalhe de uma carta com sua imagem e a encontra pela busca na coleção

#### Scenario: Edição offline indisponível no MVP

- **Dado** o aparelho offline no MVP
- **Quando** o usuário tenta editar a coleção
- **Então** a edição está indisponível ou sinalizada como "requer conexão", sem perda de dados

#### Scenario: Alterar somente a preferência de tema offline

- **Dado** o usuário na página offline, sem conexão
- **Quando** escolhe um tema
- **Então** a escolha se aplica imediatamente e fica pendente para sincronização, sem alterar a coleção
