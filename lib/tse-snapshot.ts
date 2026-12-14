import "server-only";

import { parse } from "csv-parse";
import { Readable } from "node:stream";
import { unstable_cache } from "@/src/compat/cache";

import type { Cargo, Parlamentar } from "./parlamentares";
import { ELEICAO_2022, ELEICAO_2026, nomeProprio, UFS } from "./tse";
import { extrairArquivoZip, lerCorpoResposta } from "./tse-zip";
import { fotoLocal } from "@/lib/foto-local";

const CACHE_SECONDS = 60 * 60 * 20;
const ARQUIVOS_CANDIDATOS = {
  2022: {
    eleicao: ELEICAO_2022,
    url: "https://cdn.tse.jus.br/estatistica/sead/odsele/consulta_cand/consulta_cand_2022.zip",
  },
  2026: {
    eleicao: ELEICAO_2026,
    url: "https://cdn.tse.jus.br/estatistica/sead/odsele/consulta_cand/consulta_cand_2026.zip",
  },
} as const;

const CARGOS: Record<string, Cargo> = {
  PRESIDENTE: "Presidente(a)",
  "VICE-PRESIDENTE": "Vice-presidente(a)",
  "DEPUTADO FEDERAL": "Deputado(a) federal",
  "DEPUTADO ESTADUAL": "Deputado(a) estadual",
  "DEPUTADO DISTRITAL": "Deputado(a) distrital",
  SENADOR: "Senador(a)",
  GOVERNADOR: "Governador(a)",
  "VICE-GOVERNADOR": "Vice-governador(a)",
};

interface CandidatoCsv {
  ANO_ELEICAO?: string;
  DS_CARGO?: string;
  DS_SIT_TOT_TURNO?: string;
  NM_URNA_CANDIDATO?: string;
  SG_PARTIDO?: string;
  SG_UF?: string;
  SQ_CANDIDATO?: string;
}

async function carregarEleitos(ano: 2022 | 2026): Promise<Parlamentar[]> {
  const configuracao = ARQUIVOS_CANDIDATOS[ano];
  const csvNacional = `consulta_cand_${ano}_BRASIL.csv`;
  const resposta = await fetch(configuracao.url, {
    headers: { Accept: "application/zip" },
    cache: "no-store",
    signal: AbortSignal.timeout(60000),
  });
  if (!resposta.ok) throw new Error(`TSE respondeu ${resposta.status} ao baixar candidatos de ${ano}.`);

  const parser = parse<CandidatoCsv>({
    bom: true,
    columns: true,
    delimiter: ";",
    encoding: "latin1",
    skip_empty_lines: true,
    trim: true,
  });
  const origem = Readable.from(
    extrairArquivoZip(lerCorpoResposta(resposta), csvNacional),
    { objectMode: false },
  );
  origem.on("error", (erro) => parser.destroy(erro));
  origem.pipe(parser);

  const pessoas = new Map<string, Parlamentar>();

  try {
    for await (const registro of parser) {
      const cargo = CARGOS[registro.DS_CARGO ?? ""];
      if (
        registro.ANO_ELEICAO !== String(ano) ||
        !cargo ||
        !registro.DS_SIT_TOT_TURNO?.startsWith("ELEITO")
      ) {
        continue;
      }

      const uf = registro.SG_UF ?? "";
      const candidatoId = registro.SQ_CANDIDATO ?? "";
      const nome = registro.NM_URNA_CANDIDATO?.trim() ?? "";
      const nacional = cargo === "Presidente(a)" || cargo === "Vice-presidente(a)";
      if (!(nacional ? uf === "BR" : UFS.includes(uf)) || !/^\d+$/.test(candidatoId) || !nome) {
        throw new Error(`O TSE publicou um candidato eleito de ${ano} sem UF, identificador ou nome válido.`);
      }

      const id = `tse-${ano}-${configuracao.eleicao.id}-${uf}-${candidatoId}`;
      pessoas.set(id, {
        id,
        nome: nomeProprio(nome),
        partido: registro.SG_PARTIDO?.trim() || "—",
        uf,
        cargo,
        foto: fotoLocal(`https://divulgacandcontas.tse.jus.br/divulga/rest/arquivo/img/${configuracao.eleicao.id}/${candidatoId}/${uf}`),
        url: `https://divulgacandcontas.tse.jus.br/divulga/#/candidato/${ano}/${configuracao.eleicao.id}/${uf}/${candidatoId}`,
        anoEleicao: ano,
        anoInicioMandato: ano + 1,
        anoFimMandato: ano + (cargo === "Senador(a)" ? 8 : 4),
      });
    }
  } finally {
    origem.destroy();
  }

  if (pessoas.size === 0) throw new Error(`O arquivo do TSE não contém eleitos para os cargos esperados em ${ano}.`);
  return [...pessoas.values()].sort(
    (a, b) => a.nome.localeCompare(b.nome, "pt-BR") || a.uf.localeCompare(b.uf) || a.cargo.localeCompare(b.cargo),
  );
}

const obterEleitos = unstable_cache(carregarEleitos, ["tse-eleitos-csv-v3"], {
  revalidate: CACHE_SECONDS,
});

export function buscarEleitos2022(): Promise<Parlamentar[]> {
  return obterEleitos(2022);
}

export function buscarEleitos2026(): Promise<Parlamentar[]> {
  return obterEleitos(2026);
}
