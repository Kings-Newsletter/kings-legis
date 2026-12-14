import type { Cargo, Parlamentar } from "./parlamentares";
import { fotoLocal } from "@/lib/foto-local";

/**
 * Eleitos municipais de 2024 em formato compacto, para caber no cache e viajar
 * leve até o navegador (milhares de vereadores por UF). `expandirMunicipal`
 * remonta o registro completo, com a mesma forma de id usada no resto do site.
 */

export const ELEICAO_MUNICIPAL = { ano: 2024, id: "2045202024" } as const;

export type GrupoMunicipal = "prefeitura" | "vereadores";

/** Ordem dos cargos no campo `cargo` da linha compacta. */
export const CARGOS_MUNICIPAIS = ["Prefeito(a)", "Vice-prefeito(a)", "Vereador(a)"] as const satisfies readonly Cargo[];

/** [id do candidato no TSE, código TSE do município, nome de urna, partido, município, UF, índice do cargo] */
export type LinhaMunicipal = [string, string, string, string, string, string, number];

export interface MunicipaisResponse {
  uf: string;
  grupo: GrupoMunicipal;
  eleicao: 2024;
  linhas: LinhaMunicipal[];
  fonte: string;
}

export function expandirMunicipal([sq, ue, nome, partido, municipio, uf, cargo]: LinhaMunicipal): Parlamentar {
  const { ano, id } = ELEICAO_MUNICIPAL;
  return {
    id: `tse-${ano}-${id}-${ue}-${sq}`,
    nome,
    partido,
    uf,
    municipio,
    cargo: CARGOS_MUNICIPAIS[cargo] ?? "Vereador(a)",
    foto: fotoLocal(`https://divulgacandcontas.tse.jus.br/divulga/rest/arquivo/img/${id}/${sq}/${ue}`),
    url: `https://divulgacandcontas.tse.jus.br/divulga/#/candidato/${ano}/${id}/${ue}/${sq}`,
    anoEleicao: ano,
    anoInicioMandato: ano + 1,
    anoFimMandato: ano + 4,
  };
}

export function ehRespostaMunicipais(valor: unknown): valor is MunicipaisResponse {
  if (typeof valor !== "object" || valor === null) return false;
  const v = valor as Record<string, unknown>;
  return (
    typeof v.uf === "string" &&
    (v.grupo === "prefeitura" || v.grupo === "vereadores") &&
    v.eleicao === 2024 &&
    typeof v.fonte === "string" &&
    Array.isArray(v.linhas) &&
    v.linhas.every(
      (l) =>
        Array.isArray(l) &&
        l.length === 7 &&
        l.slice(0, 6).every((c) => typeof c === "string") &&
        typeof l[6] === "number",
    )
  );
}
