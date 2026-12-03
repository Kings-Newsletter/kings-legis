/**
 * Configuração central do portal. Identidade, URLs e navegação ficam aqui para
 * serem reutilizadas por páginas, SEO e componentes.
 *
 */

export const site = {
  name: "King's Legis",
  logo: "/brand/logo-kings-legis.png",
  brandMark: "/brand/icon-kings-legis.png",
  icon: "/favicon.png",
  tagline: "Cada decisão do Congresso, da proposta à lei",
  description:
    "Acompanhe em que etapa está cada proposição, o que entra em pauta na Câmara e no Senado e quem decide, com a fonte oficial em cada item.",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "https://kingsnewsletter.com",
  newsletterUrl: process.env.NEXT_PUBLIC_NEWSLETTER_URL ?? "https://kingsnewsletter.com",
  editorialEmail: process.env.NEXT_PUBLIC_EDITORIAL_EMAIL ?? "contact@kingsnewsletter.com",
  locale: "pt_BR",
  lang: "pt-BR",
} as const;

/**
 * Navegação principal: o foco é o que está sendo decidido (proposições e pauta).
 * Pessoas, ranking e perfis ficam agrupados em "Quem decide"; `inclui` lista os
 * caminhos que também acendem o item.
 */
export const nav = [
  { href: "/legis", label: "Início", inclui: [] },
  { href: "/legis/proposicoes", label: "Proposições", inclui: [] },
  { href: "/legis/agenda", label: "Pauta", inclui: [] },
  {
    href: "/legis/representantes",
    label: "Quem decide",
    inclui: ["/legis/ranking", "/legis/politico", "/legis/ministros"],
  },
  { href: "/legis/partidos", label: "Partidos", inclui: [] },
] as const satisfies readonly { href: string; label: string; inclui: readonly string[] }[];

/** Monta URL absoluta a partir de um caminho interno (ex.: "/legis/agenda"). */
export function absoluteUrl(path = "/"): string {
  const base = site.url.replace(/\/+$/, "");
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}
