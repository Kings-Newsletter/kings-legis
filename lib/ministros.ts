import "server-only";

import { unstable_cache } from "@/src/compat/cache";

import { MINISTROS_TSE_ATUAIS, TRIBUNAIS_SUPERIORES, type MinistroTseAtual } from "./justica";
import { blocoTemplate, limparWiki, separarCampos, wikipedia } from "./wikipedia";
import { fotoLocal } from "@/lib/foto-local";

export type SiglaTribunal = "STF" | "STJ" | "TSE";

export interface MandatoTse {
  funcao?: string;
  origem: MinistroTseAtual["origem"];
  inicio: string;
  fim: string;
  bienio: string;
}

/** Um ministro de tribunal superior, como aparece na lista de Pessoas. */
export interface Ministro {
  /** "stf-flaviodino", "stj-0001209", "tse-estela-aranha". */
  id: string;
  nome: string;
  tribunal: SiglaTribunal;
  /** Feminino quando a fonte oficial diz "Ministra". */
  feminino: boolean;
  /** Presidente, Vice-presidente, Decano... */
  funcao?: string;
  foto: string;
  urlOficial: string;
  /** Título do artigo na Wikipédia, quando há um. */
  wikipedia?: string;
  naturalidadeUf?: string;
  /** Mandato no TSE (ministros do STF e do STJ também podem ter). */
  tse?: MandatoTse;
  /** Para quem está no TSE vindo do STF ou do STJ: o perfil principal. */
  perfilId?: string;
}

const STF = TRIBUNAIS_SUPERIORES.find((t) => t.sigla === "STF")!;
const TSE = TRIBUNAIS_SUPERIORES.find((t) => t.sigla === "TSE")!;
const STJ_LISTA = "https://www.stj.jus.br/web/verMinistrosSTJ?parametro=1";
const STJ_SITE = "https://www.stj.jus.br";
const UM_DIA = 60 * 60 * 24;

/** Artigos da Wikipédia cujo título não é o nome usado pelo tribunal. */
const TITULO_WIKIPEDIA: Record<string, string> = {
  "Nunes Marques": "Kassio Nunes Marques",
  "Floriano Peixoto de Azevedo Marques Neto": "Floriano de Azevedo Marques Neto",
};

const semAcento = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "");
/** Primeiros nomes femininos dos tribunais (as fichas oficiais nem sempre dizem "Ministra"). */
const ehNomeFeminino = (nome: string) =>
  /^(Maria|Ana|Fátima|Daniela|Regina|Estela|Cármen|Carmen|Rosa|Ellen|Laurita|Assusete|Eliana|Nancy|Isabel|Marluce|Vera)\b/i.test(nome);

export const chaveNome = (s: string) => semAcento(s).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const slug = (s: string) => chaveNome(s).replace(/ /g, "-");

const ENTIDADES: Record<string, string> = { amp: "&", nbsp: " ", quot: '"', apos: "'", lt: "<", gt: ">", ndash: "–", mdash: "—" };

function decodificar(t: string) {
  return t.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (inteiro, c: string) => {
    if (/^#x/i.test(c)) return String.fromCodePoint(parseInt(c.slice(2), 16));
    if (c.startsWith("#")) return String.fromCodePoint(Number(c.slice(1)));
    const nomeada = ENTIDADES[c.toLowerCase()];
    if (nomeada) return nomeada;
    // Acentos em entidades nomeadas (&ccedil;, &atilde;...): o navegador resolveria, aqui é texto puro.
    const m = c.match(/^([a-z])(acute|grave|circ|tilde|cedil|uml)$/i);
    if (!m) return inteiro;
    const marca = { acute: "́", grave: "̀", circ: "̂", tilde: "̃", cedil: "̧", uml: "̈" }[m[2]!.toLowerCase()]!;
    return (m[1]! + marca).normalize("NFC");
  });
}

const textoDe = (html: string) => decodificar(html.replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();

async function pagina(url: string) {
  const r = await fetch(url, { headers: { Accept: "text/html" }, cache: "no-store", signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`${new URL(url).host} respondeu ${r.status}.`);
  const charset = r.headers.get("content-type")?.match(/charset\s*=\s*["']?([^;"'\s]+)/i)?.[1]?.toLowerCase();
  return new TextDecoder(charset === "iso-8859-1" ? "windows-1252" : charset || "utf-8").decode(await r.arrayBuffer());
}

// ------------------------------------------------------------------ listas oficiais

interface LinhaStf {
  nome: string;
  pagina: string;
  feminino: boolean;
  funcao?: string;
  url: string;
}

async function listaStf(): Promise<LinhaStf[]> {
  const html = await pagina(STF.urlComposicao);
  const linhas = new Map<string, LinhaStf>();
  for (const m of html.matchAll(/<a\b[^>]*href="([^"]*sobreStfComposicaoComposicaoPlenariaApresentacao[^"]*)"[^>]*>([\s\S]*?)<\/a>/gi)) {
    const url = decodificar(m[1]!);
    const codigo = url.match(/pagina=([a-z0-9]+)/i)?.[1];
    const texto = textoDe(m[2]!);
    if (!codigo || !texto || linhas.has(codigo)) continue;
    const [nomeBruto, funcao] = texto.split(/\s+[–-]\s+/);
    linhas.set(codigo, {
      nome: nomeBruto!.replace(/^Ministr[oa]\s+/i, "").trim(),
      pagina: codigo,
      feminino: /^Ministra\b/i.test(texto),
      funcao: funcao?.trim(),
      url: url.replace(/^http:/, "https:"),
    });
  }
  if (!linhas.size) throw new Error("Nenhum ministro encontrado na página do STF.");
  return [...linhas.values()];
}

interface LinhaStj {
  nome: string;
  funcao?: string;
  codigo: string;
  uf?: string;
}

async function listaStj(): Promise<LinhaStj[]> {
  const html = await pagina(STJ_LISTA);
  const linhas: LinhaStj[] = [];
  for (const bloco of html.split(/<div class="clsMinistrosLinha/).slice(1)) {
    const link = bloco.match(/verCurriculoMinistro\?[^"]*cod_matriculamin=(\d+)"[^>]*>([\s\S]*?)<\/a>/i);
    if (!link) continue;
    const uf = bloco.match(/clsMinistrosNaturalidade">\s*([A-Z]{2})\s*</)?.[1];
    const [nome, funcao] = textoDe(link[2]!).split(/\s+-\s+/);
    linhas.push({ codigo: link[1]!, nome: nome!.trim(), funcao: funcao?.trim(), uf });
  }
  if (!linhas.length) throw new Error("Nenhum ministro encontrado na página do STJ.");
  return linhas;
}

const urlCurriculoStj = (codigo: string) => `${STJ_SITE}/web/verCurriculoMinistro?parametro=1&cod_matriculamin=${codigo}`;

export interface CurriculoStj {
  foto: string | null;
  feminino: boolean;
  secoes: { titulo: string; itens: string[] }[];
}

/** Ficha oficial do STJ: foto e seções do currículo, em texto puro. */
async function curriculoStj(codigo: string): Promise<CurriculoStj> {
  const html = await pagina(urlCurriculoStj(codigo));
  const inicio = html.indexOf(`curriculo${codigo}`);
  let corpo = inicio >= 0 ? html.slice(inicio) : html;
  const fim = corpo.search(/idInterfaceVisualRodape/);
  if (fim > 0) corpo = corpo.slice(0, fim);
  const foto = corpo.match(/<img[^>]+src="(\/internet_docs\/ministros\/fotos\/[^"]+)"/i)?.[1];
  const partes = corpo.split(/<div class="clsMinistrosDiscursoItemDescricao">/i).slice(1);
  const secoes: CurriculoStj["secoes"] = [];
  for (const parte of partes) {
    const titulo = textoDe(parte.slice(0, parte.indexOf("</div>")));
    const resto = parte.slice(parte.indexOf("</div>") + 6);
    // Itens de lista e parágrafos soltos; "Outras Atividades" às vezes vem como parágrafo-título no meio.
    // Quebra nos fins de item/parágrafo e mantém a ordem do documento.
    const itens: string[] = [];
    const linhas = resto
      .replace(/<!--[\s\S]*?-->/g, "")
      .replace(/<\/(?:li|p|div|tr|h\d)>|<br\s*\/?>|<(?:ul|ol|table)\b[^>]*>/gi, "\n")
      .split("\n");
    for (const linha of linhas) {
      const t = textoDe(linha).replace(/^:\s*/, "");
      if (!t || t.length < 3 || itens.includes(t)) continue;
      itens.push(t);
    }
    if (titulo && itens.length) secoes.push({ titulo, itens: itens.slice(0, 40) });
  }
  const texto = textoDe(corpo);
  return {
    foto: fotoLocal(foto ? encodeURI(`${STJ_SITE}${decodificar(foto)}`) : null),
    feminino: /\bMinistra d[oa] Superior Tribunal/i.test(texto),
    secoes,
  };
}

export const buscarCurriculoStj = unstable_cache(curriculoStj, ["curriculo-stj-v3"], { revalidate: UM_DIA });

/** Miniaturas dos artigos da Wikipédia, numa consulta só. */
async function fotosWikipedia(titulos: string[]): Promise<Map<string, { titulo: string; foto: string | null }>> {
  const resultado = new Map<string, { titulo: string; foto: string | null }>();
  if (!titulos.length) return resultado;
  const resposta = (await wikipedia({
    action: "query",
    prop: "pageimages|pageprops",
    piprop: "thumbnail",
    pithumbsize: "320",
    titles: titulos.join("|"),
  })) as { query?: { pages?: { title: string; missing?: boolean; thumbnail?: { source?: string }; pageprops?: Record<string, unknown> }[]; redirects?: { from: string; to: string }[]; normalized?: { from: string; to: string }[] } };
  const paraOriginal = new Map<string, string>();
  for (const t of titulos) paraOriginal.set(t, t);
  for (const n of resposta.query?.normalized ?? []) paraOriginal.set(n.to, paraOriginal.get(n.from) ?? n.from);
  for (const r of resposta.query?.redirects ?? []) paraOriginal.set(r.to, paraOriginal.get(r.from) ?? r.from);
  for (const p of resposta.query?.pages ?? []) {
    if (p.missing || (p.pageprops && "disambiguation" in p.pageprops)) continue;
    resultado.set(paraOriginal.get(p.title) ?? p.title, { titulo: p.title, foto: fotoLocal(p.thumbnail?.source ?? null) });
  }
  return resultado;
}

async function emLotes<T, R>(itens: T[], tamanho: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const saida: R[] = [];
  for (let i = 0; i < itens.length; i += tamanho) saida.push(...(await Promise.all(itens.slice(i, i + tamanho).map(fn))));
  return saida;
}

export interface ListaMinistros {
  ministros: Ministro[];
  falhas: string[];
  consultadoEm: string;
}

const montarLista = unstable_cache(
  async (): Promise<ListaMinistros> => {
    const falhas: string[] = [];
    const [stf, stj] = await Promise.all([
      listaStf().catch((e: unknown) => {
        console.error("[ministros] STF", e);
        falhas.push("STF");
        return [] as LinhaStf[];
      }),
      listaStj().catch((e: unknown) => {
        console.error("[ministros] STJ", e);
        falhas.push("STJ");
        return [] as LinhaStj[];
      }),
    ]);

    const juristas = MINISTROS_TSE_ATUAIS.filter((m) => m.origem === "Jurista");
    const tituloDe = (nome: string) => TITULO_WIKIPEDIA[nome] ?? nome;
    const curriculos = await emLotes(stj, 6, (m) =>
      buscarCurriculoStj(m.codigo).catch(() => ({ foto: null, feminino: false, secoes: [] }) as CurriculoStj),
    );
    // A API aceita até 50 títulos por consulta; STJ só entra quando a ficha oficial não tem foto.
    const semFotoStj = stj.filter((_, i) => !curriculos[i]!.foto).map((m) => m.nome);
    const wiki = await fotosWikipedia([...stf.map((m) => tituloDe(m.nome)), ...juristas.map((m) => tituloDe(m.nome)), ...semFotoStj]).catch(
      (e: unknown) => {
        console.error("[ministros] Wikipédia", e);
        falhas.push(`Wikipédia: ${String(e)}`);
        return new Map<string, { titulo: string; foto: string | null }>();
      },
    );

    const mandatoTse = (nome: string) => {
      const chave = chaveNome(nome);
      const m = MINISTROS_TSE_ATUAIS.find(
        (t) => t.origem !== "Jurista" && (chaveNome(t.perfilOrigem ?? "") === chave || chaveNome(t.nome) === chave),
      );
      return m ? { funcao: m.funcao, origem: m.origem, inicio: m.inicioMandato, fim: m.fimMandato, bienio: m.bienio } : undefined;
    };

    const ministros: Ministro[] = [
      ...stf.map((m): Ministro => {
        const w = wiki.get(tituloDe(m.nome));
        return {
          id: `stf-${m.pagina}`,
          nome: m.nome,
          tribunal: "STF",
          feminino: m.feminino,
          funcao: m.funcao,
          foto: w?.foto ?? "",
          urlOficial: m.url,
          wikipedia: w?.titulo,
          tse: mandatoTse(m.nome),
        };
      }),
      ...stj.map((m, i): Ministro => ({
        id: `stj-${m.codigo}`,
        nome: m.nome,
        tribunal: "STJ",
        feminino: curriculos[i]!.feminino || ehNomeFeminino(m.nome),
        funcao: m.funcao,
        foto: curriculos[i]!.foto ?? wiki.get(m.nome)?.foto ?? "",
        urlOficial: urlCurriculoStj(m.codigo),
        naturalidadeUf: m.uf,
        tse: mandatoTse(m.nome),
      })),
    ];

    // TSE: quem vem do STF/STJ aponta para o perfil de origem; juristas têm perfil próprio.
    for (const t of MINISTROS_TSE_ATUAIS) {
      const mandato: MandatoTse = { funcao: t.funcao, origem: t.origem, inicio: t.inicioMandato, fim: t.fimMandato, bienio: t.bienio };
      if (t.origem === "Jurista") {
        const w = wiki.get(tituloDe(t.nome));
        ministros.push({
          id: `tse-${slug(t.nome)}`,
          nome: t.nome,
          tribunal: "TSE",
          feminino: /^(Estela|Maria|Ana|Cármen|Carmen|Vera|Daniela|Regina|Isabel)\b/.test(t.nome),
          funcao: t.funcao,
          foto: w?.foto ?? "",
          urlOficial: TSE.urlComposicao,
          wikipedia: w?.titulo,
          tse: mandato,
        });
        continue;
      }
      const origem = ministros.find(
        (m) => m.tribunal === t.origem && [chaveNome(t.perfilOrigem ?? ""), chaveNome(t.nome)].includes(chaveNome(m.nome)),
      );
      ministros.push({
        id: `tse-${slug(t.nome)}`,
        nome: origem?.nome ?? t.perfilOrigem ?? t.nome,
        tribunal: "TSE",
        feminino: origem?.feminino ?? false,
        funcao: t.funcao,
        foto: origem?.foto ?? "",
        urlOficial: TSE.urlComposicao,
        wikipedia: origem?.wikipedia,
        tse: mandato,
        perfilId: origem?.id,
      });
    }

    if (falhas.length === 2) throw new Error("STF e STJ não responderam.");
    return { ministros, falhas, consultadoEm: new Date().toISOString() };
  },
  ["ministros-superiores-v4"],
  { revalidate: UM_DIA },
);

export async function listarMinistros(): Promise<ListaMinistros> {
  return montarLista();
}

export async function buscarMinistro(id: string): Promise<Ministro | null> {
  const { ministros } = await listarMinistros();
  return ministros.find((m) => m.id === id) ?? null;
}

export const NOME_TRIBUNAL: Record<SiglaTribunal, string> = {
  STF: "Supremo Tribunal Federal",
  STJ: "Superior Tribunal de Justiça",
  TSE: "Tribunal Superior Eleitoral",
};

export const cargoMinistro = (m: Pick<Ministro, "feminino" | "tribunal">) =>
  `${m.feminino ? "Ministra" : "Ministro"} do ${m.tribunal}`;

// ------------------------------------------------------------------ Wikipédia (biografia)

export interface BiografiaWikipedia {
  titulo: string;
  url: string;
  foto: string | null;
  resumo: string[];
  secoes: { tipo: "h" | "p"; texto: string }[];
  campos: { rotulo: string; valor: string }[];
}

const ROTULOS_BIO: [string[], string][] = [
  [["nascimento_data", "data_nascimento", "data_de_nascimento", "nascimento"], "Nascimento"],
  [["nascimento_local", "local_nascimento", "local_de_nascimento", "naturalidade"], "Naturalidade"],
  [["alma_mater", "alma mater", "educacao", "formacao"], "Formação"],
  [["profissao", "ocupacao"], "Profissão"],
  [["nomeado_por", "nomeado", "indicado_por", "indicacao", "nomeacao"], "Indicação"],
  [["predecessor", "antecessor"], "Antecessor"],
  [["partido"], "Filiação partidária"],
];

function lerInfoboxPessoa(wikitexto: string) {
  const inicio = wikitexto.search(/\{\{\s*Info\s*\//i);
  const campos = new Map<string, string>();
  if (inicio < 0) return campos;
  const bloco = blocoTemplate(wikitexto, inicio)
    // {{Data de nascimento e idade|1958|2|8}} vem em ano|mês|dia.
    .replace(/\{\{\s*(?:data de nascimento e idade|dnei|birth date and age)\s*\|\s*(\d{4})\s*\|\s*(\d{1,2})\s*\|\s*(\d{1,2})[^}]*\}\}/gi, (_, a, m, d) =>
      `${Number(d)} de ${["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"][Number(m) - 1]} de ${a}`,
    );
  for (const parte of separarCampos(bloco.slice(2, -2)).slice(1)) {
    const igual = parte.indexOf("=");
    if (igual < 0) continue;
    const chave = semAcento(parte.slice(0, igual).trim().toLowerCase());
    const valor = limparWiki(parte.slice(igual + 1));
    if (valor && !campos.has(chave)) campos.set(chave, valor);
  }
  return campos;
}

function lerBiografia(extrato: string) {
  const linhas = extrato.split("\n").map((l) => l.trim());
  const resumo: string[] = [];
  let i = 0;
  for (; i < linhas.length && !/^==/.test(linhas[i]!); i++) if (linhas[i]) resumo.push(linhas[i]!);
  const secoes: BiografiaWikipedia["secoes"] = [];
  let dentro = false;
  let caracteres = 0;
  for (; i < linhas.length && caracteres < 9000; i++) {
    const linha = linhas[i]!;
    const titulo = linha.match(/^(=+)\s*(.*?)\s*=+$/);
    if (titulo) {
      const nivel = titulo[1]!.length;
      if (nivel === 2) {
        // Biografia e carreira; controvérsias e listas de prêmios ficam no artigo original.
        dentro = /^(Biografia|Carreira|Trajetória|Vida|Formação|Início|Atuação|Supremo|Superior|Tribunal|Magistratura|Advocacia|Política)/i.test(titulo[2]!);
        if (dentro) secoes.push({ tipo: "h", texto: titulo[2]! });
        continue;
      }
      if (dentro && titulo[2]) secoes.push({ tipo: "h", texto: titulo[2] });
      continue;
    }
    if (!dentro || !linha) continue;
    secoes.push({ tipo: "p", texto: linha });
    caracteres += linha.length;
  }
  const limpas = secoes.filter((b, k) => b.tipo === "p" || secoes[k + 1]?.tipo === "p");
  return { resumo: resumo.slice(0, 5), secoes: limpas };
}

export const buscarBiografia = unstable_cache(
  async (titulo: string): Promise<BiografiaWikipedia | null> => {
    const conteudo = await wikipedia({
      action: "query",
      prop: "revisions|extracts|pageimages",
      rvprop: "content",
      rvslots: "main",
      explaintext: "1",
      exsectionformat: "wiki",
      piprop: "thumbnail",
      pithumbsize: "400",
      titles: titulo,
    });
    const p = conteudo.query?.pages?.[0] as
      | { title?: string; missing?: boolean; extract?: string; thumbnail?: { source?: string }; revisions?: { slots?: { main?: { content?: string } } }[] }
      | undefined;
    const wikitexto = p?.revisions?.[0]?.slots?.main?.content;
    if (!p?.title || p.missing || !wikitexto) return null;
    // Página de desambiguação ou homônimo que não é do meio jurídico: melhor não mostrar nada.
    if (/\{\{\s*desambigua/i.test(wikitexto)) return null;
    if (!/ministr|magistrad|jurist|juiz|juíza|desembargador|advogad|procurador/i.test((p.extract ?? "").slice(0, 1500))) return null;
    const infobox = lerInfoboxPessoa(wikitexto);
    const campos: BiografiaWikipedia["campos"] = [];
    for (const [chaves, rotulo] of ROTULOS_BIO) {
      const chave = chaves.find((c) => infobox.get(c)) ?? [...infobox.keys()].find((k) => chaves.some((c) => k.startsWith(c) && /\d$/.test(k)));
      if (!chave) continue;
      let valor = infobox.get(chave)!;
      if (valor.length > 200) valor = `${valor.slice(0, 197).replace(/[,\s]+\S*$/, "")}…`;
      campos.push({ rotulo, valor });
    }
    const { resumo, secoes } = lerBiografia(p.extract ?? "");
    return {
      titulo: p.title,
      url: `https://pt.wikipedia.org/wiki/${encodeURIComponent(p.title.replace(/ /g, "_"))}`,
      foto: fotoLocal(p.thumbnail?.source ?? null),
      resumo,
      secoes,
      campos,
    };
  },
  ["wikipedia-ministro-v2"],
  { revalidate: UM_DIA * 7 },
);
