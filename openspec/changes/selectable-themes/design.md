# Design

**Aprovação:** pendente do dono do produto
**Data do rascunho:** 22/12/2026

## Context

Ver `proposal.md` para a motivação e `specs/themes/spec.md` e `specs/platform/spec.md` para o contrato de comportamento.

Esta change parte da `interface-foundation`, que entrega as duas aparências como tokens de cor em `src/app/globals.css`, seguindo `prefers-color-scheme`, e o menu da conta. O modelo `User` não tem preferências visuais. `/offline` é uma página estática que lê uma cópia IndexedDB da coleção. O service worker não guarda respostas de API e a sincronização existente é somente de leitura.

## Goals / Non-Goals

**Goals:**

- Fazer as duas paletas e a opção de seguir o sistema funcionarem de modo consistente; páginas públicas sempre seguem o sistema.
- Persistir qualquer escolha da conta e permitir escolher enquanto offline sem habilitar edição da coleção.
- Resolver gravações concorrentes pela hora da escolha explícita, não pela ordem em que os dispositivos voltaram à rede.

**Non-Goals:**

- Criar outros temas, personalização de cores ou uma fila genérica de alterações offline.
- Alterar a coleção, sincronização de cartas, autenticação ou o modo offline somente de leitura além da exceção especificada.
- Animar a navegação entre coleção, detalhe e comparação.
- Definir ou alterar cores, texturas e componentes, que são da `interface-foundation`.

## Decisions

1. **Preferência como dado opcional da conta.** Recomenda-se acrescentar ao `User` uma preferência enumerada (`obsidianChampagne`, `collectorGallery` ou `system`) e a data/hora da escolha. `NULL` significa que nunca houve escolha; `system` é uma escolha explícita persistida para voltar ao modo automático. É mais simples e tipado que uma tabela genérica de configurações; não é necessário guardar preferências em Better Auth nem criar uma tabela por tema.

2. **API autenticada e restrita à sessão.** Recomenda-se `GET` e `PUT /api/conta/tema`, protegidos por `withUser()`. O identificador da conta vem da sessão, nunca do corpo enviado pelo navegador. A resposta inclui o tema canônico e a data/hora da escolha; uma gravação mais antiga não substitui uma mais recente.

3. **Fila local específica para a preferência.** Recomenda-se guardar em IndexedDB uma única escolha pendente por conta, com a opção (`obsidianChampagne`, `collectorGallery` ou `system`) e `selectedAt`; uma nova escolha local substitui a pendência anterior da mesma conta. A fila não participa do snapshot da coleção e só é enviada quando a sessão da mesma conta estiver válida. Ao sincronizar, o servidor aceita a escolha se `selectedAt` for posterior à preferência já salva; se for anterior, retorna a preferência mais recente e o dispositivo a aplica. Assim, uma alteração antiga que chega por último não vence.

4. **Ordenação entre dispositivos.** Foi escolhida pelo dono a regra “a escolha explícita mais recente vence”, inclusive quando a opção é “Seguir o tema do sistema”. A recomendação técnica é registrar `selectedAt` no instante local da escolha e comparar esse instante no servidor, em vez de usar a ordem de chegada. A alternativa mais simples — última gravação recebida vence — foi rejeitada porque uma fila antiga poderia desfazer uma escolha posterior já sincronizada. Empates podem ser resolvidos pela última gravação processada pelo servidor. A ordenação depende do relógio do dispositivo; um desvio significativo pode inverter a ordem real e deve ser tratado como risco, não como conflito de dados da coleção.

5. **Bootstrap e aplicação global.** Recomenda-se colocar `data-theme` no elemento raiz do documento: telas autenticadas usam a preferência da conta; sem escolha ou com `system`, CSS usa `prefers-color-scheme`. Páginas públicas sempre seguem o tema do dispositivo, mesmo quando há uma conta autenticada. A página offline reaplica a cópia local da preferência antes de exibir conteúdo e atualiza essa cópia imediatamente ao trocar. Em `globals.css`, `data-theme` seleciona o conjunto de tokens e vence `prefers-color-scheme`; os componentes não mudam, porque já usam os tokens. A cor da barra do navegador (`themeColor`) acompanha o tema efetivo. Os valores de interface continuam em `src/messages/pt-BR.json`.

6. **Ponto de seleção.** O dono definiu o seletor no menu da conta e também na tela `/offline`. Recomenda-se acrescentar a escolha ao menu da conta criado na `interface-foundation` (`src/components/account/account-menu.tsx`), que no celular fica em “Mais”; o seletor offline permanece disponível sem rede. Páginas públicas seguem o tema do sistema.

7. **Movimento.** A identidade visual é a da `interface-foundation` (REQ-IFC-05). A transição é breve e ocorre somente quando a pessoa troca a opção de tema. Não se anima coleção → detalhe → comparação nesta change. O controle tem nome acessível, funciona por teclado e indica a seleção sem depender só da cor. `prefers-reduced-motion` desativa a transição.

## Risks / Trade-offs

- [Risco] Relógios de dispositivos divergentes podem classificar incorretamente qual escolha foi feita por último → guardar `selectedAt` no momento da ação, testar sincronização fora de ordem e deixar explícito que a ordenação depende do relógio do dispositivo.
- [Risco] A fila local pode ser enviada durante uma sessão diferente → particionar a pendência por conta e sincronizar somente quando a sessão corresponder à conta da escolha.
- [Risco] Um flash do tema do sistema pode ocorrer antes de carregar a preferência em um dispositivo novo → renderizar a preferência da conta no servidor e manter uma cópia local para bootstrap offline; em páginas públicas, o sistema é sempre o comportamento esperado.
- [Trade-off] Uma fila por preferência substitui escolhas intermediárias da mesma conta; somente o estado final importa para uma configuração escalar.
- [Trade-off] Os valores escuros valem em dois casos, pela preferência do dispositivo e pela escolha da pessoa → declarar os dois juntos em `globals.css`, com o teste de contraste da `interface-foundation` cobrindo ambos.

## Migration Plan

1. Adicionar a preferência opcional e a data da escolha ao modelo `User`, com migration compatível: contas existentes iniciam sem escolha explícita e continuam seguindo o sistema.
2. Publicar API e interface que aceitam valor ausente e as três opções (`system`, `obsidianChampagne`, `collectorGallery`).
3. Reverter removendo a referência à preferência nas telas/API; preservar o valor no banco durante o rollback para evitar perda de configuração, e removê-lo somente em uma migration futura se necessário.

## Open Questions

Nenhuma decisão de comportamento foi deixada em aberto. Este design continua pendente de revisão e aprovação explícita do dono do produto; aprovar o desenho não implementa a change automaticamente.
