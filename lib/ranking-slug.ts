export function slugRankingNome(nome: string) {
  return nome
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function nomeDoSlugRanking(slug: string) {
  return slug.replace(/-/g, " ");
}
