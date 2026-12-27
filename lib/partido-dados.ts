import "server-only";

import { unstable_cache } from "@/src/compat/cache";

import type { LinhaMunicipal } from "./municipais";
import { CARGOS_MUNICIPAIS } from "./municipais";
import { buscarParlamentares, type Parlamentar } from "./parlamentares";
import { chaveSigla, slugPartido } from "./partido-slug";
import { PARTIDOS } from "./partidos";
import { corrigirTextoRanking, VALIDADE_RANKING } from "./ranking";
import type { ComposicaoAno } from "./ranking-perfil";
import { buscarMunicipais } from "./tse-municipal";
import { blocoTemplate, limparWiki, separarCampos, wikipedia } from "./wikipedia";
import { buscarEleitos2022, buscarEleitos2026 } from "./tse-snapshot";

// ------------------------------------------------------------------ catálogo

export interface PartidoPagina {
  sigla: string;
  nome: string;
  numero?: number;
  /** Título do artigo na Wikipédia em português. */
  wikipedia: string;
}

const WIKIPEDIA: Record<string, string> = {
  AVANTE: "Avante (partido político)",
  CIDADANIA: "Cidadania (partido político)",
  MDB: "Movimento Democrático Brasileiro (1980)",
  MISSÃO: "Partido Missão",
  NOVO: "Partido Novo",
  PCdoB: "Partido Comunista do Brasil",
  PDT: "Partido Democrático Trabalhista",
  PL: "Partido Liberal (2006)",
  PODE: "Podemos (Brasil)",
  PP: "Progressistas",
  PRD: "Partido Renovação Democrática",
  PSB: "Partido Socialista Brasileiro (1985)",
  PSD: "Partido Social Democrático (2011)",
  PSDB: "Partido da Social Democracia Brasileira",
  PSOL: "Partido Socialismo e Liberdade",
  PT: "Partido dos Trabalhadores",
  PV: "Partido Verde (Brasil)",
  REDE: "Rede Sustentabilidade",
  REPUBLICANOS: "Republicanos (partido político)",
  SOLIDARIEDADE: "Solidariedade (partido político)",
  UNIÃO: "União Brasil",
  AGIR: "Agir (partido político)",
  DC: "Democracia Cristã (Brasil)",
  MOBILIZA: "Mobilização Nacional",
  PMB: "Partido da Mulher Brasileira",
  PRTB: "Partido Renovador Trabalhista Brasileiro",
};

/** Partidos sem cadeira no Congresso, mas com prefeitos e vereadores eleitos em 2024. */
const EXTRAS: Record<string, { nome: string; numero: number }> = {
  AGIR: { nome: "Agir", numero: 36 },
  DC: { nome: "Democracia Cristã", numero: 27 },
  MOBILIZA: { nome: "Mobiliza", numero: 33 },
  PMB: { nome: "Partido da Mulher Brasileira", numero: 35 },
  PRTB: { nome: "Partido Renovador Trabalhista Brasileiro", numero: 28 },
};

export const PARTIDOS_PAGINA: PartidoPagina[] = Object.entries({ ...PARTIDOS, ...EXTRAS })
  .filter(([sigla]) => WIKIPEDIA[sigla])
  .map(([sigla, info]) => ({ sigla, nome: info.nome, numero: info.numero, wikipedia: WIKIPEDIA[sigla]! }));

const semAcento = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "");

export { chaveSigla, slugPartido };

export function partidoDoSlug(slug: string): PartidoPagina | null {
  const chave = chaveSigla(decodeURIComponent(slug));
  return PARTIDOS_PAGINA.find((p) => chaveSigla(p.sigla) === chave) ?? null;
}

// ------------------------------------------------------------------ nota (Ranking dos Políticos)

export interface NotaPartido {
  nota: number | null;
  posicao: number;
  total: number;
  deputados: number;
  senadores: number;
  anos: ComposicaoAno[];
  fonte: string;
}

function numero(v: unknown) {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

function registro(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null;
}

const listaPartidosRanking = unstable_cache(
  async () => {
    const url =
      "https://ranking.org.br/api/filter-items-ranking?page=1&per_page=100&current_tab=1&ordem=desc&ordenar_por=pontuacao";
    const resposta = await fetch(url, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(20000) });
    if (!resposta.ok) throw new Error(`Ranking (partidos) respondeu ${resposta.status}.`);
    const json: unknown = await resposta.json();
    if (!registro(json) || !Array.isArray(json.items)) throw new Error("Resposta inesperada do ranking de partidos.");
    return json.items.filter(registro).map((item, i) => {
      const comp = registro(item.composicao_pontuacao) ? item.composicao_pontuacao : {};
      const anos = (Array.isArray(comp.anos) ? comp.anos : []).filter(registro).map((a): ComposicaoAno => {
        const base = registro(a.nota_base) ? a.nota_base : {};
        const bonus = registro(a.bonus_penalidades) ? a.bonus_penalidades : {};
        return {
          ano: numero(a.ano) ?? 0,
          pontuacao: numero(a.pontuacao),
          votacoes: numero(base.votacoes),
          gastos: numero(base.gastos),
          presenca: numero(base.presenca),
          privilegios: numero(base.privilegios),
          processos: numero(bonus.processos),
          producaoLegislativa: numero(bonus.producao_legislativa),
          articulacaoLegislativa: numero(bonus.articulacao_legislativa),
        };
      });
      return {
        sigla: corrigirTextoRanking(String(item.sigla ?? "")),
        nome: corrigirTextoRanking(String(item.nome ?? "")),
        nota: numero(comp.pontuacao),
        posicao: i + 1,
        deputados: numero(item.deputados_federais) ?? 0,
        senadores: numero(item.senadores) ?? 0,
        anos: anos.filter((a) => a.ano > 0),
      };
    });
  },
  ["ranking-partidos-v1"],
  { revalidate: VALIDADE_RANKING },
);

export async function buscarNotaPartido(partido: PartidoPagina): Promise<NotaPartido | null> {
  const lista = await listaPartidosRanking();
  const chave = chaveSigla(partido.sigla);
  const item = lista.find((p) => chaveSigla(p.sigla) === chave || chaveSigla(p.nome) === chaveSigla(partido.nome));
  if (!item) return null;
  return {
    nota: item.nota,
    posicao: item.posicao,
    total: lista.length,
    deputados: item.deputados,
    senadores: item.senadores,
    anos: item.anos,
    fonte: "https://ranking.org.br/ranking/partidos/todos/acumulado/1",
  };
}

// ------------------------------------------------------------------ Wikipédia

export interface FichaWikipedia {
  titulo: string;
  url: string;
  resumo: string[];
  historia: { tipo: "p" | "h"; texto: string }[];
  campos: { rotulo: string; valor: string }[];
  presidente: string | null;
  presidentes: string[];
  /** Se a seção "Presidentes" do artigo lista dirigentes do partido ou presidentes da República eleitos por ele. */
  tipoPresidentes: "partido" | "republica";
  atualizadoEm: string;
}

function lerInfobox(wikitexto: string) {
  const inicio = wikitexto.search(/\{\{\s*Info\s*\/\s*Partido/i);
  if (inicio < 0) return new Map<string, string>();
  const bloco = blocoTemplate(wikitexto, inicio);
  const campos = new Map<string, string>();
  for (const parte of separarCampos(bloco.slice(2, -2)).slice(1)) {
    const igual = parte.indexOf("=");
    if (igual < 0) continue;
    const chave = semAcento(parte.slice(0, igual).trim().toLowerCase());
    const valor = limparWiki(parte.slice(igual + 1));
    if (valor) campos.set(chave, valor);
  }
  return campos;
}

/** Nomes listados numa seção de presidentes (tabela ou lista), na ordem do artigo. */
/** Nomes de todos os municípios (IBGE), para descartar cidades em colunas de tabelas. */
let municipiosEmMemoria: Promise<Set<string>> | null = null;

function nomesDeMunicipios(): Promise<Set<string>> {
  // A lista passa de 2 MB (limite do cache de fetch do Next): fica na memória do processo.
  municipiosEmMemoria ??= fetch("https://servicodados.ibge.gov.br/api/v1/localidades/municipios?view=nivelado", {
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  })
    .then(async (resposta) => {
      if (!resposta.ok) throw new Error(`IBGE respondeu ${resposta.status}.`);
      const lista = (await resposta.json()) as { "municipio-nome"?: string }[];
      return new Set(lista.map((m) => semAcento(m["municipio-nome"] ?? "").toLowerCase()).filter(Boolean));
    })
    .catch(() => {
      municipiosEmMemoria = null;
      return new Set<string>();
    });
  return municipiosEmMemoria;
}

function lerPresidentes(wikitexto: string, municipios: Set<string>) {
  // Só uma seção de primeiro nível dedicada à direção nacional ("== Presidentes ==",
  // "== Presidentes nacionais =="). Subseções com o mesmo nome costumam listar presidentes
  // de assembleias ou de diretórios estaduais, que não são dirigentes do partido.
  // "Presidentes nacionais" é inequívoco mesmo como subseção (o PT usa "=== Presidentes nacionais ===").
  const secao =
    wikitexto.match(/\n={2,3}\s*((?:Lista de )?Presidentes nacionais(?: d[oae] [\p{L} ]+)?)\s*={2,3}\s*\n([\s\S]*?)(?=\n=|$)/iu) ??
    wikitexto.match(
      /\n==\s*((?:Lista de presidentes|Presidentes|Presidência nacional)(?: d[oae] [\p{L} ]+)?)\s*==\s*\n([\s\S]*?)(?=\n=|$)/iu,
    );
  if (!secao) return { nomes: [], tipo: "partido" as const };
  const titulo = secao[1]!;
  // "Presidentes do Brasil" / "da República" lista quem o partido levou à Presidência.
  const tipo = /Brasil|República/i.test(titulo) ? ("republica" as const) : ("partido" as const);
  // Outros complementos ("de assembleias", "estaduais") não falam da direção nacional.
  if (/assembleia|estadua|câmara|senado|diretório|munic|regional|bancada/i.test(titulo)) {
    return { nomes: [], tipo };
  }
  const nomes: string[] = [];
  const corpo = secao[2]!.replace(/<ref[^>]*\/>/gi, "").replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, "");
  for (const m of corpo.matchAll(/\[\[([^\]|#]+)(?:\|([^\]]+))?\]\]/g)) {
    const alvo = m[1]!.trim();
    if (/^(?:Ficheiro|Arquivo|File|Imagem|Image|Categoria):/i.test(alvo)) continue;
    // Pessoas costumam ter nome e sobrenome; datas e cargos ficam de fora.
    const nome = (m[2] ?? alvo).trim();
    if (!/^[A-ZÀ-Ý][\p{L}.'-]+(?:\s+(?:d[aeo]s?\s+)?[A-ZÀ-Ý][\p{L}.'-]+)+$/u.test(nome)) continue;
    if (/Brasil|Partido|Congresso|Câmara|Senado|Assembleia|Federal|Estado|Distrito|Rio de|São Paulo|Minas Gerais|Secretaria|Ministério|Governo|Corrente|Movimento|Tendência|Articulação|Frente|Fundação|Juventude|Diretório|Comissão|Conselho|Coordenação|Socialis|Comunis|Democr|Esquerda|Direita|Liberal|Trabalh|Popular|Nacional|Revolu|Unidade|Convergência|Resistência|Construindo|Mensagem/i.test(nome)) continue;
    if (municipios.has(semAcento(nome).toLowerCase())) continue;
    if (!nomes.includes(nome)) nomes.push(nome);
  }
  return { nomes: nomes.slice(0, 40), tipo };
}

/** Introdução e seção de história do artigo, em parágrafos de texto simples. */
function lerTexto(extrato: string) {
  const linhas = extrato.split("\n").map((l) => l.trim());
  const resumo: string[] = [];
  let i = 0;
  for (; i < linhas.length && !/^==/.test(linhas[i]!); i++) if (linhas[i]) resumo.push(linhas[i]!);

  const historia: { tipo: "p" | "h"; texto: string }[] = [];
  let dentro = false;
  let caracteres = 0;
  for (; i < linhas.length; i++) {
    const linha = linhas[i]!;
    const titulo = linha.match(/^(=+)\s*(.*?)\s*=+$/);
    if (titulo) {
      const nivel = titulo[1]!.length;
      if (nivel === 2) {
        if (dentro) break;
        dentro = /^(?:História|Histórico|Origens?|Fundação)/i.test(titulo[2]!);
        continue;
      }
      if (dentro && titulo[2]) historia.push({ tipo: "h", texto: titulo[2] });
      continue;
    }
    if (!dentro || !linha) continue;
    historia.push({ tipo: "p", texto: linha });
    caracteres += linha.length;
    if (caracteres > 9000) break;
  }
  // Remove subtítulos que ficaram sem texto (cortes ou seções vazias).
  const limpa = historia.filter((b, k) => b.tipo === "p" || historia[k + 1]?.tipo === "p");
  return { resumo: resumo.slice(0, 4), historia: limpa };
}

const ROTULOS: [string[], string][] = [
  [["presidente"], "Presidente nacional"],
  [["vice-presidente", "vice presidente", "vice_presidente"], "Vice-presidente"],
  [["secretario", "secretario-geral", "secretario_geral"], "Secretário-geral"],
  [["fundador", "fundadores"], "Fundação por"],
  [["fundacao", "fundado", "fundada"], "Fundação"],
  [["registro"], "Registro no TSE"],
  [["predecessor", "antecessor", "fusao", "precedido"], "Origem"],
  [["sede"], "Sede"],
  [["ideologia"], "Ideologia"],
  [["espectro"], "Espectro político"],
  [["membros"], "Filiados"],
  [["think tank"], "Fundação partidária"],
  [["juventude", "ala jovem"], "Juventude"],
  [["lema"], "Lema"],
  [["hino"], "Hino"],
  [["website", "site", "sitio"], "Site"],
];

const obterWikipedia = unstable_cache(
  async (titulo: string): Promise<FichaWikipedia | null> => {
    // Uma requisição só (wikitexto + texto simples): a API limita rajadas.
    const conteudo = await wikipedia({
      action: "query",
      prop: "revisions|extracts",
      rvprop: "content",
      rvslots: "main",
      explaintext: "1",
      exsectionformat: "wiki",
      titles: titulo,
    });
    const pagina = conteudo.query?.pages?.[0] as
      | { title?: string; missing?: boolean; extract?: string; revisions?: { slots?: { main?: { content?: string } } }[] }
      | undefined;
    const wikitexto = pagina?.revisions?.[0]?.slots?.main?.content;
    if (!pagina?.title || pagina.missing || !wikitexto) return null;
    const textoSimples = pagina.extract ?? "";

    const infobox = lerInfobox(wikitexto);
    const usados = new Set<string>();
    const campos: { rotulo: string; valor: string }[] = [];
    for (const [chaves, rotulo] of ROTULOS) {
      if (usados.has(rotulo)) continue;
      const chave = chaves.find((c) => infobox.get(c));
      if (!chave) continue;
      let valor = infobox.get(chave)!;
      if (rotulo === "Filiados" && infobox.get("ano_membros") && !/\d{4}/.test(valor)) valor += ` (${infobox.get("ano_membros")})`;
      if (rotulo === "Ideologia" || rotulo === "Espectro político") valor = valor.split(", ").slice(0, 6).join(", ");
      if (valor.length > 220) valor = `${valor.slice(0, 217).replace(/[,\s]+\S*$/, "")}…`;
      campos.push({ rotulo, valor });
      usados.add(rotulo);
    }
    const { resumo, historia } = lerTexto(textoSimples);
    const presidentes = lerPresidentes(wikitexto, await nomesDeMunicipios());
    return {
      titulo: pagina.title,
      url: `https://pt.wikipedia.org/wiki/${encodeURIComponent(pagina.title.replace(/ /g, "_"))}`,
      resumo,
      historia,
      campos,
      presidente: infobox.get("presidente") ?? null,
      presidentes: presidentes.nomes,
      tipoPresidentes: presidentes.tipo,
      atualizadoEm: new Date().toISOString(),
    };
  },
  ["wikipedia-partido-v8"],
  { revalidate: 60 * 60 * 24 * 7 },
);

export async function buscarWikipedia(partido: PartidoPagina) {
  return obterWikipedia(partido.wikipedia);
}

// ------------------------------------------------------------------ políticos do partido

export interface PoliticosPartido {
  /** Mandatos em exercício (Câmara e Senado hoje; Executivo e assembleias pela eleição de 2022). */
  atuais: Parlamentar[];
  /** Eleitos em 2026 (mandatos a partir de 2027). */
  eleitos2026: Parlamentar[];
  /** Eleitos em 2022 pela sigla (inclui quem depois trocou de partido). */
  eleitos2022: Parlamentar[];
  municipais: { prefeitos: number | null; vices: number | null; vereadores: number | null } | null;
}

const CARGOS_EXECUTIVO_ESTADUAL = new Set([
  "Presidente(a)",
  "Vice-presidente(a)",
  "Governador(a)",
  "Vice-governador(a)",
  "Deputado(a) estadual",
  "Deputado(a) distrital",
]);

function comTempo<T>(promessa: Promise<T>, ms: number): Promise<T | null> {
  return Promise.race([promessa, new Promise<null>((r) => setTimeout(() => r(null), ms))]).catch(() => null);
}

export async function buscarPoliticosPartido(partido: PartidoPagina): Promise<PoliticosPartido> {
  const chave = chaveSigla(partido.sigla);
  const doPartido = (p: { partido: string }) => chaveSigla(p.partido) === chave;

  const [congresso, de2022, de2026, prefeituras, camaras] = await Promise.all([
    buscarParlamentares().catch(() => [] as Parlamentar[]),
    buscarEleitos2022().catch(() => [] as Parlamentar[]),
    buscarEleitos2026().catch(() => [] as Parlamentar[]),
    // As listas municipais do país inteiro podem demorar na primeira consulta: a página não espera.
    comTempo(buscarMunicipais("BR", "prefeitura"), 20000),
    comTempo(buscarMunicipais("BR", "vereadores"), 20000),
  ]);

  const contar = (linhas: LinhaMunicipal[] | null, cargo: string) =>
    linhas
      ? linhas.filter((l) => l[6] === CARGOS_MUNICIPAIS.indexOf(cargo as (typeof CARGOS_MUNICIPAIS)[number]) && chaveSigla(l[3]) === chave).length
      : null;

  return {
    atuais: [...congresso.filter(doPartido), ...de2022.filter((p) => CARGOS_EXECUTIVO_ESTADUAL.has(p.cargo) && doPartido(p))],
    eleitos2026: de2026.filter(doPartido),
    eleitos2022: de2022.filter(doPartido),
    municipais:
      prefeituras || camaras
        ? {
            prefeitos: contar(prefeituras, "Prefeito(a)"),
            vices: contar(prefeituras, "Vice-prefeito(a)"),
            vereadores: contar(camaras, "Vereador(a)"),
          }
        : null,
  };
}
