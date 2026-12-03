import type { Parlamentar } from "./parlamentares";
import { buscarEleitos2022, buscarEleitos2026 } from "./tse-snapshot";

export { UFS, nomeProprio } from "./tse";

/**
 * Lista original de eleitos que exercem o mandato estadual vigente em 2026.
 * Não reflete substituições ocorridas depois da eleição.
 */
export function buscarDeputadosEstaduais(uf: string): Promise<Parlamentar[]> {
  return buscarEleitos2022().then((pessoas) =>
    pessoas.filter(
      (pessoa) =>
        pessoa.uf === uf && (pessoa.cargo === "Deputado(a) estadual" || pessoa.cargo === "Deputado(a) distrital"),
    ),
  );
}

/** Deputados estaduais/distritais eleitos em 2026 para o mandato iniciado em 2027. */
export function buscarDeputadosEstaduaisEleitos2026(uf: string): Promise<Parlamentar[]> {
  return buscarEleitos2026().then((pessoas) =>
    pessoas.filter(
      (pessoa) =>
        pessoa.uf === uf && (pessoa.cargo === "Deputado(a) estadual" || pessoa.cargo === "Deputado(a) distrital"),
    ),
  );
}
