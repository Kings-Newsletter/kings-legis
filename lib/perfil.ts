import "server-only";

import { unstable_cache } from "@/src/compat/cache";

import { COR_PARTIDO } from "./bancadas";
import {
  candidaturaTse,
  contasCampanhaTse,
  emendasDoParlamentar,
  emendasPix,
  frentesDeputado,
  historicoSubsidioAleacMandato,
  historicoSubsidioMandato,
  gabineteCamara,
  gabineteSenado,
  remuneracaoCamara,
  remuneracaoSenado,
  type ContasCampanha,
  type Emendas,
  type EmendasPix,
  type Frentes,
  type Gabinete,
  type Remuneracao,
} from "./perfil-extra";
import type { Parlamentar } from "./parlamentares";
import { buscarEleitos2022, buscarEleitos2026 } from "./tse-snapshot";
import { ELEICAO_2022, ELEICAO_2026, nomeProprio } from "./tse";
import { acharPorNome, chaveSolta } from "./nomes";
import { identificarRedeSocial, normalizarUrlPublica } from "./redes-sociais";
import { fotoLocal } from "@/lib/foto-local";

/**
 * Ficha completa de um político, montada das fontes oficiais:
 * - deputado federal: API de dados abertos da Câmara;
 * - senador: dados abertos do Senado (legislativo e administrativo);
 * - eleitos pelo TSE (governo, assembleias, prefeituras, câmaras municipais): DivulgaCandContas.
 *
 * Cada bloco diz se veio ou não, e por quê. Quando uma fonte não publica ou não responde,
 * a página mostra isso em vez de esconder. Campos pessoais que não interessam ao
 * eleitor (CPF, título, endereço residencial) não são lidos.
 */

const SEIS_HORAS = 60 * 60 * 6;
const UM_DIA = 60 * 60 * 24;
const CAMARA = "https://dadosabertos.camara.leg.br/api/v2";
const SENADO = "https://legis.senado.leg.br/dadosabertos";
const SENADO_ADM = "https://adm.senado.gov.br/adm-dadosabertos/api/v1";
const TSE = "https://divulgacandcontas.tse.jus.br/divulga/rest/v1";

export interface Link {
  rotulo: string;
  href: string;
}

/** Um bloco da ficha: os dados, ou o motivo de não estarem aqui e onde procurar. */
export type Bloco<T> = { ok: true; dados: T } | { ok: false; motivo: string; onde?: Link };

export interface Despesa {
  data: string | null;
  mes: number | null;
  tipo: string;
  fornecedor: string;
  documentoFornecedor: string | null;
  valor: number;
  url: string | null;
}

export interface Despesas {
  ano: number;
  nome: string;
  total: number;
  porMes: number[];
  porTipo: { tipo: string; total: number; n: number }[];
  fornecedores: { nome: string; documento: string | null; total: number; n: number }[];
  itens: Despesa[];
}

export interface Voto {
  data: string;
  descricao: string;
  materia: string | null;
  voto: string;
  resultado: string | null;
  url: string | null;
}

export interface Votacoes {
  periodo: string;
  total: number;
  registrados: number;
  porVoto: { voto: string; n: number; legenda?: string }[];
  itens: Voto[];
  nota: string;
  coberturaParcial?: boolean;
  presencas?: Bloco<Presencas>;
}

export interface Presencas {
  ano: number;
  sessoesPublicadas: number;
  itens: { id: number; data: string; sessao: string; url: string }[];
}

export interface Projeto {
  titulo: string;
  ementa: string;
  data: string | null;
  url: string | null;
}

export interface Projetos {
  total: number | null;
  itens: Projeto[];
  rotulo?: string;
}

export interface Bens {
  total: number;
  itens: { tipo: string; descricao: string; valor: number }[];
  eleicao: number;
}

export interface Eleicao {
  ano: number;
  cargo: string;
  partido: string;
  local: string;
  resultado: string;
}

export interface Perfil {
  id: string;
  fonte: "camara" | "senado" | "tse";
  nome: string;
  nomeCompleto: string | null;
  cargo: string;
  partido: string;
  cor: string;
  uf: string;
  foto: string;
  urlOficial: string | null;
  fatos: { rotulo: string; valor: string }[];
  contatos: { rotulo: string; valor: string; href?: string }[];
  despesas: Bloco<Despesas> | null;
  votacoes: Bloco<Votacoes> | null;
  projetos: Bloco<Projetos> | null;
  bens: Bloco<Bens> | null;
  remuneracao: Bloco<Remuneracao> | null;
  gabinete: Bloco<Gabinete> | null;
  emendas: Bloco<Emendas> | null;
  /** Transferências especiais (emendas Pix) no Transferegov. */
  emendasPix: Bloco<EmendasPix> | null;
  /** Frentes parlamentares (só Câmara). */
  frentes: Bloco<Frentes> | null;
  /** Prestação de contas da campanha no TSE. */
  contas: Bloco<ContasCampanha> | null;
  campanha: { rotulo: string; valor: number }[];
  eleicoes: Eleicao[];
  /** O que um eleitor deveria poder ver e esta ficha ainda não mostra, com onde procurar. */
  faltando: { item: string; porque: string; onde?: Link }[];
  fontes: Link[];
  consultadoEm: string;
}

const CONSTITUICAO_BR = "https://www.planalto.gov.br/ccivil_03/constituicao/constituicao.htm";
const DECRETO_SUBSIDIOS = "https://www2.camara.leg.br/legin/fed/decleg/2022/decretolegislativo-172-21-dezembro-2022-793529-publicacaooriginal-166604-pl.html";
const ALEAC_PADRAO_REMUNERATORIO = "https://app.al.ac.leg.br/gestao-pessoas/padrao-remuneratorio";
const ALEAC_LEI_SUBSIDIO = "https://app.al.ac.leg.br/legisla-e/legislacao/visualizar/9238";
const ALEAC_DESPESAS = "https://app.al.ac.leg.br/financas/despesas/despesas-por-favorecido";
const ALEAC_REGULAMENTACAO_VERBA = "https://app.al.ac.leg.br/verbas-indenizatorias/regulamentacao";
const SAPL_ALEAC = "https://sapl.al.ac.leg.br";

function cargoEstadualOuDistrital(cargo: string) {
  const normalizado = cargo.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  return normalizado.includes("deputado") && (normalizado.includes("estadual") || normalizado.includes("distrital"));
}

function inicioMandatoEstadualEmCurso(
  cargo: string,
  anoEleicao: number,
  resultadoAtual: string,
  anteriores: Eleicao[],
): number | null {
  if (!cargoEstadualOuDistrital(cargo)) return null;
  const normalizar = (valor: string) =>
    valor.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/[^A-Z]+/g, " ").trim();
  const candidaturas = [
    { ano: anoEleicao, cargo, resultado: resultadoAtual },
    ...anteriores,
  ];
  const anoAtual = new Date().getFullYear();
  return (
    candidaturas
      .filter(
        (eleicao) =>
          normalizar(eleicao.cargo) === normalizar(cargo) &&
          eleicao.resultado.toUpperCase().startsWith("ELEITO") &&
          eleicao.ano + 1 <= anoAtual &&
          eleicao.ano + 5 > anoAtual,
      )
      .map((eleicao) => eleicao.ano + 1)
      .sort((a, b) => b - a)[0] ?? null
  );
}

function remuneracaoTse(cargo: string, uf: string, inicioMandato: number | null): Bloco<Remuneracao> {
  const deputadoEstadual = cargoEstadualOuDistrital(cargo);
  const onde = uf === "AC" && deputadoEstadual
    ? { rotulo: "Padrão remuneratório e limite legal (ALEAC)", href: ALEAC_PADRAO_REMUNERATORIO }
    : undefined;
  if (uf === "AC" && deputadoEstadual && inicioMandato !== null) {
    const subsidio = historicoSubsidioAleacMandato(inicioMandato);
    return {
      ok: true,
      dados: {
        subsidio: subsidio.mensalAtual,
        vigencia: subsidio.vigencia,
        base: { rotulo: "Lei Ordinária do Acre nº 4.136/2023, art. 1º", href: ALEAC_LEI_SUBSIDIO },
        historico: subsidio.anos,
        pagoNoMes: null,
        beneficios: [],
        recursos: [],
        anoRecursos: null,
        nota:
          "Subsídio bruto mensal fixado em lei, com valores por vigência. Não localizamos um contracheque individual neste perfil; estes valores não comprovam o líquido efetivamente recebido.",
      },
    };
  }
  if (deputadoEstadual && inicioMandato !== null) {
    const estimativa = historicoSubsidioMandato(inicioMandato, 0.75);
    if (estimativa.anos.length) {
      return {
        ok: true,
        dados: {
          subsidio: estimativa.mensalAtual,
          vigencia: estimativa.vigencia,
          base: { rotulo: "Constituição Federal, art. 27, § 2º (teto de 75%)", href: CONSTITUICAO_BR },
          estimativa: "Teto legal estimado, não é o valor individual efetivamente recebido.",
          historico: estimativa.anos,
          pagoNoMes: null,
          beneficios: [],
          recursos: [],
          anoRecursos: null,
          nota:
            "Estimativa do limite constitucional mensal (75% do subsídio federal) por ano do mandato, não uma folha de pagamento individual. O valor efetivamente pago depende do portal de transparência da Assembleia, que ainda não coletamos.",
        },
      };
    }
  }
  return {
    ok: false,
    motivo: deputadoEstadual
      ? "Não há histórico de remuneração deste mandato disponível. O TSE informa a eleição, não o pagamento individual."
      : "O TSE não publica a remuneração individual do cargo; ela depende da transparência da casa ou do município.",
    ...(onde ? { onde } : {}),
  };
}

function despesasTse(cargo: string, uf: string): Bloco<Despesas> {
  const deputadoEstadual = cargoEstadualOuDistrital(cargo);
  const fonteAleac = uf === "AC" && deputadoEstadual;
  return {
    ok: false,
    motivo: fonteAleac
      ? "A Resolução nº 132/2018 regulamenta reembolsos parlamentares, mas não localizamos no portal consultado uma série pública que atribua despesas a cada deputado. A busca por favorecido não identifica gastos de gabinete; indisponível não significa gasto zero."
      : "Não foi identificada uma fonte oficial com as despesas individuais do mandato (gabinete, verbas e reembolsos) para este cargo. Indisponível não significa gasto zero.",
    ...(fonteAleac ? { onde: { rotulo: "Despesas no portal oficial da ALEAC", href: ALEAC_DESPESAS } } : {}),
  };
}

interface SaplPagina<T> {
  pagination: { total_entries: number; total_pages: number };
  results: T[];
}

interface SaplAutor {
  id: number;
  nome: string;
  autor_related: { value: number; text: string };
}

interface SaplMateria {
  __str__: string;
  ementa: string;
  data_apresentacao: string | null;
  link_detail_backend: string;
  autores: number[];
}

interface SaplVoto {
  __str__: string;
  voto: string;
  data_hora: string;
  parlamentar: number;
}

interface SaplSessao {
  id: number;
  __str__: string;
  data_inicio: string;
}

interface SaplPresenca {
  sessao_plenaria: number;
  parlamentar: number;
}

/** Assembleias que publicam o SAPL (Interlegis) com a API aberta. */
interface CasaSapl {
  sigla: string;
  nome: string;
  base: string;
  fuso: string;
}

const ASSEMBLEIAS_SAPL: Record<string, CasaSapl> = {
  AC: { sigla: "ALEAC", nome: "Assembleia Legislativa do Acre", base: SAPL_ALEAC, fuso: "America/Rio_Branco" },
  AL: { sigla: "ALE-AL", nome: "Assembleia Legislativa de Alagoas", base: "https://sapl.al.al.leg.br", fuso: "America/Maceio" },
  AM: { sigla: "ALEAM", nome: "Assembleia Legislativa do Amazonas", base: "https://sapl.al.am.leg.br", fuso: "America/Manaus" },
  MT: { sigla: "ALMT", nome: "Assembleia Legislativa de Mato Grosso", base: "https://sapl.al.mt.leg.br", fuso: "America/Cuiaba" },
  PB: { sigla: "ALPB", nome: "Assembleia Legislativa da Paraíba", base: "https://sapl.al.pb.leg.br", fuso: "America/Fortaleza" },
  PI: { sigla: "ALEPI", nome: "Assembleia Legislativa do Piauí", base: "https://sapl.al.pi.leg.br", fuso: "America/Fortaleza" },
  RO: { sigla: "ALE-RO", nome: "Assembleia Legislativa de Rondônia", base: "https://sapl.al.ro.leg.br", fuso: "America/Porto_Velho" },
  RR: { sigla: "ALE-RR", nome: "Assembleia Legislativa de Roraima", base: "https://sapl.al.rr.leg.br", fuso: "America/Boa_Vista" },
  TO: { sigla: "ALETO", nome: "Assembleia Legislativa do Tocantins", base: "https://sapl.al.to.leg.br", fuso: "America/Araguaina" },
};

/** A Assembleia com SAPL aberto onde este cargo atua, se houver. */
function casaSapl(cargo: string, uf: string): CasaSapl | null {
  return cargoEstadualOuDistrital(cargo) ? ASSEMBLEIAS_SAPL[uf] ?? null : null;
}

function fonteSapl(casa: CasaSapl): Link {
  return { rotulo: `SAPL da ${casa.nome}`, href: `${casa.base}/` };
}

function normalizarNome(valor: string) {
  return valor.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim();
}

/**
 * Autor do SAPL pelo nome do TSE. A busca do SAPL é por trecho exato, então um acento ou
 * uma letra trocada não acha nada: tenta o nome inteiro e, sem resultado parecido, busca
 * pelo primeiro e pelo último nome e compara com tolerância a erro de digitação.
 */
async function buscarAutorSapl(casa: CasaSapl, nome: string) {
  const palavras = chaveSolta(nome).split(" ").filter((p) => p.length > 2);
  const termos = [...new Set([nome, palavras.at(-1), palavras[0]].filter((t): t is string => !!t))];
  const vistos = new Map<number, SaplAutor>();
  for (const termo of termos) {
    const busca = new URLSearchParams({ nome__icontains: termo, page_size: "100" });
    const autores = await obter<SaplPagina<SaplAutor>>(`${casa.base}/api/base/autor/?${busca.toString()}`).catch(() => null);
    for (const a of autores?.dados.results ?? []) vistos.set(a.id, a);
    const achado = acharPorNome([...vistos.values()], nome, (a) => [a.nome, a.autor_related?.text ?? a.nome]);
    if (achado) return achado;
  }
  return null;
}

async function obterTodasPaginasSapl<T>(url: string): Promise<T[]> {
  const primeiraUrl = new URL(url);
  primeiraUrl.searchParams.set("page_size", "100");
  primeiraUrl.searchParams.set("page", "1");
  const primeira = await obter<SaplPagina<T>>(primeiraUrl.toString());
  const { total_entries: totalEntradas, total_pages: totalPaginas } = primeira.dados.pagination;
  if (!Number.isInteger(totalEntradas) || totalEntradas < 0 || !Array.isArray(primeira.dados.results)) {
    throw new Error("A API SAPL retornou metadados de paginação inválidos.");
  }
  if (totalEntradas === 0) return primeira.dados.results;
  if (!Number.isInteger(totalPaginas) || totalPaginas < 1) {
    throw new Error("A API SAPL não informou o total de páginas.");
  }
  const demaisPaginas = await Promise.all(
    Array.from({ length: Math.max(0, totalPaginas - 1) }, async (_, indice) => {
      const paginaUrl = new URL(primeiraUrl);
      paginaUrl.searchParams.set("page", String(indice + 2));
      const pagina = await obter<SaplPagina<T>>(paginaUrl.toString());
      return pagina.dados.results;
    }),
  );
  const resultados = [...primeira.dados.results, ...demaisPaginas.flat()];
  if (resultados.length !== totalEntradas) {
    throw new Error("A API SAPL retornou uma quantidade de registros diferente do total informado.");
  }
  return resultados;
}

async function projetosSapl(
  cargo: string,
  uf: string,
  nome: string,
  inicioMandato: number | null,
): Promise<Bloco<Projetos> | null> {
  const casa = casaSapl(cargo, uf);
  if (!casa) return null;
  const fonte = fonteSapl(casa);
  if (inicioMandato === null) {
    return { ok: false, motivo: "Não foi possível delimitar o mandato atual para consultar as matérias no SAPL.", onde: fonte };
  }

  try {
    const autor = await buscarAutorSapl(casa, nome);
    if (!autor) {
      return { ok: false, motivo: "O SAPL não retornou um autor com nome correspondente para este deputado.", onde: fonte };
    }

    const hojeIso = new Date().toISOString().slice(0, 10);
    const buscaMaterias = new URLSearchParams({
      autores: String(autor.id),
      data_apresentacao__gte: `${inicioMandato}-02-01`,
      data_apresentacao__lte: hojeIso,
      page_size: "20",
    });
    const materias = await obter<SaplPagina<SaplMateria>>(
      `${casa.base}/api/materia/materialegislativa/?${buscaMaterias.toString()}`,
    );
    if (materias.dados.results.some((materia) => !materia.autores.includes(autor.id))) {
      throw new Error("A API SAPL retornou matérias que não correspondem ao autor consultado.");
    }

    return {
      ok: true,
      dados: {
        total: materias.dados.pagination.total_entries,
        rotulo: "Matérias e proposições de autoria",
        itens: materias.dados.results.map((materia) => ({
          titulo: materia.__str__,
          ementa: materia.ementa,
          data: dataBr(materia.data_apresentacao),
          url: `${casa.base}${materia.link_detail_backend}`,
        })),
      },
    };
  } catch (erro) {
    console.error(`[perfil] Falha ao consultar matérias no SAPL da ${casa.sigla} para ${nome}.`, erro);
    return { ok: false, motivo: `A API oficial do SAPL da ${casa.sigla} não respondeu; as matérias deste mandato não foram carregadas.`, onde: fonte };
  }
}

async function presencasSapl(casa: CasaSapl, parlamentar: number): Promise<Bloco<Presencas>> {
  const fonte = fonteSapl(casa);
  const ano = new Date().getFullYear();
  const hojeIso = new Intl.DateTimeFormat("sv-SE", {
    timeZone: casa.fuso,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  try {
    const buscaSessoes = new URLSearchParams({
      data_inicio__gte: `${ano}-01-01`,
      data_inicio__lte: hojeIso,
    });
    const sessoes = await obterTodasPaginasSapl<SaplSessao>(
      `${casa.base}/api/sessao/sessaoplenaria/?${buscaSessoes.toString()}`,
    );
    if (
      sessoes.some(
        (sessao) =>
          !Number.isInteger(sessao.id) ||
          !sessao.__str__ ||
          !sessao.data_inicio ||
          sessao.data_inicio < `${ano}-01-01` ||
          sessao.data_inicio > hojeIso,
      )
    ) {
      throw new Error("A API SAPL retornou sessões fora do período consultado.");
    }

    if (!sessoes.length) {
      return { ok: true, dados: { ano, sessoesPublicadas: 0, itens: [] } };
    }

    const idsSessoes = new Set(sessoes.map((sessao) => sessao.id));
    const buscaPresencas = new URLSearchParams({
      parlamentar: String(parlamentar),
      sessao_plenaria__in: [...idsSessoes].join(","),
    });
    const presencas = await obterTodasPaginasSapl<SaplPresenca>(
      `${casa.base}/api/sessao/sessaoplenariapresenca/?${buscaPresencas.toString()}`,
    );
    if (
      presencas.some(
        (presenca) =>
          !Number.isInteger(presenca.sessao_plenaria) ||
          !Number.isInteger(presenca.parlamentar) ||
          presenca.parlamentar !== parlamentar || !idsSessoes.has(presenca.sessao_plenaria),
      )
    ) {
      throw new Error("A API SAPL retornou presenças fora do parlamentar ou das sessões consultadas.");
    }

    const sessoesComPresenca = new Set(presencas.map((presenca) => presenca.sessao_plenaria));
    return {
      ok: true,
      dados: {
        ano,
        sessoesPublicadas: sessoes.length,
        itens: sessoes
          .filter((sessao) => sessoesComPresenca.has(sessao.id))
          .sort((a, b) => b.data_inicio.localeCompare(a.data_inicio))
          .map((sessao) => ({
            id: sessao.id,
            data: sessao.data_inicio,
            sessao: sessao.__str__,
            url: `${casa.base}/sessao/${sessao.id}/presenca`,
          })),
      },
    };
  } catch (erro) {
    console.error(`[perfil] Falha ao consultar presenças no SAPL da ${casa.sigla} para o parlamentar ${parlamentar}.`, erro);
    return {
      ok: false,
      motivo: `A API oficial do SAPL da ${casa.sigla} não respondeu; os registros de presença não foram carregados.`,
      onde: fonte,
    };
  }
}

async function votacoesSapl(
  cargo: string,
  uf: string,
  nome: string,
  inicioMandato: number | null,
): Promise<Bloco<Votacoes> | null> {
  const casa = casaSapl(cargo, uf);
  if (!casa) return null;
  const fonte = fonteSapl(casa);
  if (inicioMandato === null) {
    return { ok: false, motivo: "Não foi possível delimitar o mandato atual para consultar os votos no SAPL.", onde: fonte };
  }

  try {
    const autor = await buscarAutorSapl(casa, nome);
    if (!autor) {
      return { ok: false, motivo: "O SAPL não retornou um autor com nome correspondente para este deputado.", onde: fonte };
    }

    const anoAtual = new Date().getFullYear();
    const buscaVotos = new URLSearchParams({
      parlamentar: String(autor.autor_related.value),
      data_hora__year__gte: String(inicioMandato),
      data_hora__year__lte: String(anoAtual),
      page_size: "100",
    });
    const votos = await obter<SaplPagina<SaplVoto>>(
      `${casa.base}/api/sessao/votoparlamentar/?${buscaVotos.toString()}`,
    );
    if (votos.dados.results.some((voto) => voto.parlamentar !== autor.autor_related.value)) {
      throw new Error("A API SAPL retornou votos que não correspondem ao parlamentar consultado.");
    }

    const contagem = new Map<string, number>();
    for (const voto of votos.dados.results) contagem.set(voto.voto, (contagem.get(voto.voto) ?? 0) + 1);
    const datas = votos.dados.results.map((voto) => voto.data_hora.slice(0, 10)).sort();
    const total = votos.dados.pagination.total_entries;
    const quantidadeExibida = votos.dados.results.length;
    const periodo = datas.length ? `${dataBr(datas[0])} a ${dataBr(datas[datas.length - 1])}` : `${inicioMandato}–${anoAtual}`;
    const presencas = await presencasSapl(casa, autor.autor_related.value);

    return {
      ok: true,
      dados: {
        periodo,
        total,
        registrados: quantidadeExibida,
        porVoto: [...contagem].map(([voto, n]) => ({ voto, n })),
        itens: votos.dados.results.map((voto) => ({
          data: voto.data_hora,
          descricao: voto.__str__.replace(/^Votação: /, "").replace(/ - Votação: .* - Parlamentar: .*$/, ""),
          materia: null,
          voto: voto.voto,
          resultado: voto.__str__.match(/ - Votação: (.+?) - Parlamentar:/)?.[1] ?? null,
          url: null,
        })),
        nota:
          "O SAPL publica apenas os lançamentos nominais individuais. Esta lista não contém todas as votações da Assembleia, portanto não permite calcular taxa de participação ou inferir ausência a partir de um voto não listado.",
        coberturaParcial: true,
        presencas,
      },
    };
  } catch (erro) {
    console.error(`[perfil] Falha ao consultar votações no SAPL da ${casa.sigla} para ${nome}.`, erro);
    return { ok: false, motivo: `A API oficial do SAPL da ${casa.sigla} não respondeu; as votações nominais não foram carregadas.`, onde: fonte };
  }
}

export function perfilBasicoTse(
  pessoa: Parlamentar,
  motivo = "A ficha detalhada do TSE não respondeu; os dados adicionais desta candidatura não foram carregados.",
): Perfil {
  const ficha = pessoa.url || null;
  const ano = pessoa.anoEleicao;
  const mandato =
    pessoa.anoInicioMandato !== undefined && pessoa.anoFimMandato !== undefined
      ? `${pessoa.anoInicioMandato}–${pessoa.anoFimMandato}`
      : null;
  const inicioMandatoAtual =
    pessoa.anoInicioMandato !== undefined &&
    pessoa.anoFimMandato !== undefined &&
    pessoa.anoInicioMandato <= new Date().getFullYear() &&
    pessoa.anoFimMandato > new Date().getFullYear()
      ? pessoa.anoInicioMandato
      : null;
  const dataset = ano ? `https://dadosabertos.tse.jus.br/dataset/candidatos-${ano}` : null;
  return {
    id: pessoa.id,
    fonte: "tse",
    nome: pessoa.nome,
    nomeCompleto: null,
    cargo: pessoa.cargo,
    partido: pessoa.partido,
    cor: COR_PARTIDO[pessoa.partido] ?? "#9aa5b1",
    uf: pessoa.uf,
    foto: fotoLocal(pessoa.foto),
    urlOficial: ficha,
    fatos: [
      ...(ano !== undefined ? [{ rotulo: "Eleição", valor: `${ano} · eleito` }] : []),
      ...(mandato ? [{ rotulo: "Mandato", valor: mandato }] : []),
    ],
    contatos: [],
    despesas: despesasTse(pessoa.cargo, pessoa.uf),
    votacoes: null,
    projetos: null,
    bens: {
      ok: false,
      motivo,
      ...(ficha ? { onde: { rotulo: "Ficha da candidatura no TSE", href: ficha } } : {}),
    },
    remuneracao: remuneracaoTse(pessoa.cargo, pessoa.uf, inicioMandatoAtual),
    gabinete: null,
    emendas: null,
    emendasPix: null,
    frentes: null,
    contas: null,
    campanha: [],
    eleicoes:
      ano !== undefined
        ? [{ ano, cargo: pessoa.cargo, partido: pessoa.partido, local: pessoa.uf, resultado: "Eleito" }]
        : [],
    faltando: [
      {
        item: "Dados adicionais da candidatura",
        porque: motivo,
        ...(ficha ? { onde: { rotulo: "Ficha da candidatura no TSE", href: ficha } } : {}),
      },
    ],
    fontes: [
      ...(ficha ? [{ rotulo: "Ficha da candidatura no TSE", href: ficha }] : []),
      ...(dataset ? [{ rotulo: `Dados abertos de candidatos do TSE (${ano})`, href: dataset }] : []),
    ],
    consultadoEm: hoje(),
  };
}

// ------------------------------------------------------------------ util

async function obter<T>(url: string, revalidate = SEIS_HORAS, espera = 20000): Promise<{ dados: T; headers: Headers }> {
  const r = await fetch(url, {
    headers: { Accept: "application/json" },
    cacheTtl: revalidate,
    signal: AbortSignal.timeout(espera),
  });
  if (!r.ok) throw new Error(`${new URL(url).host} respondeu ${r.status}`);
  return { dados: (await r.json()) as T, headers: r.headers };
}

function lista<T>(v: T | T[] | undefined | null): T[] {
  return v == null ? [] : Array.isArray(v) ? v : [v];
}

function dataBr(iso: string | null | undefined) {
  if (!iso) return null;
  const [a, m, d] = iso.slice(0, 10).split("-");
  return a && m && d ? `${d}/${m}/${a}` : iso;
}

const hoje = () =>
  new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeZone: "America/Sao_Paulo" }).format(new Date());

function resumirDespesas(ano: number, nome: string, itens: Despesa[]): Despesas {
  const porMes = Array.from({ length: 12 }, () => 0);
  const tipos = new Map<string, { total: number; n: number }>();
  const forn = new Map<string, { nome: string; documento: string | null; total: number; n: number }>();
  for (const d of itens) {
    if (d.mes && d.mes >= 1 && d.mes <= 12) porMes[d.mes - 1]! += d.valor;
    const t = tipos.get(d.tipo) ?? { total: 0, n: 0 };
    t.total += d.valor;
    t.n++;
    tipos.set(d.tipo, t);
    const chave = d.documentoFornecedor || d.fornecedor;
    const f = forn.get(chave) ?? { nome: d.fornecedor, documento: d.documentoFornecedor, total: 0, n: 0 };
    f.total += d.valor;
    f.n++;
    forn.set(chave, f);
  }
  return {
    ano,
    nome,
    total: itens.reduce((t, d) => t + d.valor, 0),
    porMes,
    porTipo: [...tipos.entries()].map(([tipo, v]) => ({ tipo, ...v })).sort((a, b) => b.total - a.total),
    fornecedores: [...forn.values()].sort((a, b) => b.total - a.total).slice(0, 10),
    itens: [...itens].sort((a, b) => (b.data ?? "").localeCompare(a.data ?? "") || b.valor - a.valor),
  };
}

// ---------------------------------------------------------------- Câmara

interface DeputadoDetalhe {
  nomeCivil: string;
  escolaridade: string | null;
  dataNascimento: string | null;
  municipioNascimento: string | null;
  ufNascimento: string | null;
  urlWebsite: string | null;
  redeSocial: string[];
  ultimoStatus: {
    nome: string;
    nomeEleitoral: string;
    siglaPartido: string;
    siglaUf: string;
    urlFoto: string;
    email: string | null;
    situacao: string | null;
    condicaoEleitoral: string | null;
    gabinete: { nome: string | null; predio: string | null; sala: string | null; andar: string | null; telefone: string | null; email: string | null };
  };
}

interface DespesaCamara {
  ano: number;
  mes: number;
  tipoDespesa: string;
  dataDocumento: string | null;
  nomeFornecedor: string;
  cnpjCpfFornecedor: string | null;
  valorDocumento: number;
  valorGlosa: number;
  valorLiquido: number;
  urlDocumento: string | null;
}

/** Anos em que a API de despesas falhou, por deputado: não tentar de novo antes do prazo. */
const despesaFalhou = new Map<string, number>();

async function despesasCamara(id: string): Promise<Bloco<Despesas>> {
  const onde = { rotulo: "Gastos na página oficial do deputado", href: `https://www.camara.leg.br/deputados/${id}` };
  const anoAtual = new Date().getFullYear();
  try {
    for (const ano of [anoAtual, anoAtual - 1]) {
      // Para quem deixou o mandato, a Câmara às vezes responde 504 no ano sem gastos.
      // Esse ano conta como vazio (e fica lembrado por uma hora) e a busca segue para o anterior.
      const chaveFalha = `${id}-${ano}`;
      if ((despesaFalhou.get(chaveFalha) ?? 0) > Date.now()) continue;
      const itens: Despesa[] = [];
      for (let pagina = 1; pagina <= 20; pagina++) {
        let dados: { dados: DespesaCamara[] };
        try {
          ({ dados } = await obter<{ dados: DespesaCamara[] }>(
            `${CAMARA}/deputados/${id}/despesas?ano=${ano}&itens=100&pagina=${pagina}&ordem=DESC&ordenarPor=dataDocumento`,
            SEIS_HORAS,
            pagina === 1 ? 8000 : 20000,
          ));
        } catch (e) {
          if (pagina > 1) throw e;
          despesaFalhou.set(chaveFalha, Date.now() + 60 * 60 * 1000);
          break;
        }
        itens.push(
          ...dados.dados.map((d) => ({
            data: d.dataDocumento?.slice(0, 10) ?? null,
            mes: d.mes,
            tipo: d.tipoDespesa,
            fornecedor: d.nomeFornecedor,
            documentoFornecedor: d.cnpjCpfFornecedor || null,
            // Valor reembolsado = valor do documento menos o que a Câmara glosou. Não usamos
            // valorLiquido, que a API passou a publicar com o sinal trocado.
            valor: Math.round(((d.valorDocumento ?? 0) - (d.valorGlosa ?? 0)) * 100) / 100,
            url: d.urlDocumento ? d.urlDocumento.replace(/^http:/, "https:") : null,
          })),
        );
        if (dados.dados.length < 100) break;
      }
      if (itens.length) return { ok: true, dados: resumirDespesas(ano, "Cota parlamentar (CEAP)", itens) };
    }
    return {
      ok: false,
      motivo: `A API de dados abertos da Câmara não devolveu nenhuma despesa da cota parlamentar deste deputado em ${anoAtual} nem em ${anoAtual - 1} (consulta em ${hoje()}). Os gastos deveriam estar lá: a Câmara é obrigada a publicá-los.`,
      onde,
    };
  } catch (e) {
    return { ok: false, motivo: `A API da Câmara não respondeu (${String(e)}).`, onde };
  }
}

interface VotacaoCamara {
  id: string;
  data: string;
  descricao: string;
  aprovacao: number | null;
}

interface VotoCamara {
  tipoVoto: string;
  deputado_: { id: number };
}

/** Últimas votações nominais do Plenário, com os votos: a mesma lista para todos os deputados. */
/**
 * Últimas 30 votações nominais do Plenário. A lista da Câmara mistura votações simbólicas
 * (sem voto por deputado) com as nominais; só as nominais trazem "Sim: N" na descrição.
 * Filtrar antes evita pedir votos que não existem: antes, de 36 pedidos só ~12 tinham votos.
 */
async function votacoesPlenario(): Promise<{ votacao: VotacaoCamara; votos: VotoCamara[] }[]> {
  const nominais: VotacaoCamara[] = [];
  for (let pagina = 1; pagina <= 5 && nominais.length < 30; pagina++) {
    const { dados } = await obter<{ dados: VotacaoCamara[] }>(
      `${CAMARA}/votacoes?idOrgao=180&ordem=DESC&ordenarPor=dataHoraRegistro&itens=100&pagina=${pagina}`,
    );
    nominais.push(...dados.dados.filter((v) => /Sim:?\s*\d/i.test(v.descricao ?? "")));
    if (dados.dados.length < 100) break;
  }
  const alvo = nominais.slice(0, 30);
  const comVotos: { votacao: VotacaoCamara; votos: VotoCamara[] }[] = [];
  for (let i = 0; i < alvo.length; i += 10) {
    const lote = alvo.slice(i, i + 10);
    const res = await Promise.all(
      lote.map((v) =>
        obter<{ dados: VotoCamara[] }>(`${CAMARA}/votacoes/${v.id}/votos`, UM_DIA)
          .then((r) => r.dados.dados)
          .catch(() => []),
      ),
    );
    lote.forEach((v, j) => {
      if (res[j]?.length) comVotos.push({ votacao: v, votos: res[j]! });
    });
  }
  return comVotos;
}

async function votacoesCamara(id: string): Promise<Bloco<Votacoes>> {
  const onde = { rotulo: "Votações na página oficial do deputado", href: `https://www.camara.leg.br/deputados/${id}` };
  try {
    const todas = await votacoesPlenario();
    if (!todas.length)
      return {
        ok: false,
        motivo: `A API de dados abertos da Câmara não está devolvendo os votos individuais das votações recentes do Plenário: as 30 votações nominais mais recentes vieram sem nenhum voto (consulta em ${hoje()}). Sem isso não dá para calcular presença nem mostrar como o deputado votou.`,
        onde,
      };
    const itens: Voto[] = todas.map(({ votacao, votos }) => {
      const v = votos.find((x) => String(x.deputado_?.id) === id);
      return {
        data: votacao.data,
        descricao: votacao.descricao,
        materia: null,
        voto: v?.tipoVoto ?? "Sem voto registrado",
        resultado: votacao.aprovacao === 1 ? "Aprovado" : votacao.aprovacao === 0 ? "Rejeitado" : null,
        url: null,
      };
    });
    const conta = new Map<string, number>();
    for (const v of itens) conta.set(v.voto, (conta.get(v.voto) ?? 0) + 1);
    const registrados = itens.filter((v) => v.voto !== "Sem voto registrado").length;
    const datas = itens.map((v) => v.data).sort();
    return {
      ok: true,
      dados: {
        periodo: `${dataBr(datas[0])} a ${dataBr(datas[datas.length - 1])}`,
        total: itens.length,
        registrados,
        porVoto: [...conta.entries()].map(([voto, n]) => ({ voto, n })).sort((a, b) => b.n - a.n),
        itens,
        nota:
          "Últimas votações nominais do Plenário. A Câmara lista só quem votou: sem voto registrado pode ser falta, licença, missão oficial ou estar presidindo a sessão, e a API não diz qual.",
      },
    };
  } catch (e) {
    return { ok: false, motivo: `A API da Câmara não respondeu (${String(e)}).`, onde };
  }
}

interface ProposicaoCamara {
  id: number;
  siglaTipo: string;
  numero: number;
  ano: number;
  ementa: string;
  dataApresentacao: string | null;
}

async function projetosCamara(id: string): Promise<Bloco<Projetos>> {
  const onde = { rotulo: "Projetos na página oficial do deputado", href: `https://www.camara.leg.br/deputados/${id}` };
  try {
    const { dados, headers } = await obter<{ dados: ProposicaoCamara[] }>(
      `${CAMARA}/proposicoes?idDeputadoAutor=${id}&ordem=DESC&ordenarPor=id&itens=20`,
    );
    const total = Number(headers.get("x-total-count"));
    return {
      ok: true,
      dados: {
        total: Number.isFinite(total) && total > 0 ? total : null,
        itens: dados.dados.map((p) => ({
          titulo: `${p.siglaTipo} ${p.numero}/${p.ano || (p.dataApresentacao ?? "").slice(0, 4)}`,
          ementa: p.ementa,
          data: dataBr(p.dataApresentacao),
          url: `https://www.camara.leg.br/proposicoesWeb/fichadetramitacao?idProposicao=${p.id}`,
        })),
      },
    };
  } catch (e) {
    return { ok: false, motivo: `A API da Câmara não respondeu (${String(e)}).`, onde };
  }
}

async function perfilCamara(id: string, chave: string): Promise<Perfil | null> {
  let d: DeputadoDetalhe;
  try {
    d = (await obter<{ dados: DeputadoDetalhe }>(`${CAMARA}/deputados/${id}`, UM_DIA)).dados.dados;
  } catch {
    return null;
  }
  const s = d.ultimoStatus;
  const g = s.gabinete ?? {};
  const [despesas, votacoes, projetos, gabinete, emendas, remuneracao, tse, pix, frentes] = await Promise.all([
    despesasCamara(id),
    votacoesCamara(id),
    projetosCamara(id),
    gabineteCamara(id),
    emendasDoParlamentar(s.nomeEleitoral || s.nome),
    remuneracaoCamara(id),
    doTse({ uf: s.siglaUf, cargo: 6, nomeCompleto: d.nomeCivil, nomeUrna: s.nomeEleitoral || s.nome, anos: [2026, 2022] }),
    emendasPix(s.nomeEleitoral || s.nome),
    frentesDeputado(id),
  ]);
  const pagina = `https://www.camara.leg.br/deputados/${id}`;
  return {
    id: chave,
    fonte: "camara",
    nome: s.nomeEleitoral || s.nome,
    nomeCompleto: d.nomeCivil ? nomeProprio(d.nomeCivil) : null,
    cargo: "Deputado(a) federal",
    partido: s.siglaPartido,
    cor: COR_PARTIDO[s.siglaPartido] ?? "#9aa5b1",
    uf: s.siglaUf,
    foto: fotoLocal(s.urlFoto),
    urlOficial: pagina,
    fatos: [
      d.dataNascimento && { rotulo: "Nascimento", valor: `${dataBr(d.dataNascimento)}${d.municipioNascimento ? `, ${d.municipioNascimento}${d.ufNascimento ? ` (${d.ufNascimento})` : ""}` : ""}` },
      d.escolaridade && { rotulo: "Escolaridade", valor: d.escolaridade },
      s.situacao && { rotulo: "Situação", valor: s.situacao },
      s.condicaoEleitoral && { rotulo: "Condição", valor: s.condicaoEleitoral },
      (g.predio || g.sala) && { rotulo: "Gabinete", valor: `Anexo ${g.predio ?? "—"}, sala ${g.sala ?? "—"}${g.andar ? `, ${g.andar}º andar` : ""}` },
    ].filter((x): x is { rotulo: string; valor: string } => Boolean(x)),
    contatos: [
      (g.email || s.email) && { rotulo: "E-mail", valor: (g.email || s.email)!, href: `mailto:${g.email || s.email}` },
      g.telefone && { rotulo: "Telefone", valor: `(61) ${g.telefone}`, href: `tel:+5561${g.telefone.replace(/\D/g, "")}` },
      d.urlWebsite && { rotulo: "Site", valor: d.urlWebsite, href: d.urlWebsite },
      ...lista(d.redeSocial).map((r) => ({ rotulo: "Rede social", valor: r.replace(/^https?:\/\/(www\.)?/, ""), href: r })),
    ].filter((x): x is { rotulo: string; valor: string; href: string } => Boolean(x)),
    despesas,
    votacoes,
    projetos,
    bens: tse.bens,
    remuneracao,
    gabinete,
    emendas,
    emendasPix: pix,
    frentes,
    contas: tse.contas,
    campanha: tse.campanha,
    eleicoes: tse.eleicoes,
    faltando: [
      !(remuneracao.ok && remuneracao.dados.pagoNoMes) && {
        item: "Descontos no salário deste deputado (faltas, imposto)",
        porque: "A página oficial de remuneração do deputado não respondeu agora.",
        onde: { rotulo: "Remuneração na página do deputado", href: `${pagina}/remuneracao` },
      },
      !(remuneracao.ok && remuneracao.dados.beneficios.length) && {
        item: "Auxílio-moradia ou apartamento funcional",
        porque: "A página oficial do deputado não respondeu agora.",
        onde: { rotulo: "Página oficial do deputado", href: pagina },
      },
      !(gabinete.ok && gabinete.dados.pessoas.some((g) => g.liquido != null)) && {
        item: "Quanto cada secretário parlamentar recebe",
        porque: "A página de pessoal de gabinete não respondeu agora; a ficha mostra só o nível de cada um.",
        onde: { rotulo: "Pessoal de gabinete na página do deputado", href: `${pagina}/pessoal-gabinete` },
      },
    ].filter((f): f is { item: string; porque: string; onde: Link } => Boolean(f)),
    fontes: [
      { rotulo: "Câmara dos Deputados: dados abertos", href: "https://dadosabertos.camara.leg.br/" },
      { rotulo: "Tabelas de remuneração da Câmara", href: "https://www2.camara.leg.br/transparencia/recursos-humanos/remuneracao/tabelas-de-remuneracao" },
      { rotulo: "Página oficial do deputado", href: pagina },
    ],
    consultadoEm: hoje(),
  };
}

/**
 * Bens declarados, limites de campanha e eleições anteriores de um parlamentar, a partir
 * da candidatura no TSE (a mesma ficha usada para os eleitos estaduais e municipais).
 */
async function doTse(
  busca: Parameters<typeof candidaturaTse>[0],
): Promise<Pick<Perfil, "bens" | "campanha" | "eleicoes" | "contas"> & { ficha: string | null }> {
  const c = await candidaturaTse(busca).catch(() => null);
  const t = c ? await perfilTse(String(c.ano), c.eleicao, busca.uf, String(c.id), "tse").catch(() => null) : null;
  if (!c || !t) {
    return {
      bens: {
        ok: false,
        motivo: "Não achamos a candidatura no TSE pelo nome civil (pode ter mudado de nome ou de estado).",
        onde: { rotulo: "DivulgaCandContas (TSE)", href: "https://divulgacandcontas.tse.jus.br/" },
      },
      campanha: [],
      eleicoes: [],
      contas: null,
      ficha: null,
    };
  }
  return { bens: t.bens, campanha: t.campanha, eleicoes: t.eleicoes, contas: t.contas, ficha: t.urlOficial };
}

// ---------------------------------------------------------------- Senado

interface SenadorDetalhe {
  DetalheParlamentar: {
    Parlamentar: {
      IdentificacaoParlamentar: {
        NomeParlamentar: string;
        NomeCompletoParlamentar?: string;
        SiglaPartidoParlamentar?: string;
        UfParlamentar: string;
        UrlFotoParlamentar: string;
        UrlPaginaParlamentar?: string;
        EmailParlamentar?: string;
      };
      DadosBasicosParlamentar?: {
        DataNascimento?: string;
        Naturalidade?: string;
        UfNaturalidade?: string;
        EnderecoParlamentar?: string;
      };
      Telefones?: { Telefone: { NumeroTelefone: string } | { NumeroTelefone: string }[] };
    };
  };
}

interface VotacaoSenado {
  SessaoPlenaria?: { DataSessao?: string };
  Materia?: { DescricaoIdentificacao?: string; Ementa?: string; Codigo?: string };
  DescricaoVotacao?: string;
  DescricaoResultado?: string;
  SiglaDescricaoVoto?: string;
}

/** Siglas que o Senado usa no lugar do voto. */
const LEGENDA_SENADO: Record<string, string> = {
  Sim: "votou sim",
  Não: "votou não",
  Abstenção: "absteve-se",
  Votou: "votou (votação secreta)",
  "P-NRV": "presente, não registrou voto",
  NCom: "não compareceu",
  AP: "em atividade parlamentar",
  LS: "licença saúde",
  LP: "licença particular",
  LAP: "licença atividade parlamentar",
  MIS: "em missão oficial",
  "Presidente (art. 51 RISF)": "presidindo a sessão",
  "P-OD": "presente, em obstrução declarada",
  Obstrução: "obstrução",
  REP: "em representação da Casa",
};

const VOTO_REGISTRADO = new Set(["Sim", "Não", "Abstenção", "Votou"]);

async function votacoesSenado(cod: string): Promise<Bloco<Votacoes>> {
  const onde = { rotulo: "Votações na página do senador", href: `https://www25.senado.leg.br/web/senadores/senador/-/perfil/${cod}` };
  try {
    const ano = new Date().getFullYear();
    const { dados } = await obter<{ VotacaoParlamentar?: { Parlamentar?: { Votacoes?: { Votacao: VotacaoSenado | VotacaoSenado[] } } } }>(
      `${SENADO}/senador/${cod}/votacoes.json?ano=${ano}`,
    );
    const vs = lista(dados.VotacaoParlamentar?.Parlamentar?.Votacoes?.Votacao);
    if (!vs.length) return { ok: false, motivo: `O Senado não registra votações nominais deste senador em ${ano}.`, onde };
    const itens: Voto[] = vs
      .map((v) => ({
        data: v.SessaoPlenaria?.DataSessao ?? "",
        descricao: v.DescricaoVotacao ?? v.Materia?.Ementa ?? "Votação",
        materia: v.Materia?.DescricaoIdentificacao ?? null,
        voto: v.SiglaDescricaoVoto ?? "—",
        resultado: v.DescricaoResultado ?? null,
        url: v.Materia?.Codigo ? `https://www25.senado.leg.br/web/atividade/materias/-/materia/${v.Materia.Codigo}` : null,
      }))
      .sort((a, b) => b.data.localeCompare(a.data));
    const conta = new Map<string, number>();
    for (const v of itens) conta.set(v.voto, (conta.get(v.voto) ?? 0) + 1);
    const datas = itens.map((v) => v.data).filter(Boolean).sort();
    return {
      ok: true,
      dados: {
        periodo: `${dataBr(datas[0])} a ${dataBr(datas[datas.length - 1])}`,
        total: itens.length,
        registrados: itens.filter((v) => VOTO_REGISTRADO.has(v.voto)).length,
        porVoto: [...conta.entries()]
          .map(([voto, n]) => ({ voto, n, legenda: LEGENDA_SENADO[voto] }))
          .sort((a, b) => b.n - a.n),
        itens,
        nota: `Votações nominais do Plenário em ${ano}, com a sigla que o Senado registra para cada senador.`,
      },
    };
  } catch (e) {
    return { ok: false, motivo: `O Senado não respondeu (${String(e)}).`, onde };
  }
}

interface AutoriaSenado {
  Materia?: { Codigo?: string; Sigla?: string; Numero?: string; Ano?: string; Ementa?: string; Data?: string; DescricaoIdentificacao?: string };
  IdentificacaoMateria?: { CodigoMateria?: string; SiglaSubtipoMateria?: string; NumeroMateria?: string; AnoMateria?: string };
  EmentaMateria?: string;
}

async function projetosSenado(cod: string): Promise<Bloco<Projetos>> {
  const onde = { rotulo: "Projetos na página do senador", href: `https://www25.senado.leg.br/web/senadores/senador/-/perfil/${cod}` };
  try {
    const { dados } = await obter<Record<string, unknown>>(`${SENADO}/senador/${cod}/autorias.json`, UM_DIA);
    const raiz = (dados.MateriasAutoriaParlamentar ?? dados.AutoriaParlamentar) as
      | { Parlamentar?: { Autorias?: { Autoria: AutoriaSenado | AutoriaSenado[] } } }
      | undefined;
    const autorias = lista(raiz?.Parlamentar?.Autorias?.Autoria);
    if (!autorias.length) return { ok: false, motivo: "O Senado não devolveu projetos de autoria deste senador.", onde };
    const itens = autorias
      .map((a) => {
        const m = a.Materia;
        const id = a.IdentificacaoMateria;
        const codigo = m?.Codigo ?? id?.CodigoMateria;
        return {
          titulo: m?.DescricaoIdentificacao ?? `${m?.Sigla ?? id?.SiglaSubtipoMateria ?? ""} ${m?.Numero ?? id?.NumeroMateria ?? ""}/${m?.Ano ?? id?.AnoMateria ?? ""}`.trim(),
          ementa: m?.Ementa ?? a.EmentaMateria ?? "",
          data: dataBr(m?.Data),
          url: codigo ? `https://www25.senado.leg.br/web/atividade/materias/-/materia/${codigo}` : null,
        };
      })
      .reverse();
    return { ok: true, dados: { total: itens.length, itens: itens.slice(0, 20) } };
  } catch {
    return { ok: false, motivo: "O Senado não devolveu a lista de autorias por esta API.", onde };
  }
}

/**
 * Despesas da cota (CEAPS) de todos os senadores num ano, compactadas. O arquivo do
 * Senado tem cerca de 7 MB (acima do limite de 2 MB do cache do fetch): é baixado no
 * máximo uma vez por dia e guardado com tipos e fornecedores num dicionário, cada
 * despesa como [data, mês, tipo, fornecedor, valor].
 */
interface CeapsCompacto {
  tipos: string[];
  fornecedores: [string, string | null][];
  /** Código do senador → despesas. */
  porSenador: Record<string, [string | null, number | null, number, number, number][]>;
  /** Nome normalizado → código, para quando a linha não traz o código. */
  codigos: Record<string, string>;
}

const chaveNome = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().trim();

const ceapsSenado = unstable_cache(
  async (ano: number): Promise<CeapsCompacto> => {
    const r = await fetch(`${SENADO_ADM}/senadores/despesas_ceaps/${ano}`, {
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(60000),
    });
    if (!r.ok) throw new Error(`${new URL(r.url).host} respondeu ${r.status}`);
    const dados = (await r.json()) as Record<string, unknown>[] | { despesas?: Record<string, unknown>[] };
    const linhas = Array.isArray(dados) ? dados : lista(dados.despesas);

    const texto = (l: Record<string, unknown>, ...ks: string[]) => {
      for (const k of ks) if (typeof l[k] === "string" && l[k]) return l[k] as string;
      return null;
    };
    const tipos: string[] = [];
    const idTipo = new Map<string, number>();
    const fornecedores: [string, string | null][] = [];
    const idForn = new Map<string, number>();
    const porSenador: CeapsCompacto["porSenador"] = {};
    const codigos: Record<string, string> = {};

    for (const l of linhas) {
      const nome = texto(l, "nomeSenador", "senador", "nomeParlamentar");
      const codigo = l.codSenador ?? l.codigoSenador ?? l.codigoParlamentar;
      const cod = codigo != null ? String(codigo) : nome ? `nome:${chaveNome(nome)}` : "";
      if (!cod) continue;
      if (nome && codigo != null) codigos[chaveNome(nome)] = String(codigo);

      const tipo = texto(l, "tipoDespesa", "tipo", "descricaoTipoDespesa") ?? "Outros";
      if (!idTipo.has(tipo)) idTipo.set(tipo, tipos.push(tipo) - 1);
      const forn = texto(l, "fornecedor", "nomeFornecedor") ?? "—";
      const doc = texto(l, "cpfCnpj", "cnpjCpf", "cnpjCpfFornecedor");
      const kForn = `${forn}|${doc ?? ""}`;
      if (!idForn.has(kForn)) idForn.set(kForn, fornecedores.push([forn, doc]) - 1);

      const data = texto(l, "data", "dataDocumento", "dataEmissao");
      const mes = Number(l.mes ?? (data ? data.slice(5, 7) : NaN));
      (porSenador[cod] ??= []).push([
        data ? data.slice(0, 10) : null,
        Number.isFinite(mes) ? mes : null,
        idTipo.get(tipo)!,
        idForn.get(kForn)!,
        Math.round(Number(l.valorReembolsado ?? l.valor ?? 0) * 100) / 100,
      ]);
    }
    return { tipos, fornecedores, porSenador, codigos };
  },
  ["senado-ceaps-v1"],
  { revalidate: UM_DIA },
);

/** Carrega de antemão a cota do ano atual e do anterior (usado pela rota de aquecimento). */
export async function aquecerCotaSenado(): Promise<number> {
  const ano = new Date().getFullYear();
  const anos = await Promise.allSettled([ceapsSenado(ano), ceapsSenado(ano - 1)]);
  return anos.filter((a) => a.status === "fulfilled").length;
}

async function despesasSenado(cod: string, nome: string): Promise<Bloco<Despesas>> {
  const onde = {
    rotulo: "Cota parlamentar no Portal da Transparência do Senado",
    href: "https://www6g.senado.leg.br/transparencia/sen/",
  };
  const anoAtual = new Date().getFullYear();
  try {
    for (const ano of [anoAtual, anoAtual - 1]) {
      const c = await ceapsSenado(ano);
      const chaveParecida = acharPorNome(Object.keys(c.codigos), nome, (k) => k);
      const linhas =
        c.porSenador[cod] ??
        c.porSenador[c.codigos[chaveNome(nome)] ?? ""] ??
        c.porSenador[`nome:${chaveNome(nome)}`] ??
        (chaveParecida ? c.porSenador[c.codigos[chaveParecida] ?? ""] : undefined);
      if (!linhas?.length) continue;
      const itens: Despesa[] = linhas.map(([data, mes, tipo, forn, valor]) => ({
        data,
        mes,
        tipo: c.tipos[tipo] ?? "Outros",
        fornecedor: c.fornecedores[forn]?.[0] ?? "—",
        documentoFornecedor: c.fornecedores[forn]?.[1] ?? null,
        valor,
        url: null,
      }));
      return { ok: true, dados: resumirDespesas(ano, "Cota parlamentar (CEAPS)", itens) };
    }
    return {
      ok: false,
      motivo: `Os dados abertos administrativos do Senado não trazem despesas da cota deste senador em ${anoAtual} nem em ${anoAtual - 1} (consulta em ${hoje()}).`,
      onde,
    };
  } catch (e) {
    return { ok: false, motivo: `O serviço de dados administrativos do Senado não respondeu (${String(e)}).`, onde };
  }
}

async function perfilSenado(cod: string, chave: string): Promise<Perfil | null> {
  let p: SenadorDetalhe["DetalheParlamentar"]["Parlamentar"];
  try {
    p = (await obter<SenadorDetalhe>(`${SENADO}/senador/${cod}.json`, UM_DIA)).dados.DetalheParlamentar.Parlamentar;
  } catch {
    return null;
  }
  const i = p.IdentificacaoParlamentar;
  const b = p.DadosBasicosParlamentar ?? {};
  const partido = i.SiglaPartidoParlamentar ?? "S/Partido";
  const pagina = i.UrlPaginaParlamentar?.replace(/^http:/, "https:") ?? `https://www25.senado.leg.br/web/senadores/senador/-/perfil/${cod}`;
  const [despesas, votacoes, projetos, remuneracao, gabinete, emendas, tse, pix] = await Promise.all([
    despesasSenado(cod, i.NomeParlamentar),
    votacoesSenado(cod),
    projetosSenado(cod),
    remuneracaoSenado(cod, i.NomeCompletoParlamentar ?? null),
    gabineteSenado(i.NomeParlamentar, i.NomeCompletoParlamentar ?? null),
    emendasDoParlamentar(i.NomeParlamentar),
    doTse({ uf: i.UfParlamentar, cargo: 5, nomeCompleto: i.NomeCompletoParlamentar ?? null, nomeUrna: i.NomeParlamentar, anos: [2026, 2022, 2018] }),
    emendasPix(i.NomeParlamentar),
  ]);
  return {
    id: chave,
    fonte: "senado",
    nome: i.NomeParlamentar,
    nomeCompleto: i.NomeCompletoParlamentar ? nomeProprio(i.NomeCompletoParlamentar) : null,
    cargo: "Senador(a)",
    partido,
    cor: COR_PARTIDO[partido] ?? "#9aa5b1",
    uf: i.UfParlamentar,
    foto: fotoLocal(i.UrlFotoParlamentar.replace(/^http:/, "https:")),
    urlOficial: pagina,
    fatos: [
      b.DataNascimento && { rotulo: "Nascimento", valor: `${dataBr(b.DataNascimento)}${b.Naturalidade ? `, ${b.Naturalidade}${b.UfNaturalidade ? ` (${b.UfNaturalidade})` : ""}` : ""}` },
      b.EnderecoParlamentar && { rotulo: "Gabinete", valor: b.EnderecoParlamentar.replace(/\s+/g, " ") },
    ].filter((x): x is { rotulo: string; valor: string } => Boolean(x)),
    contatos: [
      i.EmailParlamentar && { rotulo: "E-mail", valor: i.EmailParlamentar, href: `mailto:${i.EmailParlamentar}` },
      ...lista(p.Telefones?.Telefone).map((t) => ({
        rotulo: "Telefone",
        valor: `(61) ${t.NumeroTelefone}`,
        href: `tel:+5561${t.NumeroTelefone.replace(/\D/g, "")}`,
      })),
    ].filter((x): x is { rotulo: string; valor: string; href: string } => Boolean(x)),
    despesas,
    votacoes,
    projetos,
    bens: tse.bens,
    remuneracao,
    gabinete,
    emendas,
    emendasPix: pix,
    frentes: null,
    contas: tse.contas,
    campanha: tse.campanha,
    eleicoes: tse.eleicoes,
    faltando: [
      {
        item: "Assistência à saúde do senador",
        porque: "O Senado divulga o plano de saúde em relatórios gerais, não por senador.",
        onde: { rotulo: "Transparência do Senado", href: "https://www12.senado.leg.br/transparencia" },
      },
    ],
    fontes: [
      { rotulo: "Senado Federal: dados abertos", href: "https://www12.senado.leg.br/dados-abertos" },
      { rotulo: "Senado: dados abertos administrativos", href: "https://adm.senado.gov.br/adm-dadosabertos/swagger-ui/index.html" },
      { rotulo: "Página oficial do senador", href: pagina },
    ],
    consultadoEm: hoje(),
  };
}

// ------------------------------------------------------------------- TSE

interface CandidatoTse {
  id: number;
  nomeUrna: string;
  nomeCompleto?: string;
  grauInstrucao?: string;
  ocupacao?: string;
  dataDeNascimento?: string;
  nomeMunicipioNascimento?: string;
  sgUfNascimento?: string;
  descricaoTotalizacao?: string;
  gastoCampanha1T?: number;
  gastoCampanha2T?: number;
  totalDeBens?: number;
  bens?: { descricao?: string; descricaoDeTipoDeBem?: string; valor?: number }[];
  numero?: number;
  partido?: { sigla?: string; numero?: number };
  cargo?: { nome?: string; codigo?: number };
  emails?: string[] | null;
  sites?: string[] | null;
  fotoUrl?: string;
  eleicoesAnteriores?: { nrAno: number; cargo: string; partido: string; local: string; situacaoTotalizacao: string }[];
}

async function perfilTseSnapshot(
  ano: string,
  eleicao: string,
  unidade: string,
  idCand: string,
  chave: string,
): Promise<Perfil | null> {
  const numeroAno = Number(ano);
  const eleicaoEsperada = numeroAno === 2022 ? ELEICAO_2022.id : numeroAno === 2026 ? ELEICAO_2026.id : "";
  if (!eleicaoEsperada || eleicao !== eleicaoEsperada) return null;

  const eleitos = numeroAno === 2022 ? await buscarEleitos2022() : await buscarEleitos2026();
  const candidato = eleitos.find((pessoa) => pessoa.id === `tse-${ano}-${eleicao}-${unidade}-${idCand}`);
  if (!candidato) return null;

  const ficha = candidato.url || `https://divulgacandcontas.tse.jus.br/divulga/#/candidato/${ano}/${eleicao}/${unidade}/${idCand}`;
  const perfil = perfilBasicoTse(
    { ...candidato, id: chave, url: ficha },
    "A ficha detalhada do TSE não respondeu; não foi possível carregar bens e dados adicionais desta candidatura.",
  );
  const [projetos, votacoes] = await Promise.all([
    projetosSapl(candidato.cargo, candidato.uf, candidato.nome, candidato.anoInicioMandato ?? null),
    votacoesSapl(candidato.cargo, candidato.uf, candidato.nome, candidato.anoInicioMandato ?? null),
  ]);
  return projetos || votacoes
    ? {
        ...perfil,
        projetos: projetos ?? perfil.projetos,
        votacoes: votacoes ?? perfil.votacoes,
        fontes: [...perfil.fontes, fonteSapl(casaSapl(candidato.cargo, candidato.uf)!)],
      }
    : perfil;
}

async function perfilTse(ano: string, eleicao: string, unidade: string, idCand: string, chave: string): Promise<Perfil | null> {
  let c: CandidatoTse;
  try {
    c = (await obter<CandidatoTse>(`${TSE}/candidatura/buscar/${ano}/${unidade}/${eleicao}/candidato/${idCand}`, UM_DIA)).dados;
  } catch (erro) {
    console.error(`[perfil] Falha ao consultar a ficha detalhada do TSE para ${chave}.`, erro);
    return perfilTseSnapshot(ano, eleicao, unidade, idCand, chave);
  }
  const partido = c.partido?.sigla ?? "—";
  const sigla = partido === "PC do B" ? "PCdoB" : partido === "UNIÃO BRASIL" ? "UNIÃO" : partido;
  const cargo = c.cargo?.nome ?? "Eleito(a)";
  const ficha = `https://divulgacandcontas.tse.jus.br/divulga/#/candidato/${ano}/${eleicao}/${unidade}/${idCand}`;
  const bens = lista(c.bens);
  const ehMunicipal = /^\d+$/.test(unidade);
  const eleicoes = lista(c.eleicoesAnteriores)
    .map((e) => ({ ano: e.nrAno, cargo: e.cargo, partido: e.partido, local: nomeProprio(e.local ?? ""), resultado: e.situacaoTotalizacao }))
    .sort((a, b) => b.ano - a.ano);
  const inicioMandatoAtual = inicioMandatoEstadualEmCurso(
    cargo,
    Number(ano),
    c.descricaoTotalizacao ?? "",
    eleicoes,
  );
  const remuneracao = remuneracaoTse(cargo, unidade, inicioMandatoAtual);
  const despesas = despesasTse(cargo, unidade);
  const casa = casaSapl(cargo, unidade);
  const nome = nomeProprio(c.nomeUrna);
  const [projetos, votacoes] = await Promise.all([
    projetosSapl(cargo, unidade, nome, inicioMandatoAtual),
    votacoesSapl(cargo, unidade, nome, inicioMandatoAtual),
  ]);
  const contas =
    c.cargo?.codigo && c.partido?.numero && c.numero
      ? await contasCampanhaTse({
          ano: Number(ano),
          eleicao,
          uf: unidade,
          cargo: c.cargo.codigo,
          partido: c.partido.numero,
          numero: c.numero,
          id: idCand,
          ficha,
        })
      : null;
  return {
    id: chave,
    fonte: "tse",
    nome: nomeProprio(c.nomeUrna),
    nomeCompleto: c.nomeCompleto ? nomeProprio(c.nomeCompleto) : null,
    cargo,
    partido: sigla,
    cor: COR_PARTIDO[sigla] ?? "#9aa5b1",
    uf: ehMunicipal ? "" : unidade,
    foto: fotoLocal(`https://divulgacandcontas.tse.jus.br/divulga/rest/arquivo/img/${eleicao}/${idCand}/${unidade}`),
    urlOficial: ficha,
    fatos: [
      { rotulo: "Eleição", valor: `${ano}: ${c.descricaoTotalizacao ?? "—"}` },
      ...(inicioMandatoAtual !== null
        ? [{ rotulo: "Mandato previsto pela eleição anterior", valor: `${inicioMandatoAtual}–${inicioMandatoAtual + 4}` }]
        : []),
      c.dataDeNascimento && { rotulo: "Nascimento", valor: `${dataBr(c.dataDeNascimento)}${c.nomeMunicipioNascimento ? `, ${nomeProprio(c.nomeMunicipioNascimento)}${c.sgUfNascimento ? ` (${c.sgUfNascimento})` : ""}` : ""}` },
      c.grauInstrucao && { rotulo: "Escolaridade", valor: c.grauInstrucao },
      c.ocupacao && { rotulo: "Ocupação declarada", valor: c.ocupacao },
    ].filter((x): x is { rotulo: string; valor: string } => Boolean(x)),
    contatos: [
      ...lista(c.emails).map((e) => ({ rotulo: "E-mail de campanha", valor: e.toLowerCase(), href: `mailto:${e.toLowerCase()}` })),
      ...lista(c.sites).flatMap((site) => {
        const href = normalizarUrlPublica(site);
        if (!href) return [];
        const rede = identificarRedeSocial(href);
        return [
          {
            rotulo: rede?.nome ?? "Site",
            valor: rede?.usuario ?? new URL(href).host + new URL(href).pathname,
            href,
          },
        ];
      }),
    ],
    despesas,
    votacoes,
    projetos,
    remuneracao,
    gabinete: null,
    emendas: null,
    emendasPix: null,
    frentes: null,
    contas,
    bens: bens.length
      ? {
          ok: true,
          dados: {
            total: c.totalDeBens ?? bens.reduce((t, b) => t + (b.valor ?? 0), 0),
            itens: bens.map((b) => ({ tipo: b.descricaoDeTipoDeBem ?? "—", descricao: b.descricao ?? "", valor: b.valor ?? 0 })).sort((a, b) => b.valor - a.valor),
            eleicao: Number(ano),
          },
        }
      : { ok: false, motivo: `Nenhum bem declarado ao TSE na candidatura de ${ano}.`, onde: { rotulo: "Ficha no TSE", href: ficha } },
    campanha: [
      c.gastoCampanha1T ? { rotulo: "Limite de gastos da campanha (1º turno)", valor: c.gastoCampanha1T } : null,
      c.gastoCampanha2T ? { rotulo: "Limite de gastos da campanha (2º turno)", valor: c.gastoCampanha2T } : null,
    ].filter((x): x is { rotulo: string; valor: number } => x !== null),
    eleicoes,
    faltando: [
      {
        item: ehMunicipal ? "Votações e presença na Câmara Municipal" : cargo.toLowerCase().includes("governador") ? "Atos e decretos do governo" : "Votações e presença na Assembleia",
        porque: casa
          ? `A ${casa.sigla} publica no SAPL os votos nominais e as presenças em registros separados. Mostramos o que está publicado, mas a lista de votos é parcial e a presença não informa ausências; por isso não calculamos faltas nem taxa de participação.`
          : "Esta Assembleia não publica votos e presenças numa API aberta que possamos consultar; ainda não coletamos.",
        ...(casa ? { onde: fonteSapl(casa) } : {}),
      },
      ...(!remuneracao.ok || remuneracao.dados.estimativa
        ? [
            {
              item: remuneracao.ok ? "Remuneração individual efetivamente paga" : "Remuneração individual",
              porque: remuneracao.ok ? remuneracao.dados.nota : remuneracao.motivo,
              ...(!remuneracao.ok && remuneracao.onde ? { onde: remuneracao.onde } : {}),
            },
          ]
        : []),
      ...(!despesas.ok
        ? [
            {
              item: "Despesas individuais do mandato",
              porque: despesas.motivo,
              ...(despesas.onde ? { onde: despesas.onde } : {}),
            },
          ]
        : []),
    ],
    fontes: [
      { rotulo: "TSE: DivulgaCandContas", href: ficha },
      ...(casa && (projetos || votacoes) ? [fonteSapl(casa)] : []),
      ...(cargoEstadualOuDistrital(cargo)
        ? [
            { rotulo: "Constituição Federal, art. 27, § 2º", href: CONSTITUICAO_BR },
            { rotulo: "Decreto Legislativo nº 172/2022 (subsídio federal)", href: DECRETO_SUBSIDIOS },
            ...(unidade === "AC"
              ? [
                  { rotulo: "Padrão remuneratório da ALEAC", href: ALEAC_PADRAO_REMUNERATORIO },
                  { rotulo: "Lei nº 4.136/2023 (subsídio dos deputados estaduais)", href: ALEAC_LEI_SUBSIDIO },
                  { rotulo: "Despesas no portal oficial da ALEAC", href: ALEAC_DESPESAS },
                  { rotulo: "Regulamentação da verba indenizatória", href: ALEAC_REGULAMENTACAO_VERBA },
                ]
              : []),
          ]
        : []),
    ],
    consultadoEm: hoje(),
  };
}

// --------------------------------------------------------------- entrada

/** Ids: camara-<id>, senado-<código>, tse-<ano>-<eleição>-<unidade>-<candidato>. */
export async function buscarPerfil(chave: string): Promise<Perfil | null> {
  const [fonte, ...resto] = chave.split("-");
  if (fonte === "camara" && /^\d+$/.test(resto[0] ?? "")) return perfilCamara(resto[0]!, chave);
  if (fonte === "senado" && /^\d+$/.test(resto[0] ?? "")) return perfilSenado(resto[0]!, chave);
  if (fonte === "tse" && resto.length === 4 && resto.every((p) => /^[A-Z0-9]+$/.test(p))) {
    const [ano, eleicao, unidade, id] = resto as [string, string, string, string];
    return perfilTse(ano, eleicao, unidade, id, chave);
  }
  return null;
}
