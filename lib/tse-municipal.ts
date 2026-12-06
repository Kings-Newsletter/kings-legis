import "server-only";

import { parse } from "csv-parse";
import { Readable } from "node:stream";
import { unstable_cache } from "@/src/compat/cache";

import { CARGOS_MUNICIPAIS, type GrupoMunicipal, type LinhaMunicipal } from "./municipais";
import { nomeProprio, UFS } from "./tse";
import { extrairArquivoZip } from "./tse-zip";

/**
 * Prefeitos, vices e vereadores eleitos em 2024 (mandato 2025–2028), a partir do
 * arquivo aberto de candidaturas do TSE. O ZIP original fica em cache por 20 horas para evitar novos downloads; a extração e a leitura do CSV são feitas
 * em fluxo, sem criar cópias completas do conteúdo descompactado.
 */

const URL_2024 = "https://cdn.tse.jus.br/estatistica/sead/odsele/consulta_cand/consulta_cand_2024.zip";
export const FONTE_MUNICIPAL = "https://dadosabertos.tse.jus.br/dataset/candidatos-2024";
const CACHE_SECONDS = 60 * 60 * 20;
const PACOTE_EM_MEMORIA_MS = 20 * 60 * 60 * 1000;
const TAMANHO_BLOCO_ZIP = 256 * 1024;

const SIGLAS: Record<string, string> = {
  "PC do B": "PCdoB",
  PCDOB: "PCdoB",
  "UNIÃO BRASIL": "UNIÃO",
  UNIAO: "UNIÃO",
  PODEMOS: "PODE",
};

const INDICE_CARGO: Record<string, number> = {
  PREFEITO: CARGOS_MUNICIPAIS.indexOf("Prefeito(a)"),
  "VICE-PREFEITO": CARGOS_MUNICIPAIS.indexOf("Vice-prefeito(a)"),
  VEREADOR: CARGOS_MUNICIPAIS.indexOf("Vereador(a)"),
};

let pacote: { promessa: Promise<Uint8Array>; em: number } | null = null;

function baixarPacote(): Promise<Uint8Array> {
  if (pacote && Date.now() - pacote.em < PACOTE_EM_MEMORIA_MS) return pacote.promessa;
  const promessa = fetch(URL_2024, {
    headers: { Accept: "application/zip" },
    cache: "no-store",
    signal: AbortSignal.timeout(120000),
  }).then(async (r) => {
    if (!r.ok) throw new Error(`TSE respondeu ${r.status} ao baixar candidatos de 2024.`);
    return new Uint8Array(await r.arrayBuffer());
  });
  pacote = { promessa, em: Date.now() };
  promessa.catch(() => {
    pacote = null;
  });
  return promessa;
}

async function* blocosDoPacote(zip: Uint8Array): AsyncGenerator<Uint8Array> {
  for (let inicio = 0; inicio < zip.length; inicio += TAMANHO_BLOCO_ZIP) {
    yield zip.subarray(inicio, inicio + TAMANHO_BLOCO_ZIP);
  }
}

async function carregarUf(uf: string): Promise<LinhaMunicipal[]> {
  const zip = await baixarPacote();
  const nomeArquivo = `consulta_cand_2024_${uf}.csv`;
  const parser = parse({
    bom: true,
    delimiter: ";",
    encoding: "latin1",
    skip_empty_lines: true,
    trim: true,
  });
  const origem = Readable.from(
    extrairArquivoZip(blocosDoPacote(zip), nomeArquivo),
    { objectMode: false },
  );
  origem.on("error", (erro) => parser.destroy(erro));
  origem.pipe(parser);

  let indices: {
    ano: number;
    ue: number;
    municipio: number;
    cargo: number;
    candidato: number;
    urna: number;
    partido: number;
    situacao: number;
  } | null = null;

  const pessoas = new Map<string, LinhaMunicipal>();

  try {
    for await (const registro of parser as AsyncIterable<string[]>) {
      const c = registro;
      if (!indices) {
        const cabecalho = c.map((campo) => campo.replace(/^\uFEFF/, ""));
        const col = (nome: string) => {
          const indice = cabecalho.indexOf(nome);
          if (indice < 0) throw new Error(`O CSV do TSE de 2024 não tem a coluna ${nome}.`);
          return indice;
        };
        indices = {
          ano: col("ANO_ELEICAO"),
          ue: col("SG_UE"),
          municipio: col("NM_UE"),
          cargo: col("DS_CARGO"),
          candidato: col("SQ_CANDIDATO"),
          urna: col("NM_URNA_CANDIDATO"),
          partido: col("SG_PARTIDO"),
          situacao: col("DS_SIT_TOT_TURNO"),
        };
        continue;
      }

      const cargo = INDICE_CARGO[c[indices.cargo] ?? ""];
      if (cargo === undefined || c[indices.ano] !== "2024" || !(c[indices.situacao] ?? "").startsWith("ELEITO")) {
        continue;
      }

      const sq = c[indices.candidato] ?? "";
      const ue = c[indices.ue] ?? "";
      const nome = (c[indices.urna] ?? "").trim();
      if (!/^\d+$/.test(sq) || !/^\d+$/.test(ue) || !nome) continue;

      const sigla = (c[indices.partido] ?? "").trim();
      pessoas.set(sq, [
        sq,
        ue,
        nomeProprio(nome),
        sigla ? (SIGLAS[sigla] ?? SIGLAS[sigla.toUpperCase()] ?? sigla) : "—",
        nomeProprio((c[indices.municipio] ?? "").trim()),
        uf,
        cargo,
      ]);
    }
  } finally {
    origem.destroy();
  }

  if (!indices) throw new Error(`O CSV do TSE de 2024 em ${uf} não contém cabeçalho.`);
  if (pessoas.size === 0) throw new Error(`O TSE não publicou eleitos municipais de 2024 em ${uf}.`);
  return [...pessoas.values()].sort((a, b) => a[2].localeCompare(b[2], "pt-BR") || a[4].localeCompare(b[4], "pt-BR"));
}

/** Uma entrada de cache por UF e grupo: cada uma fica bem abaixo do limite de 2 MB. */
const obterGrupo = unstable_cache(
  async (uf: string, grupo: GrupoMunicipal): Promise<LinhaMunicipal[]> => {
    const vereador = CARGOS_MUNICIPAIS.indexOf("Vereador(a)");
    const linhas = await carregarUf(uf);
    return linhas.filter((l) => (grupo === "vereadores" ? l[6] === vereador : l[6] !== vereador));
  },
  ["tse-municipais-2024-v2"],
  { revalidate: CACHE_SECONDS },
);

export const UFS_MUNICIPAIS = UFS.filter((uf) => uf !== "DF");

/** Prefeituras ou câmaras de uma UF; "BR" junta as do país inteiro (uma UF por vez). */
export async function buscarMunicipais(uf: string, grupo: GrupoMunicipal): Promise<LinhaMunicipal[]> {
  if (uf !== "BR") return obterGrupo(uf, grupo);
  const partes: LinhaMunicipal[][] = [];
  for (const sigla of UFS_MUNICIPAIS) partes.push(await obterGrupo(sigla, grupo));
  return partes.flat().sort((a, b) => a[2].localeCompare(b[2], "pt-BR") || a[5].localeCompare(b[5]));
}
