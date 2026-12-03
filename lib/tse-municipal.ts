import "server-only";

import { unzipSync } from "fflate";
import { unstable_cache } from "next/cache";

import { CARGOS_MUNICIPAIS, type GrupoMunicipal, type LinhaMunicipal } from "./municipais";
import { nomeProprio, UFS } from "./tse";

/**
 * Prefeitos, vices e vereadores eleitos em 2024 (mandato 2025–2028), a partir do
 * arquivo aberto de candidaturas do TSE. O pacote tem ~80 MB: fica em memória por
 * alguns minutos para que as UFs pedidas em sequência não o baixem de novo, e cada
 * UF é lida sozinha do zip para não descompactar o país inteiro de uma vez.
 */

const URL_2024 = "https://cdn.tse.jus.br/estatistica/sead/odsele/consulta_cand/consulta_cand_2024.zip";
export const FONTE_MUNICIPAL = "https://dadosabertos.tse.jus.br/dataset/candidatos-2024";
const CACHE_SECONDS = 60 * 60 * 24 * 7;
const PACOTE_EM_MEMORIA_MS = 10 * 60 * 1000;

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

/** Campos de uma linha do TSE: `"a";"b";"c"`, com aspas duplicadas para escapar. */
function campos(linha: string): string[] {
  const saida: string[] = [];
  let atual = "";
  let aspas = false;
  for (let i = 0; i < linha.length; i++) {
    const c = linha[i];
    if (aspas) {
      if (c === '"') {
        if (linha[i + 1] === '"') {
          atual += '"';
          i++;
        } else aspas = false;
      } else atual += c;
    } else if (c === '"') aspas = true;
    else if (c === ";") {
      saida.push(atual);
      atual = "";
    } else atual += c;
  }
  saida.push(atual);
  return saida;
}

async function carregarUf(uf: string): Promise<LinhaMunicipal[]> {
  const zip = await baixarPacote();
  const nomeArquivo = `consulta_cand_2024_${uf}.csv`;
  const arquivo = unzipSync(zip, { filter: (f) => f.name === nomeArquivo })[nomeArquivo];
  if (!arquivo) throw new Error(`O arquivo ${nomeArquivo} não existe no pacote de candidatos do TSE.`);

  const texto = new TextDecoder("latin1").decode(arquivo);
  const linhas = texto.split(/\r?\n/);
  const cabecalho = campos(linhas[0] ?? "").map((c) => c.replace(/^﻿/, ""));
  const col = (nome: string) => {
    const i = cabecalho.indexOf(nome);
    if (i < 0) throw new Error(`O CSV do TSE de 2024 não tem a coluna ${nome}.`);
    return i;
  };
  const iAno = col("ANO_ELEICAO");
  const iUe = col("SG_UE");
  const iMunicipio = col("NM_UE");
  const iCargo = col("DS_CARGO");
  const iSq = col("SQ_CANDIDATO");
  const iUrna = col("NM_URNA_CANDIDATO");
  const iPartido = col("SG_PARTIDO");
  const iSituacao = col("DS_SIT_TOT_TURNO");

  const pessoas = new Map<string, LinhaMunicipal>();
  for (let n = 1; n < linhas.length; n++) {
    const linha = linhas[n]!;
    // Corte barato antes de separar os campos: só eleitos interessam.
    if (!linha.includes('"ELEITO')) continue;
    const c = campos(linha);
    const cargo = INDICE_CARGO[c[iCargo] ?? ""];
    if (cargo === undefined || c[iAno] !== "2024" || !(c[iSituacao] ?? "").startsWith("ELEITO")) continue;
    const sq = c[iSq] ?? "";
    const ue = c[iUe] ?? "";
    const nome = (c[iUrna] ?? "").trim();
    if (!/^\d+$/.test(sq) || !/^\d+$/.test(ue) || !nome) continue;
    const sigla = (c[iPartido] ?? "").trim();
    pessoas.set(sq, [
      sq,
      ue,
      nomeProprio(nome),
      sigla ? (SIGLAS[sigla] ?? SIGLAS[sigla.toUpperCase()] ?? sigla) : "—",
      nomeProprio((c[iMunicipio] ?? "").trim()),
      uf,
      cargo,
    ]);
  }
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
  ["tse-municipais-2024-v1"],
  { revalidate: CACHE_SECONDS },
);

export const UFS_MUNICIPAIS = UFS.filter((uf) => uf !== "DF");

/** Prefeituras ou câmaras de uma UF; "BR" junta as do país inteiro, UF por UF (cada uma no seu cache). */
export async function buscarMunicipais(uf: string, grupo: GrupoMunicipal): Promise<LinhaMunicipal[]> {
  if (uf !== "BR") return obterGrupo(uf, grupo);
  const partes: LinhaMunicipal[][] = [];
  // Em sequência: cada UF descompacta o seu CSV, e várias ao mesmo tempo estouram a memória.
  for (const sigla of UFS_MUNICIPAIS) partes.push(await obterGrupo(sigla, grupo));
  return partes.flat().sort((a, b) => a[2].localeCompare(b[2], "pt-BR") || a[5].localeCompare(b[5]));
}
