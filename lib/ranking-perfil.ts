import "server-only";

import { unstable_cache } from "@/src/compat/cache";

import { consultarRankingOficial, corrigirTextoRanking, VALIDADE_RANKING } from "./ranking";
import { fotoLocal } from "@/lib/foto-local";

/**
 * Perfil completo de um parlamentar no Ranking dos Políticos (ranking.org.br):
 * "Sobre o parlamentar" vem da API de notas; "Atuação no mandato" e "Histórico
 * eleitoral" só existem no payload da página de perfil, de onde são extraídos.
 * O resultado é enxugado (as listas longas são cortadas) e fica em cache.
 */

const SITE = "https://ranking.org.br";
/** Perfil não encontrado ou lido pela metade (a fonte falhou): tenta de novo no mesmo dia. */
const VALIDADE_INCOMPLETO = 60 * 60 * 6;
const MAX_VOTOS = 200;
const MAX_DESPESAS = 120;

// ------------------------------------------------------------------ tipos

/** Trecho de texto vindo do HTML da entidade, já sem marcação. */
export interface BlocoTexto {
  tipo: "p" | "h" | "li";
  texto: string;
}

export interface ComposicaoAno {
  ano: number;
  pontuacao: number | null;
  votacoes: number | null;
  gastos: number | null;
  presenca: number | null;
  privilegios: number | null;
  processos: number | null;
  producaoLegislativa: number | null;
  articulacaoLegislativa: number | null;
}

export interface PosicaoRanking {
  chave: "geral" | "casa" | "partido" | "estado" | "casa_estado";
  rotulo: string;
  /** Posição no acumulado da legislatura. */
  acumulado: number | null;
  total: number | null;
  /** Posição no ano corrente e quanto ela mudou desde a apuração anterior (positivo = subiu). */
  anoAtual: number | null;
  variacao: number | null;
}

export interface Candidatura {
  ano: number;
  cargo: string;
  situacao: string | null;
  nomeUrna: string;
  numero: string;
  partidoSigla: string;
  partidoNome: string;
  votos: number | null;
  resultado: string | null;
  dadosCivis: { rotulo: string; valor: string }[];
  bens: { tipo: string; descricao: string; valor: number }[];
  totalBens: number;
}

export interface PerfilRanking {
  slug: string;
  nome: string;
  nomeCivil: string;
  cargo: string;
  uf: string;
  partidoSigla: string;
  partidoNome: string;
  situacao: string;
  foto: string | null;
  email: string | null;
  telefone: string | null;
  redes: { rede: string; url: string }[];
  presidenteCasa: boolean;

  pontuavel: boolean;
  nota: number | null;
  anoAtual: number;
  notaAnoAtual: number | null;
  posicoes: PosicaoRanking[];
  notasPorAno: ComposicaoAno[];

  trajetoria: BlocoTexto[];
  reconhecimentos: BlocoTexto[][];

  atuacao: {
    alinhamentoGoverno: number | null;
    fidelidadePartidaria: number | null;
    totalProposicoes: number | null;
    totalVotos: number;
    resumoVotos: { voto: string; total: number }[];
    votos: { id: string; projeto: string; voto: string }[];
    frentes: string[];
    comissoes: { nome: string; papel: string; inicio: string | null }[];
    despesas: { data: string | null; fornecedor: string; tipo: string; valor: number }[];
    totalDespesasRegistradas: number;
    despesasPorTipo: { tipo: string; valor: number }[];
    despesaMensal: { mes: string; valor: number }[];
    totalPeriodo: number | null;
    mediaMensal: number | null;
  } | null;

  historico: {
    candidaturas: Candidatura[];
    evolucaoBens: { ano: number; valor: number }[];
  } | null;

  atualizadoEm: string | null;
  urlOficial: string;
  consultadoEm: string;
}

// ---------------------------------------------------------- utilidades

type Registro = Record<string, unknown>;

function registro(valor: unknown): valor is Registro {
  return typeof valor === "object" && valor !== null && !Array.isArray(valor);
}

function lista(valor: unknown): unknown[] {
  return Array.isArray(valor) ? valor : [];
}

function texto(valor: unknown): string {
  if (typeof valor === "string") return corrigirTextoRanking(valor.trim());
  if (typeof valor === "number") return String(valor);
  return "";
}

function textoOuNulo(valor: unknown): string | null {
  const t = texto(valor);
  return t ? t : null;
}

function numero(valor: unknown): number | null {
  if (typeof valor === "number") return Number.isFinite(valor) ? valor : null;
  if (typeof valor === "string" && valor.trim() !== "") {
    const n = Number(valor);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

const ENTIDADES: Record<string, string> = {
  amp: "&",
  quot: '"',
  apos: "'",
  lt: "<",
  gt: ">",
  nbsp: " ",
  ndash: "–",
  mdash: "—",
  hellip: "…",
  laquo: "«",
  raquo: "»",
  ldquo: "“",
  rdquo: "”",
  lsquo: "‘",
  rsquo: "’",
};

function decodificarEntidades(t: string) {
  return t.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (inteiro, codigo: string) => {
    if (codigo.startsWith("#x") || codigo.startsWith("#X")) return String.fromCodePoint(parseInt(codigo.slice(2), 16));
    if (codigo.startsWith("#")) return String.fromCodePoint(Number(codigo.slice(1)));
    return ENTIDADES[codigo.toLowerCase()] ?? inteiro;
  });
}

/**
 * HTML editorial da entidade → blocos de texto puro. Nada de marcação de terceiros
 * vai para a página: links e ênfases viram texto, títulos e itens de lista são mantidos.
 */
export function htmlParaBlocos(html: string): BlocoTexto[] {
  const blocos: BlocoTexto[] = [];
  const marcado = corrigirTextoRanking(html)
    .replace(/<\s*(script|style)[\s\S]*?<\/\s*\1\s*>/gi, "")
    .replace(/<\s*h[1-6][^>]*>/gi, "\n\u0001h\u0002")
    .replace(/<\s*li[^>]*>/gi, "\n\u0001li\u0002")
    .replace(/<\s*(p|div|ul|ol|blockquote)[^>]*>/gi, "\n\u0001p\u0002")
    .replace(/<\s*br\s*\/?>/gi, "\n\u0001p\u0002")
    .replace(/<\/\s*(h[1-6]|li|p|div|ul|ol|blockquote)\s*>/gi, "\n")
    .replace(/<[^>]+>/g, "");
  for (const linha of marcado.split("\n")) {
    const m = linha.match(/^\u0001(h|li|p)\u0002([\s\S]*)$/);
    const tipo = (m?.[1] ?? "p") as BlocoTexto["tipo"];
    const conteudo = decodificarEntidades(m ? m[2]! : linha)
      .replace(/[\u0001\u0002]/g, "")
      .replace(/\s+/g, " ")
      .trim();
    if (conteudo) blocos.push({ tipo, texto: conteudo });
  }
  return blocos;
}

/** Junta os pedaços `self.__next_f.push([1,"..."])` do payload RSC da página. */
function payloadRsc(html: string) {
  const partes: string[] = [];
  const re = /self\.__next_f\.push\(\[1,"((?:[^"\\]|\\.)*)"\]\)/g;
  for (let m = re.exec(html); m; m = re.exec(html)) {
    try {
      partes.push(JSON.parse(`"${m[1]}"`) as string);
    } catch {
      // Um pedaço malformado não impede ler os demais.
    }
  }
  return partes.join("");
}

/** Lê o objeto JSON que começa em `inicio`, respeitando strings, até a chave que o fecha. */
function objetoEm(fonte: string, inicio: number): unknown {
  let profundidade = 0;
  let emString = false;
  for (let i = inicio; i < fonte.length; i++) {
    const c = fonte[i];
    if (emString) {
      if (c === "\\") i++;
      else if (c === '"') emString = false;
      continue;
    }
    if (c === '"') emString = true;
    else if (c === "{") profundidade++;
    else if (c === "}" && --profundidade === 0) return JSON.parse(fonte.slice(inicio, i + 1));
  }
  throw new Error("Objeto do perfil incompleto no payload da página.");
}

async function obterTexto(url: string) {
  const r = await fetch(url, {
    headers: { Accept: "text/html,application/json", "User-Agent": "Mozilla/5.0 (compatible; KingsLegis/1.0)" },
    cache: "no-store",
    signal: AbortSignal.timeout(25000),
  });
  return { status: r.status, corpo: r.ok ? await r.text() : "" };
}

const ROTULOS_POSICAO: Record<PosicaoRanking["chave"], string> = {
  geral: "Geral",
  casa: "Na Casa",
  partido: "No partido",
  estado: "No estado",
  casa_estado: "Na Casa, no estado",
};

const ROTULOS_CIVIS: [string, string][] = [
  ["nome_completo", "Nome completo"],
  ["data_nascimento", "Data de nascimento"],
  ["municipio_nascimento", "Município de nascimento"],
  ["nacionalidade", "Nacionalidade"],
  ["genero", "Gênero"],
  ["estado_civil", "Estado civil"],
  ["grau_instrucao", "Grau de instrução"],
  ["ocupacao", "Ocupação principal"],
];

const RESULTADOS: Record<string, string> = {
  "eleito-por-qp": "Eleito por quociente partidário",
  "eleito-por-media": "Eleito por média",
  eleito: "Eleito",
  "nao-eleito": "Não eleito",
  suplente: "Suplente",
  "2-turno": "Segundo turno",
};

function primeiraMaiuscula(t: string) {
  return t ? t.charAt(0).toLocaleUpperCase("pt-BR") + t.slice(1) : t;
}

function dataIso(valor: unknown) {
  const t = texto(valor);
  return /^\d{4}-\d{2}-\d{2}/.test(t) ? t.slice(0, 10) : null;
}

function redeDaUrl(url: string) {
  const host = url.replace(/^https?:\/\/(www\.)?/i, "").split("/")[0]?.toLowerCase() ?? "";
  if (host.includes("instagram")) return "Instagram";
  if (host.includes("twitter") || host === "x.com") return "X (Twitter)";
  if (host.includes("facebook")) return "Facebook";
  if (host.includes("youtube")) return "YouTube";
  if (host.includes("tiktok")) return "TikTok";
  if (host.includes("threads")) return "Threads";
  return host || "Site";
}

// ------------------------------------------------------------- montagem

function composicaoAno(a: unknown): ComposicaoAno | null {
  if (!registro(a)) return null;
  const ano = numero(a.ano);
  if (ano === null) return null;
  const base = registro(a.nota_base) ? a.nota_base : {};
  const bonus = registro(a.bonus_penalidades) ? a.bonus_penalidades : {};
  return {
    ano,
    pontuacao: numero(a.pontuacao),
    votacoes: numero(base.votacoes),
    gastos: numero(base.gastos),
    presenca: numero(base.presenca),
    privilegios: numero(base.privilegios),
    processos: numero(bonus.processos),
    producaoLegislativa: numero(bonus.producao_legislativa),
    articulacaoLegislativa: numero(bonus.articulacao_legislativa),
  };
}

function montarAtuacao(atuacao: Registro): PerfilRanking["atuacao"] {
  const todosVotos = lista(atuacao.votos)
    .filter(registro)
    .map((v) => ({ id: texto(v.id), projeto: texto(v.projeto), voto: primeiraMaiuscula(texto(v.voto).toLocaleLowerCase("pt-BR")) }))
    .filter((v) => v.projeto && v.voto);
  const contagem = new Map<string, number>();
  for (const v of todosVotos) contagem.set(v.voto, (contagem.get(v.voto) ?? 0) + 1);

  const financeiro = registro(atuacao.financeiro) ? atuacao.financeiro : {};
  const todasDespesas = lista(financeiro.despesas)
    .filter(registro)
    .map((d) => ({
      data: dataIso(d.data_documento),
      fornecedor: texto(d.nome_fornecedor),
      tipo: primeiraMaiuscula(texto(d.tipo_despesa).toLocaleLowerCase("pt-BR").replace(/\.$/, "")),
      valor: numero(d.valor) ?? 0,
    }))
    .filter((d) => d.fornecedor || d.valor);
  const porTipo = new Map<string, number>();
  for (const d of todasDespesas) porTipo.set(d.tipo, (porTipo.get(d.tipo) ?? 0) + d.valor);

  const evolucao = registro(financeiro.evolucao_anual) ? financeiro.evolucao_anual : {};
  const taxas = registro(atuacao.taxas) ? atuacao.taxas : {};

  return {
    alinhamentoGoverno: numero(taxas.alinhamento_governo),
    fidelidadePartidaria: numero(taxas.fidelidade_partidaria),
    totalProposicoes: numero(atuacao.total_proposicoes),
    totalVotos: todosVotos.length,
    resumoVotos: [...contagem].map(([voto, total]) => ({ voto, total })).sort((a, b) => b.total - a.total),
    votos: todosVotos.slice(0, MAX_VOTOS),
    frentes: lista(atuacao.frentes)
      .filter(registro)
      .map((f) => texto(f.titulo))
      .filter(Boolean),
    comissoes: lista(atuacao.orgaos)
      .filter(registro)
      .map((o) => ({ nome: texto(o.orgao_nome), papel: texto(o.titulo), inicio: dataIso(o.data_inicio) }))
      .filter((o) => o.nome),
    despesas: todasDespesas.slice(0, MAX_DESPESAS),
    totalDespesasRegistradas: todasDespesas.length,
    despesasPorTipo: [...porTipo]
      .map(([tipo, valor]) => ({ tipo, valor }))
      .sort((a, b) => b.valor - a.valor),
    despesaMensal: lista(evolucao.despesa_mensal)
      .filter(registro)
      .map((m) => ({ mes: texto(m.mes), valor: numero(m.valor) ?? 0 }))
      .filter((m) => m.mes),
    totalPeriodo: numero(evolucao.total_periodo),
    mediaMensal: numero(evolucao.media_mensal),
  };
}

function montarHistorico(historico: Registro): PerfilRanking["historico"] {
  const candidaturas = lista(historico.candidaturas)
    .filter(registro)
    .map((c): Candidatura | null => {
      const ano = numero(c.ano);
      if (ano === null) return null;
      const civis = registro(c.dados_civis) ? c.dados_civis : {};
      const cand = registro(c.candidatura) ? c.candidatura : {};
      const resultado = registro(c.resultado_eleitoral) ? c.resultado_eleitoral : {};
      const patrimonio = registro(c.patrimonio) ? c.patrimonio : {};
      const chaveResultado = texto(resultado.resultado).toLowerCase();
      return {
        ano,
        cargo: primeiraMaiuscula(texto(cand.cargo_disputado)),
        situacao: textoOuNulo(cand.situacao_candidatura) ? primeiraMaiuscula(texto(cand.situacao_candidatura)) : null,
        nomeUrna: texto(cand.nome_urna),
        numero: texto(cand.numero_candidato),
        partidoSigla: texto(cand.sigla_partido),
        partidoNome: texto(cand.nome_partido),
        votos: numero(resultado.votos),
        resultado: chaveResultado && chaveResultado !== "null"
          ? (RESULTADOS[chaveResultado] ?? primeiraMaiuscula(chaveResultado.replace(/-/g, " ")))
          : null,
        dadosCivis: ROTULOS_CIVIS.map(([chave, rotulo]) => {
          const bruto = texto(civis[chave]);
          const valor = chave === "data_nascimento" && /^\d{4}-\d{2}-\d{2}/.test(bruto)
            ? bruto.slice(0, 10).split("-").reverse().join("/")
            : chave === "nome_completo" || chave === "municipio_nascimento"
              ? bruto
              : primeiraMaiuscula(bruto);
          return { rotulo, valor };
        }).filter((d) => d.valor),
        bens: lista(patrimonio.bens)
          .filter(registro)
          .map((b) => ({ tipo: texto(b.tipo_bem), descricao: texto(b.descricao_bem).replace(/\s*¿\s*/g, " – "), valor: numero(b.valor_bem) ?? 0 }))
          .sort((a, b) => b.valor - a.valor),
        totalBens: numero(patrimonio.total_bens) ?? 0,
      };
    })
    .filter((c): c is Candidatura => c !== null)
    .sort((a, b) => b.ano - a.ano);

  return {
    candidaturas,
    evolucaoBens: lista(historico.evolucao_bens)
      .filter(registro)
      .map((e) => ({ ano: numero(e.ano) ?? 0, valor: numero(e.valor_total) ?? 0 }))
      .filter((e) => e.ano > 0)
      .sort((a, b) => a.ano - b.ano),
  };
}

async function carregarPerfil(slug: string): Promise<PerfilRanking | null> {
  const [notas, pagina] = await Promise.all([
    obterTexto(`${SITE}/api/filter-notes-by-year?slug=${encodeURIComponent(slug)}`),
    obterTexto(`${SITE}/perfil/${encodeURIComponent(slug)}`),
  ]);
  if (notas.status === 404 && pagina.status === 404) return null;
  if (!notas.corpo && !pagina.corpo) {
    throw new Error(`Ranking dos Políticos respondeu ${notas.status}/${pagina.status} para o perfil ${slug}.`);
  }

  // Sobre o parlamentar (API de notas, com o texto completo da trajetória).
  let sobre: Registro = {};
  if (notas.corpo) {
    const json: unknown = JSON.parse(notas.corpo);
    if (registro(json) && registro(json.sobre) && registro(json.sobre.parlamentar)) sobre = json.sobre.parlamentar;
  }

  // Atuação e histórico (payload da página).
  let atuacaoBruta: Registro = {};
  let historicoBruto: Registro | null = null;
  let sobrePagina: Registro = {};
  if (pagina.corpo) {
    const rsc = payloadRsc(pagina.corpo);
    const inicio = rsc.indexOf('{"sobre":{"parlamentar"');
    if (inicio >= 0) {
      const objeto = objetoEm(rsc, inicio);
      if (registro(objeto)) {
        if (registro(objeto.atuacao)) atuacaoBruta = objeto.atuacao;
        if (registro(objeto.historico)) historicoBruto = objeto.historico;
        if (registro(objeto.sobre) && registro(objeto.sobre.parlamentar)) sobrePagina = objeto.sobre.parlamentar;
      }
    }
  }
  const dados = registro(atuacaoBruta.parlamentar) ? atuacaoBruta.parlamentar : {};
  if (!texto(dados.nome) && !registro(sobre.notas)) return null;

  const notasSobre = registro(sobre.notas) ? sobre.notas : registro(sobrePagina.notas) ? sobrePagina.notas : {};
  const notasPorAno = lista(notasSobre.anos)
    .map(composicaoAno)
    .filter((a): a is ComposicaoAno => a !== null)
    .sort((a, b) => a.ano - b.ano);
  const anoAtual = notasPorAno.at(-1)?.ano ?? new Date().getFullYear();
  const nome = texto(dados.nome) || texto(dados.nome_eleitoral) || slug;
  const cargo = texto(dados.cargo);

  // Variação de posições: só a classificação do ano corrente informa quanto cada um subiu ou caiu.
  let itemAno: Awaited<ReturnType<typeof consultarRankingOficial>>["items"][number] | undefined;
  let atualizadoEm: string | null = null;
  try {
    const resposta = await consultarRankingOficial({
      pagina: 1,
      porPagina: 24,
      ano: String(anoAtual),
      busca: nome,
      cargoId: cargo.toLowerCase().includes("senador") ? "2" : cargo ? "1" : undefined,
    });
    itemAno = resposta.items.find((item) => item.slug === slug);
    atualizadoEm = resposta.lastSync;
  } catch (erro) {
    console.error(`[ranking-perfil] Sem a classificação de ${anoAtual} para ${slug}.`, erro);
  }
  const comp = itemAno?.composicao_pontuacao;

  const posicoes = (Object.keys(ROTULOS_POSICAO) as PosicaoRanking["chave"][]).map((chave) => {
    const total = numero(notasSobre[`ranking_${chave}_total`]);
    return {
      chave,
      rotulo: ROTULOS_POSICAO[chave],
      acumulado: numero(notasSobre[`ranking_${chave}`]),
      total,
      anoAtual: numero(comp?.[`ranking_${chave}` as keyof typeof comp]),
      variacao: numero(comp?.[`ranking_${chave}_variacao` as keyof typeof comp]),
    };
  }).filter((p) => p.acumulado !== null || p.anoAtual !== null);

  const redes = [
    ...lista(dados.redes_sociais).map(texto),
    ...["instagram", "twitter", "facebook", "youtube"].map((rede) => texto(dados[rede])),
  ]
    .filter((url) => /^https?:\/\//i.test(url))
    .filter((url, i, todas) => todas.indexOf(url) === i)
    .map((url) => ({ rede: redeDaUrl(url), url }));

  const telefone = texto(dados.telefone);

  return {
    slug,
    nome,
    nomeCivil: texto(dados.nome_civil),
    cargo,
    uf: texto(dados.uf),
    partidoSigla: texto(dados.partido_sigla),
    partidoNome: texto(dados.partido_nome),
    situacao: texto(dados.situacao),
    foto: fotoLocal(textoOuNulo(dados.url_foto)),
    email: textoOuNulo(dados.email),
    telefone: telefone ? (/^\(\d{2}\)/.test(telefone) ? telefone : `(61) ${telefone}`) : null,
    redes,
    presidenteCasa: Boolean(sobre.presidente_casa),
    pontuavel: texto(sobre.pontuavel) !== "0" && sobre.pontuavel !== false,
    nota: numero(notasSobre.pontuacao),
    anoAtual,
    notaAnoAtual: numero(comp?.pontuacao) ?? notasPorAno.at(-1)?.pontuacao ?? null,
    posicoes,
    notasPorAno,
    trajetoria: htmlParaBlocos(texto(sobre.trajetoria)),
    reconhecimentos: lista(sobre.reconhecimentos)
      .filter(registro)
      .map((r) => htmlParaBlocos(texto(r.reconhecimento)))
      .filter((r) => r.length > 0),
    atuacao: Object.keys(atuacaoBruta).length ? montarAtuacao(atuacaoBruta) : null,
    historico: historicoBruto ? montarHistorico(historicoBruto) : null,
    atualizadoEm,
    urlOficial: `${SITE}/perfil/${encodeURIComponent(slug)}`,
    consultadoEm: new Date().toISOString(),
  };
}

const perfilCompleto = (perfil: PerfilRanking | null) =>
  Boolean(perfil?.atuacao && perfil.historico && perfil.atualizadoEm);

const perfilEmCache = unstable_cache(carregarPerfil, ["ranking-perfil-v1"], {
  revalidate: (perfil: PerfilRanking | null) => (perfilCompleto(perfil) ? VALIDADE_RANKING : VALIDADE_INCOMPLETO),
});

/** Slug oficial da entidade (ex.: "nikolas-ferreira-de-oliveira"). */
export function buscarPerfilRanking(slug: string): Promise<PerfilRanking | null> {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 120) return Promise.resolve(null);
  return perfilEmCache(slug);
}
