# Auditoria de responsividade — King's Legis

Revisão de layout feita em dezembro/2026 nas rotas principais do portal, com
medições reais no navegador (Chromium) em larguras de 320, 390, 641, 700, 760,
768, 1024, 1280, 1920 e 2560 px.

## Método

Cada rota foi carregada dentro de um iframe de largura fixa e medida por script:

- `document.documentElement.scrollWidth` comparado com `window.innerWidth`
  (estouro horizontal da página);
- largura/posição de `.container`, `.card`, textos e controles;
- alvos de toque (`a`, `button`) menores que 24 px e que 44 px;
- fontes abaixo de 12 px;
- contêineres com rolagem horizontal (`scrollWidth > clientWidth`);
- capturas de tela em 320 e 390 px.

Rotas auditadas: `/legis`, `/legis/proposicoes`, `/legis/proposicoes/[id]`,
`/legis/partidos`, `/legis/partidos/[sigla]`, `/legis/representantes`,
`/legis/ranking`, `/legis/ranking/[id]`, `/legis/agenda`,
`/legis/como-atualizamos`, `/legis/politico/[id]`.

## O que já estava bom

- Nenhuma rota apresenta estouro horizontal de página em 320/390/768/1024 —
  só a barra de rolagem vertical (-15 px).
- O layout mobile em si é sólido: barra inferior de ícones, cartões empilhados,
  chips que quebram linha e tipografia legível.
- Tabelas, arcos do hemiciclo e o diagrama "Quem decide" já têm rolagem
  horizontal interna em vez de estourar a página.

## Defeitos encontrados e correções aplicadas

Todas as correções estão num bloco comentado no fim de `app/globals.css`
("AUDITORIA DE RESPONSIVIDADE") para vencer, na cascata, as regras duplicadas
espalhadas pelo arquivo.

### 1. Texto largo demais em monitores grandes (crítico)

O override global `:root { --max-width: 100% }` + `.container { max-width: none }`
removeu o teto de leitura. Em 1920 px o texto de `/legis/proposicoes` chegava a
**1751 px** de largura; em 2560 px, a 2500+ px.

| | Antes | Depois |
|---|---|---|
| `.container` em 1920 | 1905 px | **1240 px, centralizado** |
| `.card`/`.lead` em 1920 | 1751 px | **1086 px** |
| `.container` em 2560 | 2545 px | **1240 px, centralizado** |
| `.container.home` em 1920 | 1905 px | **1360 px, centralizado** |

Correção: `.container`/`.container.pagina` com `max-width: min(100%, 1240px)` e
`.container.home` com `min(100%, 1360px)`, ambos com `margin-inline: auto`.

### 2. Seletor da agenda com opção órfã

Em `/legis/agenda`, o controle "Plenário | Comissões | Tudo" caía numa grade de
2 colunas e deixava **"Tudo" sozinho** numa segunda linha. Agora as três opções
ocupam três colunas iguais (88 px cada em 320 px de tela).

### 3. Filtro de cargos do diretório em faixa de 841 px

No diretório de pessoas da home, a lista de cargos era uma faixa horizontal de
**841 px** dentro de um cartão de **316 px**. No celular ela agora quebra linha:
mede 316 × 136 px, com botões de 40 px de altura.

### 4. Alvos de toque pequenos

Corrigidos para ≥44 px de altura no celular e em tablets (≤768 px):

| Elemento | Antes | Depois |
|---|---|---|
| Abas Câmara/Senado e Plenário/Comissões/Tudo | 30–38 px | 44 px |
| Link "Ver todas" (card-head) | 22 px | 44 px |
| Links de pergunta e de impacto da home | 23 px | 44 px |
| Botões de mês do calendário | 34 px | 44 × 44 px |
| Zoom do mapa, fechar pop-up | 34–38 px | 44 × 44 px |
| Chips do ranking | 30 px | 40 px |
| Botões "mais" do ranking | 28 px | 36 px |
| Letras do diretório | 30 px | 40 px |
| "?" de ajuda dos critérios | 15 × 15 px | 24 × 24 px |
| Links de redes sociais do perfil | 22 px | 44 px (≤768) |
| "Emenda por emenda" (summary) | 22 px | 44 px (≤768) |
| "Página oficial" no pop-up do político | 22 px | 44 px (≤768) |
| Nomes clicáveis do painel "Quem decide" | 23 px | 24 px |
| "Próximas" (paginação) e "Página oficial" (agenda) | 20–23 px | 44 px (≤768) |

O pop-up do político em 320 px mede 273 px de largura, sem rolagem horizontal
(`scrollWidth = clientWidth = 273`), com fechar e "Página oficial" em 44 px.

A regra dos 44 px valia só até 640 px; a varredura final encontrou "Ver todas"
com **22 px em 768 px**. O bloco passou a valer até 768 px e, nessa largura, não
sobrou nenhum alvo abaixo de 24 px.

Links inline no meio de frases (números de proposição, créditos do rodapé)
ficam como estão: são isentos do mínimo de alvo por serem texto corrido.

### 5. Rótulos de 11 px

Subiram para 12 px em todas as larguras: `.agenda-situacao`, `.agenda-hoje-selo`,
`.calendario-dias-semana span`, `.calendario-legenda`, `.seletor-rotulo`,
`.mapa-zoom-nivel`, `.rk-anel small`, `.rk-var > span[aria-hidden]`,
`.rk-criterio-valor small`, `.rk-criterio-ajuda`, `.rk-grupo-nome`,
`.rk-etiqueta span`, `.barra-mes-rotulo`, `dt` dos dados de ranking e
`.legis-aside-label`. A menor fonte visível em `/legis/proposicoes`,
`/legis/agenda`, `/legis/ranking`, `/legis/partidos`,
`/legis/representantes`, `/legis/como-atualizamos`,
`/legis/proposicoes/[id]`, `/legis/partidos/[sigla]`, `/legis/ranking/[id]` e
`/legis/politico/[id]` a 320/390/768/1280 passou a ser **12 px** — os últimos
casos de 11 px (legenda do calendário, "pontos" e grupos de nota, rótulos de mês
e o "?" dos critérios) apareceram na varredura final das páginas de detalhe.

### 6. Cabeçalho fixo em conflito com a barra inferior

A barra de navegação vira fixa no rodapé em ≤760 px, mas o `.site-header` só
deixava de ser sticky em ≤640 px, criando duas faixas fixas entre 641 e 760 px.
Agora o topo é `position: relative` em toda a faixa ≤760 px (verificado em
641/700/760; em 768 px o header segue sticky e a nav volta ao fluxo).

### 7. Cabeçalho do calendário estourando em 320 px

Com os botões de mês em 44 px, o título "Dezembro de 2026" (min-width 190 px)
não caberia em 320 px. O título agora é flexível (`min-width: 0`, 16 px) e o
conjunto quebra linha se preciso. Medido: 151–213 px de título, sem estouro.

### 8. Rolagem horizontal sem pista visual

`.rede-rolagem`, `.diretorio-grupo ul` e `.tabela-rolagem` ganharam barra fina
(`scrollbar-width: thin` + cor), `overscroll-behavior-x: contain` e anel de foco.
O diagrama "Quem decide" e as 12 tabelas com rolagem agora são focáveis por
teclado (`tabIndex=0`, `role=region`, `aria-label`) e podem ser percorridas com
as setas.

### 9. Desempenho do diretório da home

O diretório chegava a renderizar 1.965 cartões. Os itens fora da tela recebem
`content-visibility: auto` + `contain-intrinsic-size`, evitando pintura
desnecessária. O corte por letra do item 12 reduziu a montagem inicial para 362
cartões; a busca e os filtros continuam mostrando todos os resultados.

### 10. Lista de representantes: 49 mil px de cartões centrados

`.representantes-lista` usava `minmax(150px, 1fr)`. Num cartão de 301 px de
largura útil, duas colunas de 150 px + 8 px de vão não cabiam (308 px), então
tudo caía numa **única coluna** de cartões centrados de 204 px. A lista de 240
pessoas media **49.343 px** e a página inteira, **57.587 px**.

Abaixo de 640 px a lista vira linha compacta: foto de 44 px à esquerda e
nome/cargo/partido à direita.

| | Antes | Depois |
|---|---|---|
| Altura da lista (120 pessoas) | 49.343 px (240) | **~10.900 px** |
| Altura da página a 390 px | 57.587 px | **18.280 px** |
| Altura de cada item | 204 px | **91 px** |

Além do layout, o primeiro bloco caiu de 240 para 120 cartões e o "Mostrar
mais" passou a somar 240 por clique (a página a 1280 px ficou em 7.917 px).
A regra vale para todas as listas `.representantes-lista` (representantes,
partidos e ministros): verificado também com a lista de 114 pessoas de um
partido, que fica com itens de 63 px e foto de 44 px.

### 11. Cartão do mapa "sangrando" para fora da tela

O full-bleed do mapa usava `width: 100vw`, que inclui a barra de rolagem. Num
desktop estreito o cartão começava em **x = −7 px** e perdia ~8 px de cada lado
(o `overflow-x: clip` escondia o corte). Agora ele cresce exatamente a folga
lateral do contêiner:

| Largura | Antes | Depois |
|---|---|---|
| 390 | x = −7, w = 390 (cortado) | **x = 0, w = 375** |
| 320 | x = −7, w = 320 (cortado) | **x = 0, w = 305** |

### 12. Diretório da home: quase 2 mil cartões montados de uma vez

O diretório "Todo mundo eleito para o Brasil" montava os **1.965 cartões** de
todas as letras no primeiro carregamento — mesmo com `content-visibility`, o DOM
e o custo de hidratação continuavam altos no celular. Agora cada letra começa
com **16 cartões** e um botão `+N · Ver as N pessoas de X` logo **abaixo da
fileira** (não no fim da rolagem horizontal, onde ficaria escondido). Busca e
filtros de cargo/partido continuam mostrando **todos** os resultados, sem corte.

| | Antes | Depois |
|---|---|---|
| Cartões no DOM ao abrir a home | 1.965 | **362** |
| Botões "ver todas" | 0 | **22** (um por letra com mais de 16) |
| Cartões ao expandir a letra A | — | **520** (362 + 158) |
| Busca por "silva" | 19 | **19** (sem limite) |
| Estouro horizontal em 320/390/768/1280/1920 | 0 | **0** (−15 px da barra) |

O botão tem 44 px de altura (65 px quando o texto quebra em 320) e ocupa toda a
coluna no celular. Verificado o clique em 320 e 390: a letra A passa de 16 para
174 pessoas e o botão daquela letra desaparece.

### 13. Cartões de partido cortados em 320 px

A grade de `/legis/partidos` exigia colunas de **280 px**
(`minmax(280px, 1fr)`). Dentro do cartão de 239 px úteis em 320 px de tela, os
cartões mediam 280 px, vazavam **41 px** e eram cortados pelo `overflow-x: clip`
da página — o texto e a barra de votos sumiam na borda. No celular a lista agora
é uma coluna de 239 px, sem corte. Em 320 px o "nº 55" também espremia a sigla e
quebrava "PSD" em duas linhas; o número (que continua na página do partido) fica
oculto só abaixo de 380 px.

| | Antes | Depois |
|---|---|---|
| Largura do cartão em 320 | 280 px (cortado em 305) | **239 px** |
| Borda direita do cartão | 313 px | **272 px** |
| Rolagem horizontal da página | 0 (conteúdo cortado) | **0 (nada cortado)** |

### 14. Painel do seletor de partido cortado em 320 px

O painel do seletor de partido abria com `min(320px, 90vw)` = **288 px** a partir
de x = 37, terminando em **325 px**: 5 px fora da tela e cortados. Abaixo de
380 px o painel agora mede `calc(100vw − 48px)` (272 px em 320), terminando em
309 px. O mesmo vale para o seletor de estado do mapa.

### 15. Ranking: nome esmagado a 17 px e página de 20 mil px (crítico)

Em 320 px, a linha do parlamentar era um flex que quebrava (`flex-wrap: wrap`).
Ao quebrar, o bloco de identificação ficava com **17 px de largura** — o nome
caía uma letra por linha e cada item virava **716 px de altura**. Com 24 itens,
`/legis/ranking` media **19.948 px** de altura. No celular a linha agora é uma
grade de duas faixas: posição e nota em cima, foto e identificação embaixo. O
`padding-right: 64px` herdado de um botão de critérios que não existe mais na
lista também foi reduzido para 16 px.

| Medida (320 px) | Antes | Depois |
|---|---|---|
| Altura da página | 19.948 px | **6.497 px** |
| Altura de cada item | 716 px | **180 px** |
| Largura do nome | 17 px | **137 px** |
| Estouro horizontal | 0 | **0** |

### 16. Alvos de toque restantes entre 24 e 42 px

A varredura de 320/390 px ainda achou alvos abaixo de 44 px: abas do segmentado
(36 px), chips de filtro (38 px), botões de cargo e letras do diretório (40 px),
campo de data (42 px) e o resumo "N itens na pauta" (24 px). Todos sobem para
44 px até 768 px; o `<summary>` cresce por `padding-block` para não perder o
marcador nativo. Links inline (números de proposição, "Como atualizamos") e o
skip-link continuam isentos, como já documentado no item 4.

## Medições depois das correções

| Largura | `overflowX` | Menor fonte | Controles < 44 px |
|---|---|---|---|
| 320 | 0 (−15 da barra) | 12 px | só links inline |
| 390 | 0 (−15 da barra) | 12 px | só links inline |
| 768 | 0 (−15 da barra) | 12 px | só links inline |
| 1280 | 0 (−15 da barra) | 12 px | só links inline |
| 1920 | 0 (−15 da barra) | 12 px | só links inline |
| 2560 | 0 (−15 da barra) | 12 px | só links inline |

Varredura final em `/legis/proposicoes`, `/legis/representantes`,
`/legis/agenda`, `/legis/ranking`, `/legis/partidos`,
`/legis/como-atualizamos`, `/legis/proposicoes/camara-2664568`,
`/legis/partidos/pl`, `/legis/ranking/adriana-miguel-ventura` e
`/legis/politico/camara-204379` em 320/390/768/1280: estouro sempre 0
(−15 px) e menor fonte sempre 12 px. Na home, o diretório foi medido com 362
cartões em 320/390/768/1280/1920 e o contêiner segue centrado (1240 px em 1920).

## Capturas

- `docs/auditoria-responsividade/agenda-390.png` — abas em três colunas e
  calendário ajustado.
- `docs/auditoria-responsividade/agenda-320.png` — mesma tela no mínimo de 320 px.
- `docs/auditoria-responsividade/home-diretorio-390.png` — filtros de cargo em
  duas linhas, letras e cartões do diretório.
- `docs/auditoria-responsividade/home-diretorio-ver-mais-390.png` — letra A com
  16 cartões e o botão "+158 Ver as 174 pessoas de A" abaixo da fileira.
- `docs/auditoria-responsividade/partidos-320.png` — cartões de partido em uma
  coluna de 239 px, sem corte e sem quebrar a sigla.
- `docs/auditoria-responsividade/representantes-390.png` — lista de pessoas em
  linha compacta (foto à esquerda, texto à direita).
- `docs/auditoria-responsividade/ranking-320.png` — item do ranking em 320 px:
  posição e nota na primeira faixa, foto e identificação na segunda.

## Arquivos alterados

- `app/globals.css` — bloco "AUDITORIA DE RESPONSIVIDADE" no fim do arquivo.
- `components/quem-decide/teia.tsx` — região focável e rótulo acessível no
  contêiner com rolagem do diagrama.
- `components/home/diretorio-politicos.tsx` — 16 cartões por letra, botão
  "Ver as N pessoas de X" abaixo da fileira e reset ao filtrar.
- `components/representantes/diretorio.tsx` — primeiro bloco de 120 pessoas e
  "Mostrar mais" de 240 em 240.
- `public/scripts/site.js` — mesmo limite no fallback sem React.
- `AUDITORIA-RESPONSIVIDADE.md` e `docs/auditoria-responsividade/*.png` — este
  relatório e as capturas.

## Recomendações que ficaram de fora

1. **Links inline**: se quiser alvos de 44 px também no texto corrido, é preciso
   espaçamento vertical explícito entre linhas (impacto visual maior).
2. **Ranking**: a página já pagina de 24 em 24; o problema era o layout da linha
   em 320 px, corrigido no item 15. Se quiser páginas mais curtas, dá para
   aumentar a densidade reduzindo a altura do item, mas a navegação por posição
   já funciona como está.
3. **Rótulos do mapa**: os nomes dos estados são `<text>` de SVG; a fonte
   calculada é ~11 px, mas o mapa escala 1,1× e o texto renderiza com ~16 px de
   altura. Se o mapa for ampliado, vale revisar caso a caso.
