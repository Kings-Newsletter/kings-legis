# Fontes públicas para o King's Legis

Levantamento de 13/12/2026. Cada endereço foi chamado nesse dia: **ok** respondeu com dados,
**página** só tem site (sem API), **chave** pede cadastro gratuito, **instável** falhou ou limitou
as chamadas no teste (existe, mas precisa de cache e nova tentativa).

A coluna "No site" diz onde a fonte entraria. "Já usa" marca o que o código já consulta hoje.

## Congresso

| Fonte | O que traz | Acesso | No site |
|---|---|---|---|
| Câmara, API v2 (`dadosabertos.camara.leg.br/api/v2`) | Deputados, proposições, tramitação, votações, eventos, órgãos | ok, aberta | Já usa |
| Câmara, despesas da cota (`/deputados/{id}/despesas`) | Gastos da cota parlamentar por deputado, com fornecedor e nota | ok | Já usa (aba Gastos) |
| Câmara, frentes parlamentares (`/deputados/{id}/frentes` e `/arquivos/frentes/json/frentes.json`) | Frentes, quem assina e quem coordena | ok | Já usa: seção Frentes no perfil do deputado. O arquivo diário (2 MB) dá o coordenador de todas as frentes de uma vez |
| Câmara, discursos (`/deputados/{id}/discursos`) | Discursos em plenário, com resumo e texto | instável (504) | Perfil: o que disse |
| Câmara, arquivos em lote (`/arquivos/votacoes/csv/votacoes-{ano}.csv` e outros) | Votações e votos do ano inteiro num arquivo | ok | Não compensa hoje: o arquivo de votos tem 23 MB, é atualizado uma vez por dia e traz as mesmas votações da API. O ranking vem do ranking.org.br e não chama a API de votações. Serve para estudos de anos inteiros |
| Senado, API (`legis.senado.leg.br/dadosabertos`) | Senadores, matérias, votações, agenda do plenário, normas | ok | Já usa |
| Senado, página da matéria ("Entenda a proposta") | Explicação da proposta escrita pelo Senado | ok | Já usa |
| Senado, cota dos senadores (`adm.senado.gov.br/adm-dadosabertos/api/v1/senadores/despesas_ceaps/{ano}`) | Gastos da cota por senador | ok | Já usa (aba Gastos) |
| Senado, legislaturas e sessões (`/plenario/lista/legislaturas`) | Legislaturas e sessões | ok (XML) | Linha do tempo do mandato |
| Agência Câmara (RSS `camara.leg.br/noticias/rss/ultimas-noticias`) | Notícias oficiais da Câmara | ok | Contexto da proposição e da Pauta |
| Agência Senado (RSS `www12.senado.leg.br/noticias/feed/todasnoticias/RSS`) | Notícias oficiais do Senado | ok | Idem |
| e-Cidadania do Senado | Consulta pública: votos "sim" e "não" da população por matéria | página | Proposição: "o que o público votou" |
| Enquetes da Câmara | Enquete por proposição | página | Idem |
| Siga Brasil | Orçamento federal e emendas, consultado pelo Senado | página | Referência de checagem |

## Leis e diários oficiais

| Fonte | O que traz | Acesso | No site |
|---|---|---|---|
| LexML (`lexml.gov.br/busca/SRU`) | Busca unificada de leis, decretos e projetos de todas as esferas | instável: a busca pede verificação anti-robô para acesso automático | Já usa como link (`lexml.gov.br/urn/...`) em "Leis citadas na ementa" |
| Senado, legislação (`legis.senado.leg.br/dadosabertos/legislacao/lista`) | Ementa e nome popular de cada lei federal | ok (JSON) | Já usa: nome das leis citadas na proposição |
| Planalto, legislação (`planalto.gov.br/ccivil_03`) | Texto compilado das leis | página | Já usa como link |
| Diário Oficial da União (`in.gov.br`) | Atos publicados | página; o lote completo (INLABS) pede cadastro | Já usa como link |
| Querido Diário (`api.queridodiario.org.br`) | Diários oficiais de municípios, com busca no texto | ok | Municipais: o que a prefeitura publicou |

## Estados e municípios

| Fonte | O que traz | Acesso | No site |
|---|---|---|---|
| SAPL das assembleias e câmaras (`sapl.al.{uf}.leg.br`) | Parlamentares e matérias de quem usa o sistema do Interlegis | ok | Já usa em parte |
| Assembleia de Minas (`dadosabertos.almg.gov.br/ws`) | Deputados estaduais, proposições, votações | ok | Deputados estaduais de MG |
| Assembleia de São Paulo (`al.sp.gov.br/repositorioDados`) | Deputados e proposições em XML | instável (503) | Deputados estaduais de SP |
| Câmara Municipal de São Paulo (`splegisws.saopaulo.sp.leg.br`) | Vereadores e projetos | ok | Vereadores de SP |
| Siconfi, Tesouro (`apidatalake.tesouro.gov.br/ords/siconfi`) | Receitas, despesas e dívida de cada estado e município | ok | Página da cidade: quanto arrecada e gasta |

## Dinheiro público

| Fonte | O que traz | Acesso | No site |
|---|---|---|---|
| Portal da Transparência, API (`api.portaldatransparencia.gov.br`) | Emendas parlamentares, viagens, cartões, servidores, sanções (CEIS e CNEP) | chave | Já usa para emendas; sanções iriam no perfil |
| Transferegov, emendas Pix (`api.transferegov.gestao.gov.br/transferenciasespeciais`) | Emendas enviadas direto a estados e municípios, com plano de uso | ok | Já usa (perfil, seção Emendas Pix); falta a página da cidade: quem mandou |
| PNCP (`pncp.gov.br/api/consulta`) | Licitações e contratos de todas as esferas | ok | Página da cidade e emendas: em que o dinheiro virou |
| Compras.gov.br (`dadosabertos.compras.gov.br`) | Compras do governo federal | ok | Idem |
| CNPJ, Receita Federal (`arquivos.receitafederal.gov.br`) | Cadastro de todas as empresas, em lote | ok (arquivos grandes) | Quem são os doadores e fornecedores da cota |

## Eleições e partidos

| Fonte | O que traz | Acesso | No site |
|---|---|---|---|
| TSE, dados abertos (`dadosabertos.tse.jus.br`) | Candidatos, bens declarados, receitas e despesas de campanha, delegados partidários | ok | Já usa |
| TSE, DivulgaCandContas | Ficha do candidato e prestação de contas | ok | Já usa |
| TSE, resultados (`resultados.tse.jus.br`) | Votos por município e zona | ok | Mapa de votos do político |

## Governo e Justiça

| Fonte | O que traz | Acesso | No site |
|---|---|---|---|
| Siorg, estrutura do governo (`estruturaorganizacional.dados.gov.br`) | Ministérios, órgãos e quem chefia cada um | ok | Ministros: lista sempre atual |
| e-Agendas, CGU (`eagendas.cgu.gov.br`) | Agenda de ministros e altas autoridades | página | Ministros: com quem se reuniu |
| DataJud, CNJ (`api-publica.datajud.cnj.jus.br`) | Andamento de processos de todos os tribunais | chave pública, publicada na documentação | Perfil: processos em que o político é parte |
| STJ, dados abertos (`dadosabertos.web.stj.jus.br`) | Decisões e estatísticas do STJ | ok | Justiça |
| TCU, dados abertos (`dados-abertos.apps.tcu.gov.br`) | Acórdãos; lista de contas irregulares e inabilitados | instável (429) | Perfil: contas julgadas irregulares |
| STF | Portal e painéis de transparência | bloqueia acesso automático (403) | Só link |

## Contexto do país

| Fonte | O que traz | Acesso | No site |
|---|---|---|---|
| IBGE (`servicodados.ibge.gov.br`) | Localidades, malhas do mapa, indicadores por cidade | ok | Já usa |
| IBGE Sidra (`apisidra.ibge.gov.br`) | Tabelas do IBGE: população, renda, emprego | ok | "Para quem muda": quantas pessoas a proposta atinge |
| Banco Central, SGS (`api.bcb.gov.br/dados/serie`) | Inflação, Selic, câmbio, salário mínimo | ok | "O que muda no bolso" nas propostas de economia |
| Ipeadata (`ipeadata.gov.br/api/odata4`) | Séries sociais e econômicas | ok | Idem |
| Wikidata (`query.wikidata.org/sparql`) | Datas, cargos, fotos livres e redes de políticos | ok | Completar perfis sem dado oficial |

## Por onde começar

Os quatro itens da primeira lista já estão no site ou foram descartados (os arquivos de votações em lote).
Próximos candidatos: Querido Diário (menções a cada cidade nos diários municipais) e Siconfi (contas
das prefeituras que recebem emendas).

A cota parlamentar (Câmara e Senado), as emendas Pix (Transferegov) e os bens e contas de campanha
do TSE já aparecem no perfil. As leis citadas na ementa já aparecem na proposição, e as frentes no perfil do deputado.

Fontes de dados pessoais (CNPJ, processos, sanções) pedem cuidado: mostrar só o que a fonte oficial
publica, sempre com o link para ela.
