import { ESTADOS } from "./brasil";

export interface TribunalEstadual {
  uf: string;
  sigla: string;
  urlCnj: string;
}

const SLUG_CNJ: Record<string, string> = {
  AC: "tribunal-de-justica-do-acre",
  AL: "tribunal-de-justica-de-alagoas-tjal",
  AM: "tribunal-de-justica-do-amazonas-tjam",
  AP: "tribunal-de-justica-do-amapa-tjap",
  BA: "tribunal-de-justica-da-bahia-tjba",
  CE: "tribunal-de-justica-do-ceara-tjce",
  DF: "tribunal-de-justica-do-distrito-federal-e-territorios-tjdft",
  ES: "tribunal-de-justica-do-espirito-santo-tjes",
  GO: "tribunal-de-justica-de-goias-tjgo",
  MA: "tribunal-de-justica-do-maranhao-tjma",
  MG: "tribunal-de-justica-de-minas-gerais-tjmg",
  MS: "tribunal-de-justica-de-mato-grosso-do-sul-tjms",
  MT: "tribunal-de-justica-de-mato-grosso-tjmt",
  PA: "tribunal-de-justica-do-para-tjpa",
  PB: "tribunal-de-justica-da-paraiba-tjpb",
  PE: "tribunal-da-justica-de-pernambuco-tjpe",
  PI: "tribunal-de-justica-do-piaui-tjpi",
  PR: "tribunal-de-justica-do-parana-tjpr",
  RJ: "tribunal-de-justica-do-rio-de-janeiro-tjrj",
  RN: "tribunal-de-justica-do-rio-grande-do-norte-tjrn",
  RO: "tribunal-de-justica-de-rondonia-tjro",
  RR: "tribunal-de-justica-de-roraima-tjrr",
  RS: "tribunal-de-justica-do-rio-grande-do-sul-tjrs",
  SC: "tribunal-de-justica-de-santa-catarina-tjsc",
  SE: "tribunal-de-justica-de-sergipe-tjse",
  SP: "tribunal-de-justica-de-sao-paulo-tjsp",
  TO: "tribunal-de-justica-do-tocantins-tjto",
};

export const TRIBUNAIS_ESTADUAIS: TribunalEstadual[] = ESTADOS.map(({ uf }) => {
  const slug = SLUG_CNJ[uf];
  if (!slug) throw new Error(`Tribunal estadual sem página CNJ cadastrada: ${uf}`);
  return {
    uf,
    sigla: uf === "DF" ? "TJDFT" : `TJ${uf}`,
    urlCnj: `https://www.cnj.jus.br/poder-judiciario/tribunais/${slug}/`,
  };
});

export interface TribunalSuperior {
  sigla: "STF" | "STJ" | "TSE";
  nome: string;
  urlComposicao: string;
  descricao: string;
}

export const TRIBUNAIS_SUPERIORES: TribunalSuperior[] = [
  {
    sigla: "STF",
    nome: "Supremo Tribunal Federal",
    urlComposicao: "https://cms.stf.jus.br/post-sobreostf/composicao-atual/",
    descricao: "Composição atual e biografias dos ministros",
  },
  {
    sigla: "STJ",
    nome: "Superior Tribunal de Justiça",
    urlComposicao: "https://www.stj.jus.br/web/verMinistrosSTJ?parametro=1",
    descricao: "Ministros em atividade e currículos oficiais",
  },
  {
    sigla: "TSE",
    nome: "Tribunal Superior Eleitoral",
    urlComposicao: "https://www.tse.jus.br/institucional/ministros",
    descricao: "Composição da Corte e perfis dos ministros",
  },
];

export interface MinistroTseAtual {
  nome: string;
  origem: "STF" | "STJ" | "Jurista";
  perfilOrigem?: string;
  funcao?: string;
  inicioMandato: string;
  fimMandato: string;
  bienio: string;
}

export const COMPOSICAO_TSE_VERIFICADA_EM = "2026-12-02";

export const MINISTROS_TSE_ATUAIS: MinistroTseAtual[] = [
  {
    nome: "Kassio Nunes Marques",
    origem: "STF",
    perfilOrigem: "Nunes Marques",
    funcao: "Presidente",
    inicioMandato: "2025-05-25",
    fimMandato: "2027-05-25",
    bienio: "2º biênio",
  },
  {
    nome: "André Luiz de Almeida Mendonça",
    origem: "STF",
    perfilOrigem: "André Mendonça",
    funcao: "Vice-presidente",
    inicioMandato: "2026-06-25",
    fimMandato: "2028-06-25",
    bienio: "2º biênio",
  },
  {
    nome: "José Antonio Dias Toffoli",
    origem: "STF",
    perfilOrigem: "Dias Toffoli",
    inicioMandato: "2026-06-09",
    fimMandato: "2028-06-09",
    bienio: "1º biênio",
  },
  {
    nome: "Ricardo Villas Bôas Cueva",
    origem: "STJ",
    perfilOrigem: "Ricardo Villas Bôas Cueva",
    funcao: "Corregedor-geral eleitoral",
    inicioMandato: "2025-12-16",
    fimMandato: "2027-12-16",
    bienio: "1º biênio",
  },
  {
    nome: "Sebastião Alves dos Reis Júnior",
    origem: "STJ",
    perfilOrigem: "Sebastião Alves dos Reis Júnior",
    inicioMandato: "2026-09-29",
    fimMandato: "2028-09-29",
    bienio: "1º biênio",
  },
  {
    nome: "Floriano Peixoto de Azevedo Marques Neto",
    origem: "Jurista",
    inicioMandato: "2025-08-01",
    fimMandato: "2027-08-01",
    bienio: "2º biênio",
  },
  {
    nome: "Estela Aranha",
    origem: "Jurista",
    inicioMandato: "2025-08-01",
    fimMandato: "2027-08-01",
    bienio: "1º biênio",
  },
];

export const TRIBUNAL_ESTADUAL_POR_UF = new Map(TRIBUNAIS_ESTADUAIS.map((tribunal) => [tribunal.uf, tribunal]));

export const DIRETORIO_TRIBUNAIS_CNJ = "https://www.cnj.jus.br/poder-judiciario/tribunais/";
export const RESOLUCAO_102_CNJ = "https://atos.cnj.jus.br/atos/detalhar/69";
