"use client";

import Link from "@/src/compat/link";
import { usePathname } from "@/src/compat/navigation";

import { nav, navExtra } from "@/lib/site";

const navIcons: Record<string, string> = {
  "/legis": "m3 10 9-7 9 7M5 9v12h14V9M9 21v-7h6v7",
  "/legis/proposicoes": "M8 3H5v18h14V3h-3M9 3h6v4H9zM8 11h8M8 15h8M8 19h5",
  "/legis/partidos":
    "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75",
  "/legis/representantes": "M3 21h18M5 21V7l7-4 7 4v14M9 10h.01M15 10h.01M9 14h.01M15 14h.01M10 21v-3h4v3",
  "/legis/agenda": "M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14H3V6a2 2 0 0 1 2-2z",
  "/legis/ranking": "M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3",
  "/legis/como-atualizamos": "M21 12a9 9 0 1 1-2.64-6.36M21 4v5h-5M12 7v5l3 2",
};

function Icone({ href, className = "site-nav-icon" }: { href: string; className?: string }) {
  return (
    <svg
      className={className}
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={navIcons[href]} />
    </svg>
  );
}

/** Última votação do plenário, mostrada em destaque no painel do botão +. */
export interface DestaqueMenu {
  href: string;
  sigla: string;
  titulo: string;
  data: string | null;
  aprovada: boolean;
  sim: number;
  nao: number;
}

/** Como o painel do + agrupa as seções. */
const GRUPOS: { titulo: string; hrefs: string[] }[] = [
  { titulo: "Acompanhar", hrefs: ["/legis", "/legis/proposicoes", "/legis/agenda"] },
  { titulo: "Quem decide", hrefs: ["/legis/representantes", "/legis/ranking", "/legis/partidos"] },
  { titulo: "Sobre os dados", hrefs: ["/legis/como-atualizamos"] },
];

const EXEMPLOS = ["Saúde", "Educação", "Segurança pública", "Impostos", "PEC"];

function Seta() {
  return (
    <svg className="site-grade-seta" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 6l6 6-6 6" />
    </svg>
  );
}

const estaEm = (pathname: string, href: string, inclui: readonly string[] = []) =>
  pathname === href ||
  (href !== "/legis" && pathname.startsWith(`${href}/`)) ||
  inclui.some((c) => pathname === c || pathname.startsWith(`${c}/`));

/**
 * Computador: todos os destinos na barra do topo.
 * Celular: barra de baixo com quatro destinos e um botão + no meio, que abre a grade
 * com os demais (a abertura fica no public/scripts/site.js).
 */
export function SiteNavigation({ votacao = null }: { votacao?: DestaqueMenu | null }) {
  const pathname = usePathname();
  const fixos = nav.filter((item) => item.barra === "fixa");
  const meio = Math.ceil(fixos.length / 2);
  const escondidos = [...nav.filter((item) => item.barra === "mais"), ...navExtra];
  const gradeAtiva = escondidos.some((item) => estaEm(pathname, item.href));
  const todos: { href: string; label: string; descricao: string; inclui?: readonly string[] }[] = [...nav, ...navExtra];

  return (
    <>
      <nav className="site-nav" aria-label="Principal">
        {nav.map((item) => {
          const link = (
            <Link
              key={item.href}
              href={item.href}
              data-barra={item.barra}
              data-inclui={item.inclui.join(" ") || undefined}
              aria-current={estaEm(pathname, item.href, item.inclui) ? "page" : undefined}
            >
              <Icone href={item.href} />
              <span>{item.label}</span>
            </Link>
          );
          // O botão + entra depois da metade dos destinos fixos.
          if (item.barra === "fixa" && fixos.indexOf(item) === meio - 1) {
            return [
              link,
              <button
                key="mais"
                type="button"
                className={`site-nav-mais${gradeAtiva ? " tem-ativo" : ""}`}
                aria-controls="site-grade"
                aria-expanded="false"
                aria-label="Mais seções"
              >
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                  <path d="M12 5v14M5 12h14" />
                </svg>
              </button>,
            ];
          }
          return link;
        })}
      </nav>
      <div className="site-grade" id="site-grade" role="dialog" aria-modal="true" aria-label="Mais seções" hidden>
        <div className="site-grade-painel">
          <form className="site-grade-busca" action="/legis/proposicoes" method="get" role="search">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
            <input type="search" name="q" placeholder="Buscar projeto por tema ou número" aria-label="Buscar projeto por tema ou número" enterKeyHint="search" />
          </form>
          <p className="site-grade-exemplos">
            Ex.:{" "}
            {EXEMPLOS.map((e, i) => (
              <span key={e}>
                {i > 0 && ", "}
                <Link href={`/legis/proposicoes?q=${encodeURIComponent(e)}`}>{e}</Link>
              </span>
            ))}
          </p>

          {votacao && (
            <Link className="site-grade-destaque" href={votacao.href}>
              <span className="site-grade-destaque-meta">
                Última votação na Câmara{votacao.data ? `, ${votacao.data}` : ""}
              </span>
              <strong>{votacao.titulo}</strong>
              <span className="site-grade-placar">
                <span className={votacao.aprovada ? "aprovada" : "rejeitada"}>{votacao.aprovada ? "Aprovada" : "Rejeitada"}</span>
                <span>
                  {votacao.sim} sim, {votacao.nao} não
                </span>
              </span>
              <span className="site-grade-destaque-rodape">
                Ver {votacao.sigla}
                <Seta />
              </span>
            </Link>
          )}

          {GRUPOS.map((grupo) => (
            <section key={grupo.titulo} className="site-grade-grupo" aria-label={grupo.titulo}>
              <h2>{grupo.titulo}</h2>
              <ul>
                {grupo.hrefs.map((href) => {
                  const item = todos.find((t) => t.href === href);
                  if (!item) return null;
                  return (
                    <li key={href}>
                      <Link
                        className="site-grade-item"
                        href={href}
                        data-inclui={item.inclui?.join(" ") || undefined}
                        aria-current={estaEm(pathname, href, item.inclui) ? "page" : undefined}>
                        <span className="site-grade-icone">
                          <Icone href={href} className="" />
                        </span>
                        <span className="site-grade-texto">
                          <strong>{item.label}</strong>
                          <small>{item.descricao}</small>
                        </span>
                        <Seta />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </>
  );
}
