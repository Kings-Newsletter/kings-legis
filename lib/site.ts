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
  tagline: "Entenda quem decide e o que muda na sua vida",
  description:
    "Entenda quem decide, como as decisões públicas acontecem e o que pode mudar no seu cotidiano. Contexto, tramitação e fontes oficiais.",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "https://kingsnewsletter.com",
  newsletterUrl: process.env.NEXT_PUBLIC_NEWSLETTER_URL ?? "https://kingsnewsletter.com",
  editorialEmail: process.env.NEXT_PUBLIC_EDITORIAL_EMAIL ?? "contact@kingsnewsletter.com",
  locale: "pt_BR",
  lang: "pt-BR",
} as const;

/**
 * Navegação principal. No computador todos os destinos ficam na barra do topo. No
 * celular, os de `barra: "fixa"` ficam na barra de baixo e os demais abrem pelo
 * botão + do meio. `inclui` lista os caminhos que também acendem o item.
 */
export const nav = [
  { href: "/legis", label: "Início", descricao: "A última votação e o que vem por aí", inclui: [], barra: "fixa" },
  { href: "/legis/proposicoes", label: "Proposições", descricao: "Projetos em discussão na Câmara e no Senado", inclui: [], barra: "fixa" },
  { href: "/legis/agenda", label: "Pauta", descricao: "Sessões e reuniões do dia", inclui: [], barra: "mais" },
  { href: "/legis/representantes", label: "Quem decide", descricao: "Deputados, senadores e vereadores", inclui: ["/legis/politico", "/legis/ministros"], barra: "fixa" },
  { href: "/legis/ranking", label: "Ranking", descricao: "A nota de cada parlamentar", inclui: [], barra: "fixa" },
  { href: "/legis/partidos", label: "Partidos", descricao: "Bancadas e como votam", inclui: [], barra: "mais" },
] as const satisfies readonly { href: string; label: string; descricao: string; inclui: readonly string[]; barra: "fixa" | "mais" }[];

/** Atalhos que só aparecem na grade do botão + do celular, além dos destinos `mais`. */
export const navExtra = [
  { href: "/legis/como-atualizamos", label: "Como atualizamos", descricao: "De onde vêm os dados e de quanto em quanto tempo" },
] as const;

/** Monta URL absoluta a partir de um caminho interno (ex.: "/legis/agenda"). */
export function absoluteUrl(path = "/"): string {
  const base = site.url.replace(/\/+$/, "");
  return `${base}${path.startsWith("/") ? path : `/${path}`}`;
}
