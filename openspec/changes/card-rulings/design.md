# Design: card-rulings

> **Status: aprovado pelo dono do projeto em 25/12/2026,** com a opção A em P1 a P6
> (ver [Decisões do dono do projeto](#decisões-do-dono-do-projeto)). Pela P6, a implementação só começa depois das
> changes do MVP.

## Context

O motivo e o escopo estão em `proposal.md`; os requisitos, no delta desta change. O que condiciona a solução:

- **O detalhe só existe para cartas da coleção.** `ItemDetail` serve ao painel, à tela cheia e à consulta sem internet, e
  recebe tudo pronto de `listItems()`, que também gera a cópia offline.
- **A carga da base de cartas leva 219 MB** e só se repete a cada 7 dias ou quando `CARD_FIELDS_VERSION` aumenta.

Medições de 25/12/2026, com o arquivo `rulings` do Scryfall:

| O quê | Valor |
|---|---|
| Download compactado | 5,5 MB |
| Arquivo aberto | 26,8 MB |
| Rulings | 80.941, de 20.387 cartas; 80.872 da Wizards e 69 do Scryfall |
| Rulings por carta que tem algum | Mediana de 3; máximo de 32 |
| Repetidos por inteiro | 43 |
| Peso nas 642 cartas mais populares do Commander | 341 KB; 70 KB compactados |

Os rulings são ligados às cartas pelo `oracleId`, comum a todas as edições e idiomas.

Regras de uso, lidas em 25/12/2026:

- **O Scryfall libera os dados para apps de Magic,** com as condições de https://scryfall.com/docs/api.
- **Os termos da Wizards proíbem coletar dados dos sites dela com robôs ou scripts sem autorização** (seção 2.2 de
  https://company.wizards.com/en/legal/terms). Por isso, o Gatherer não serve como fonte de dados: o app só oferece o link, e
  quem abre a página é a pessoa.

## Goals / Non-Goals

**Goals:**

- Ler os rulings no detalhe, com e sem internet, sem atrasar a abertura da coleção.
- Isolar a carga: uma falha nos rulings não afeta a base de cartas, e vice-versa.

**Non-Goals:**

- Consultar o Scryfall ou o Gatherer carta a carta.
- Garantir que o Gatherer tenha todas as cartas.

## Decisions

### 1. Uma tabela própria, com uma linha por carta

`CardRulings` guarda `oracleId` (chave) e `rulings`, um JSON com `{ date, text }[]`, já filtrado, sem repetidos e na ordem
da tela. O app sempre lê todos os rulings de uma carta juntos.

**Alternativas:**
- *Uma linha por ruling:* permitiria buscar por texto, que ninguém pediu.
- *Uma coluna em `Card`:* repetiria os textos em cada edição e idioma.

### 2. Carga separada, com a mesma trava

`syncRulings()` baixa o arquivo `rulings` da mesma lista em lote e segue a regra da base: confere por dia e atualiza a cada
7 dias, se o arquivo mudou. As datas ficam em duas colunas novas de `CardSync`, `rulingsUpdatedAt` e `rulingsLoadedAt`.
Assim, a atualização do app carrega os rulings sem baixar os 219 MB de novo.

- `startCardSync()` roda a base e depois os rulings. Cada passo trata o próprio erro, e um não impede o outro.
- A trava é a mesma de `syncCards()`: só uma carga por vez.
- A tabela é trocada inteira em uma transação, para um ruling retirado pela Wizards sair também do app. Quem perdeu a
  trava não grava.
- Um arquivo vazio, sem nenhum ruling da Wizards ou com mais de 100 registros com defeito é recusado, e os rulings
  anteriores ficam.

O que as duas cargas têm em comum (achar o arquivo, ler as linhas e travar) sai de `sync.ts` para `bulk.ts`.

### 3. Os rulings vão junto com a coleção

`OfflineCard` ganha `rulings: { gathererUrl, items } | null`, e `SNAPSHOT_VERSION` aumenta. A mesma informação serve à tela
com internet e à cópia do aparelho, como já é com `englishText`.

**Alternativa:** *buscar ao abrir a carta.* A página ficaria mais leve, mas o offline exigiria outro caminho. Com 70 KB
compactados, não compensa.

### 4. A seção no detalhe

- Fica depois do texto da carta e antes das ações, em um `<details>` fechado: "Rulings oficiais (3)". O navegador já
  cuida do teclado e do leitor de tela.
- Aberta, mostra a lista, a frase "Em inglês. Fonte: Wizards of the Coast, via Scryfall" e o link "Ver no Gatherer".
- Os textos levam `lang="en"`. Símbolos aparecem como no texto da carta, por exemplo `{T}`. Endereços dentro de um ruling
  continuam como texto.
- A seção volta fechada ao trocar de carta.

### 5. Link para a busca do Gatherer

O endereço é `https://gatherer.wizards.com/search?cardName=<nome>`, montado no servidor com o nome em inglês e sem mexer nas
aspas do nome. Quando o nome tem mais de uma parte:

- **Carta em que todas as partes são instantâneas ou feitiços:** nome completo. "Fire // Ice" traz 2 resultados; só "Fire",
  331.
- **As demais:** só a primeira parte. Com o nome completo, "Altar of Bhaal // Bone Offering" e as cartas de virar não
  aparecem.

O tipo já está em `Card.typeLine`, então nenhum campo novo é necessário.

**Alternativas, testadas em 25/12/2026:**
- *Página exata da carta:* abre direto nos rulings, mas o endereço é deduzido e deu "página não encontrada" em uma
  promocional.
- *Endereço antigo, por nome:* leva à página inicial em cartas novas.

O link abre em outra aba, com `rel="noopener noreferrer"`. Sem conexão, vira texto com o aviso de que requer conexão;
`RequiresConnection` não basta, porque só desabilita campos e botões.

### 6. Testes

Integração cobre a carga e os dados do detalhe; unidade, o endereço do Gatherer; ponta a ponta, a seção no PC, no celular e
sem internet. Nenhum teste automático acessa o Scryfall ou o Gatherer. O link real é conferido por
uma pessoa, no navegador (tarefa 4.1), e o app nunca verifica sozinho se ele funciona.

## Risks / Trade-offs

- **[A busca do Gatherer não aceita nome exato]** → Nomes curtos trazem outras cartas: "Shock" traz 17, e a certa é a 5ª.
  Aceito na decisão P1.
- **[Cartas que o Gatherer ainda não tem]** → A busca abre vazia. Aconteceu no teste com cartas recentes ou não lançadas.
  Os rulings continuam no app.
- **[Os termos da Wizards citam links em um trecho ambíguo, sobre obras derivadas]** → O nosso é um link comum para a busca
  pública, sem copiar nem embutir a página, e o Scryfall também fornece links para o Gatherer. Se houver objeção, sai só o
  link: os rulings não dependem dele.
- **[A Wizards pode mudar o endereço da busca]** → Ele é montado em um só lugar.
- **[A coleção fica mais pesada para abrir]** → A tarefa 2.2 mede o peso antes e depois.
- **[Outras changes mexem nos mesmos arquivos]** → `global-search` e `home-page` alteram a carga; `global-search` e
  `pricing-ligamagic` podem mudar a cópia offline. Quem vier depois se ajusta ao que já estiver em `main`.

## Migration Plan

1. A migration cria a tabela vazia e as duas colunas. Nada existente muda.
2. Ao subir, o app carrega os rulings. Até terminar, a seção não aparece.
3. Os aparelhos ignoram a cópia antiga até sincronizar de novo, como em toda mudança de versão.

Para reverter, volta-se o código; a tabela e as colunas podem ficar sem uso.

## Decisões do dono do projeto

### Já decidido

Em 25/12/2026: mostrar os rulings oficiais no detalhe da carta, com link oficial; a entrega é [Pós-MVP].

### P1. Destino do link oficial

**Decisão em 25/12/2026: A.**

- **A. Busca no Gatherer pelo nome (escolhida).** Não depende da edição, mas custa um toque a mais.
- B. Página exata da carta. Abre direto, com risco de link quebrado.

### P2. Quais rulings mostrar

**Decisão em 25/12/2026: A.**

- **A. Só os da Wizards (escolhida).** É o que "oficiais" quer dizer.
- B. Também as 69 notas do Scryfall, identificadas como não oficiais.

### P3. Rulings sem internet

**Decisão em 25/12/2026: A.**

- **A. Sim (escolhida).** O REQ-COL-12 pede no offline os mesmos dados do detalhe, e o peso é pequeno.
- B. Só com internet. A cópia do aparelho não cresce, mas os rulings faltam em lojas e eventos sem sinal.

### P4. Seção recolhida

**Decisão em 25/12/2026: A.**

- **A. Sempre recolhida, com o total no título (escolhida).** Uma carta com 32 rulings não afasta as ações.
- B. Sempre aberta. Um toque a menos, com o detalhe bem mais longo em algumas cartas.

### P5. Comparação de cartas

**Decisão em 25/12/2026: A.**

- **A. Fica de fora (escolhida).** A comparação já tem textos longos em colunas estreitas.
- B. Mais uma linha na comparação, o que muda também a spec `card-comparison`.

### P6. Quando implementar

**Decisão em 25/12/2026: A.**

- **A. Depois das changes do MVP (escolhida).** O teste do MVP não depende dos rulings.
- B. Antes, assim que o design for aprovado. Tecnicamente é possível: nenhuma change em andamento é pré-requisito.
