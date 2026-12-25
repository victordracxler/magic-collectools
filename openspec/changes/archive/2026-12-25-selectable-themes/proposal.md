# Proposal

## Why

O app ainda não oferece uma escolha de aparência que acompanhe a preferência de cada pessoa. As duas aparências vêm da `interface-foundation` e seguem o dispositivo. Esta change permite escolher uma delas ou “Seguir o tema do sistema”, sincroniza a escolha pela conta mesmo quando feita offline e mantém as páginas públicas no tema do dispositivo.

Origem: solicitação explícita do dono do produto nesta tarefa; o PDF não define temas. O comportamento offline relacionado está no cap. 11 do PDF (HU-PLA-03, RN-PLA-04, CA-PLA-01 e CA-PLA-02), cujo escopo somente de leitura recebe uma exceção restrita à preferência visual.

## What Changes

- [MVP] Oferecer como escolha as duas aparências da `interface-foundation`, “Obsidiana & champanhe” (escura) e “Galeria de colecionador” (clara), além da opção “Seguir o tema do sistema”.
- [MVP] Seguir o sistema até uma escolha explícita e persistir/sincronizar na conta qualquer uma das três opções, inclusive o retorno ao modo automático.
- [MVP] Permitir trocar a opção offline e sincronizá-la ao reconectar; conflitos entre dispositivos preservam a escolha explícita mais recente, não a que chegar por último.
- [MVP] Disponibilizar o seletor no menu da conta e na tela offline; páginas públicas seguem o tema do sistema.
- [MVP] Usar transição breve somente na troca de tema; não animar navegação coleção → detalhe → comparação nesta change.
- [MVP] Manter a edição da coleção indisponível offline; somente a preferência de tema é gravável sem conexão.

## Capabilities

### New Capabilities

- `themes`: seleção, aplicação global e persistência da preferência de tema, inclusive offline.

### Modified Capabilities

- `interface`: um tema fixo escolhido passa a vencer a preferência do dispositivo (REQ-IFC-05).
- `platform`: delimitar a exceção à leitura offline para permitir alterar e sincronizar somente a preferência de tema.

## Impact

- Depende da `interface-foundation`, concluída e arquivada, que entrega as cores, as texturas e o menu da conta; aqui elas não mudam, só passam a obedecer à escolha. Seleção disponível no menu da conta e na página offline.
- Preferência por conta no modelo de usuário e em uma rota autenticada de API; sincronização local da escolha pendente quando a conexão retornar.
- Novos textos em `src/messages/pt-BR.json` e cobertura unitária, de integração e E2E para preferência, temas e sincronização.
