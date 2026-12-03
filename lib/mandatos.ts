import type { Parlamentar } from "./parlamentares";

function chave(pessoa: Parlamentar) {
  const nome = pessoa.nome.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  return `${pessoa.cargo}|${pessoa.uf}|${pessoa.municipio ?? ""}|${nome}`;
}

/** Reúne o mandato vigente e o próximo, sem duplicar pessoas reeleitas. */
export function combinarMandatos(atuais: Parlamentar[], eleitos: Parlamentar[]) {
  const resultado = new Map(atuais.map((pessoa) => [chave(pessoa), pessoa]));
  for (const eleito of eleitos) {
    const id = chave(eleito);
    const atual = resultado.get(id);
    resultado.set(id, atual ? { ...atual, ...eleito, id: atual.id } : eleito);
  }
  return [...resultado.values()];
}
