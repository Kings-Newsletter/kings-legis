import "server-only";

import { ESTADOS } from "./brasil";
import { buscarParlamentares } from "./parlamentares";
import { nomeDoSlugRanking, slugRankingNome } from "./ranking-slug";

const BASE_RANKING = "https://ranking.org.br/api/filter-items-ranking";

/**
 * A entidade publica o ranking uma vez por ano (o prêmio sai em maio) e depois
 * faz poucos ajustes. Conferir uma vez por mês basta para pegar uma edição nova.
 */
export const VALIDADE_RANKING = 60 * 60 * 24 * 30;

/**
 * Por quantos segundos vale a classificação de um ano. A de um ano encerrado não
 * muda mais, então fica guardada para sempre; a folga até março cobre o fechamento
 * das notas de dezembro. Sem ano (acumulado), vale a regra do ano corrente.
 */
export function validadeDoRanking(ano?: string, hoje = new Date()): number {
  const numero = Number(ano);
  if (!ano || !Number.isInteger(numero)) return VALIDADE_RANKING;
  return hoje >= new Date(numero + 1, 2, 1) ? Number.POSITIVE_INFINITY : VALIDADE_RANKING;
}

export interface ComposicaoRanking {
  nota_base?: {
    votacoes?: number;
    gastos?: number;
    presenca?: number;
    privilegios?: number;
  } | null;
  bonus_penalidades?: {
    processos?: number;
    producao_legislativa?: number;
    articulacao_legislativa?: number;
  } | null;
  pontuacao?: number;
  total?: number;
  ranking_geral?: number | null;
  ranking_geral_variacao?: number | null;
  ranking_casa?: number | null;
  ranking_casa_variacao?: number | null;
  ranking_partido?: number | null;
  ranking_partido_variacao?: number | null;
  ranking_estado?: number | null;
  ranking_estado_variacao?: number | null;
  ranking_casa_estado?: number | null;
  ranking_casa_estado_variacao?: number | null;
}

export interface ItemRankingOficial {
  id: number;
  nome: string;
  nome_eleitoral?: string | null;
  nome_civil?: string | null;
  cargo: string;
  partido: string;
  situacao: string;
  uf: string;
  slug: string;
  url_foto: string | null;
  pontuavel: boolean;
  composicao_pontuacao?: ComposicaoRanking | null;
}

export interface RespostaRankingOficial {
  items: ItemRankingOficial[];
  lastSync: string;
  totalPages: number;
  totalItems: number;
}

export interface ConsultaRanking {
  pagina: number;
  ano?: string;
  porPagina?: number;
  cargoId?: string;
  estadoId?: number;
  partidoId?: string;
  busca?: string;
}

export interface DetalheRankingOficial {
  item: ItemRankingOficial;
  atualizadoEm: string;
}

/**
 * Parte dos textos da API chega com UTF-8 lido como Latin-1 ("ExercÃ­cio").
 * Só reconverte quando o padrão aparece e a reconversão é limpa.
 */
export function corrigirTextoRanking(valor: string) {
  if (!/[\u00c2\u00c3][\u0080-\u00bf]/.test(valor)) return valor;
  const corrigido = Buffer.from(valor, "latin1").toString("utf8");
  return corrigido.includes("\ufffd") ? valor : corrigido;
}

function nomeNormalizado(valor: string) {
  return valor
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function cargoIdDoRegistro(cargo: string): string {
  return nomeNormalizado(cargo).includes("senador") ? "2" : "1";
}

function registro(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === "object" && valor !== null;
}

function camposNumericos(valor: unknown, campos: string[]) {
  return (
    valor === undefined ||
    valor === null ||
    (registro(valor) && campos.every((campo) => valor[campo] === undefined || valor[campo] === null || typeof valor[campo] === "number"))
  );
}

function ehComposicao(valor: unknown, pontuavel: boolean): valor is ComposicaoRanking | null | undefined {
  if (valor === null || valor === undefined) return !pontuavel;
  if (!registro(valor)) return false;
  const possuiNota = typeof valor.pontuacao === "number" || typeof valor.total === "number";
  const valoresRanking = [
    "pontuacao",
    "total",
    "ranking_geral",
    "ranking_geral_variacao",
    "ranking_casa",
    "ranking_casa_variacao",
    "ranking_partido",
    "ranking_partido_variacao",
    "ranking_estado",
    "ranking_estado_variacao",
    "ranking_casa_estado",
    "ranking_casa_estado_variacao",
  ];
  return (
    valoresRanking.every((campo) => valor[campo] === undefined || valor[campo] === null || typeof valor[campo] === "number") &&
    camposNumericos(valor.nota_base, ["votacoes", "gastos", "presenca", "privilegios"]) &&
    camposNumericos(valor.bonus_penalidades, ["processos", "producao_legislativa", "articulacao_legislativa"]) &&
    (possuiNota || !pontuavel)
  );
}

function ehItemRanking(valor: unknown): valor is ItemRankingOficial {
  if (
    !registro(valor) ||
    typeof valor.id !== "number" ||
    typeof valor.nome !== "string" ||
    (valor.nome_eleitoral !== undefined && valor.nome_eleitoral !== null && typeof valor.nome_eleitoral !== "string") ||
    (valor.nome_civil !== undefined && valor.nome_civil !== null && typeof valor.nome_civil !== "string") ||
    typeof valor.cargo !== "string" ||
    typeof valor.partido !== "string" ||
    typeof valor.situacao !== "string" ||
    typeof valor.uf !== "string" ||
    typeof valor.slug !== "string" ||
    (valor.url_foto !== null && typeof valor.url_foto !== "string") ||
    typeof valor.pontuavel !== "boolean"
  ) {
    return false;
  }
  return ehComposicao(valor.composicao_pontuacao, valor.pontuavel);
}

export async function consultarRankingOficial(consulta: ConsultaRanking): Promise<RespostaRankingOficial> {
  const parametros = new URLSearchParams({
    page: String(consulta.pagina),
    per_page: String(consulta.porPagina ?? 24),
    current_tab: "0",
    ordem: "desc",
    ordenar_por: "pontuacao",
  });
  if (consulta.ano) parametros.set("ano", consulta.ano);
  if (consulta.busca) parametros.set("nome", consulta.busca);
  if (consulta.cargoId) parametros.set("cargo_id", consulta.cargoId);
  if (consulta.estadoId !== undefined) parametros.set("uf_id", String(consulta.estadoId));
  if (consulta.partidoId) parametros.set("partido_id", consulta.partidoId);

  const resposta = await fetch(`${BASE_RANKING}?${parametros}`, {
    headers: { Accept: "application/json" },
    cacheTtl: validadeDoRanking(consulta.ano),
    signal: AbortSignal.timeout(20000),
  });
  if (!resposta.ok) throw new Error(`Ranking dos Políticos respondeu ${resposta.status}.`);
  const json: unknown = await resposta.json();
  if (
    !registro(json) ||
    !Array.isArray(json.items) ||
    !json.items.every(ehItemRanking) ||
    typeof json.lastSync !== "string" ||
    typeof json.totalPages !== "number" ||
    typeof json.totalItems !== "number"
  ) {
    throw new Error("Resposta inválida da API do Ranking dos Políticos.");
  }
  return {
    items: json.items.map((item) => ({
      ...item,
      nome: corrigirTextoRanking(item.nome),
      cargo: corrigirTextoRanking(item.cargo),
      partido: corrigirTextoRanking(item.partido),
      situacao: corrigirTextoRanking(item.situacao),
      uf: corrigirTextoRanking(item.uf),
    })),
    lastSync: json.lastSync,
    totalPages: json.totalPages,
    totalItems: json.totalItems,
  };
}

export async function buscarDetalheRankingOficial(
  identificador: string,
  filtros: { cargoId?: string; uf?: string } = {},
): Promise<DetalheRankingOficial | null> {
  const codigoPerfil = identificador.match(/^(camara|senado)-(\d+)$/);
  let nomeBusca: string;
  let slug: string | null = null;
  let ufEsperada: string | undefined;
  let cargoId = filtros.cargoId;

  if (filtros.cargoId && filtros.cargoId !== "1" && filtros.cargoId !== "2") return null;

  if (codigoPerfil) {
    const [parlamentar] = (await buscarParlamentares()).filter((pessoa) => pessoa.id === identificador);
    if (!parlamentar) return null;
    nomeBusca = parlamentar.nome;
    ufEsperada = ESTADOS.find((estado) => estado.uf === parlamentar.uf)?.nome;
    const cargoDoPerfil = codigoPerfil[1] === "senado" ? "2" : "1";
    if (cargoId && cargoId !== cargoDoPerfil) return null;
    cargoId = cargoDoPerfil;
  } else {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(identificador)) return null;
    slug = identificador;
    nomeBusca = nomeDoSlugRanking(slug);
  }

  if (filtros.uf) {
    const uf = filtros.uf.toUpperCase();
    const nomeUf = filtros.uf;
    const estado = ESTADOS.find(
      (item) => item.uf === uf || nomeNormalizado(item.nome) === nomeNormalizado(nomeUf),
    );
    if (!estado) return null;
    if (ufEsperada && ufEsperada !== estado.nome) return null;
    ufEsperada = estado.nome;
  }

  const resposta = await consultarRankingOficial({
    pagina: 1,
    porPagina: 24,
    ano: "2026",
    cargoId,
    busca: nomeBusca,
  });
  const nomesEsperados = slug
    ? null
    : new Set([nomeNormalizado(nomeBusca)]);
  const correspondencias = resposta.items.filter((item) => {
    const nomes = [item.nome, item.nome_eleitoral ?? "", item.nome_civil ?? ""];
    const nomeCorresponde = slug
      ? nomes.some((nome) => slugRankingNome(nome) === slug)
      : nomes.some((nome) => nomesEsperados?.has(nomeNormalizado(nome)));
    const ufCorresponde = !ufEsperada || nomeNormalizado(item.uf) === nomeNormalizado(ufEsperada);
    const cargoCorresponde = !cargoId || cargoIdDoRegistro(item.cargo) === cargoId;
    return nomeCorresponde && ufCorresponde && cargoCorresponde;
  });
  if (correspondencias.length !== 1) return null;
  const item = correspondencias[0];
  if (!item) return null;
  return { item, atualizadoEm: resposta.lastSync };
}
