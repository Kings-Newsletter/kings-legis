"use client";

import Link from "@/src/compat/link";

import { nav, navExtra } from "@/lib/site";

/**
 * Navegação no padrão da família Kings (o mesmo de King's Finance e King's Economy):
 * - computador (> 900px): links das seções, seletor "Família Kings", Buscar e Menu;
 * - celular (<= 900px): barra fixa no rodapé com dois atalhos de cada lado do botão Explorar.
 * O painel é um só para o Menu e o Explorar.
 *
 * Este componente não vira ilha (ver SEM_ILHA em build-islands.mjs): sai pronto do servidor e
 * o comportamento (abrir, fechar, item ativo) fica em public/scripts/site.js. Por isso o
 * aria-current é marcado lá, com o caminho real da página.
 */

/** Ícones no traço do lucide (24×24, stroke 2), desenhados inline para não carregar biblioteca. */
const ICONES = {
  inicio: "m3 10 9-7 9 7M5 9v12h14V9M9 21v-7h6v7",
  proposicoes: "M8 3H5v18h14V3h-3M9 3h6v4H9zM8 11h8M8 15h8M8 19h5",
  partidos:
    "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75",
  representantes: "M3 21h18M5 21V7l7-4 7 4v14M9 10h.01M15 10h.01M9 14h.01M15 14h.01M10 21v-3h4v3",
  agenda: "M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v14H3V6a2 2 0 0 1 2-2z",
  ranking: "M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3",
  atualizamos: "M21 12a9 9 0 1 1-2.64-6.36M21 4v5h-5M12 7v5l3 2",
  busca: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-3.5-3.5",
  menu: "M4 6h16M4 12h16M4 18h16",
  mais: "M12 5v14M5 12h14",
  seta: "m9 18 6-6-6-6",
  abaixo: "m6 9 6 6 6-6",
  check: "M20 6 9 17l-5-5",
  coroa: "M2 4l3 12h14l3-12-6 7-4-7-4 7-6-7zM5 20h14",
  carta: "M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM22 7l-10 6L2 7",
  economia: "M22 7 13.5 15.5 8.5 10.5 2 17M16 7h6v6",
  balanca:
    "M16 16l3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1zM2 16l3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1zM7 21h10M12 3v18M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2",
  trofeu: "M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3",
  cofre:
    "M19 5c-1.5 0-2.8 1.4-3 2-3.5-1.5-11-.3-11 5 0 1.8 0 3 2 4.5V20h4v-2h3v2h4v-4c1-.5 1.7-1 2-2h2v-4h-2c0-1-.5-1.5-1-2V5zM2 9v1c0 1.1.9 2 2 2h1M16 11h.01",
  tema: "M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9z",
} as const;

type NomeIcone = keyof typeof ICONES;

function Icone({ nome, tamanho = 20, className }: { nome: NomeIcone; tamanho?: number; className?: string }) {
  return (
    <svg
      className={className}
      width={tamanho}
      height={tamanho}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={ICONES[nome]} />
    </svg>
  );
}

const ICONE_DA_SECAO: Record<string, NomeIcone> = {
  "/legis": "inicio",
  "/legis/proposicoes": "proposicoes",
  "/legis/agenda": "agenda",
  "/legis/representantes": "representantes",
  "/legis/ranking": "ranking",
  "/legis/partidos": "partidos",
  "/legis/como-atualizamos": "atualizamos",
};

/** Última votação do plenário, mostrada em destaque no painel. */
export interface DestaqueMenu {
  href: string;
  sigla: string;
  titulo: string;
  data: string | null;
  aprovada: boolean;
  sim: number;
  nao: number;
}

type Secao = { href: string; label: string; descricao: string; inclui?: readonly string[] };
const TODAS: Secao[] = [...nav, ...navExtra];
const secao = (href: string) => TODAS.find((s) => s.href === href)!;

/**
 * Links em linha na navbar do computador. `prioridade` decide quem sai primeiro quando a
 * largura aperta (3 some antes de 2; 1 nunca some): ver .kn-link[data-prioridade] no CSS.
 */
const PRINCIPAIS: { href: string; prioridade: 1 | 2 | 3 }[] = [
  { href: "/legis", prioridade: 1 },
  { href: "/legis/proposicoes", prioridade: 1 },
  { href: "/legis/representantes", prioridade: 1 },
  { href: "/legis/ranking", prioridade: 2 },
  { href: "/legis/agenda", prioridade: 3 },
  { href: "/legis/partidos", prioridade: 3 },
];

/** Barra inferior do celular: dois atalhos de cada lado do Explorar. */
const BARRA_ESQUERDA = [
  { href: "/legis", label: "Início" },
  { href: "/legis/proposicoes", label: "Projetos" },
];
const BARRA_DIREITA = [
  { href: "/legis/representantes", label: "Quem decide" },
  { href: "/legis/ranking", label: "Ranking" },
];

/** Como o painel agrupa as seções. */
const GRUPOS: { titulo: string; hrefs: string[] }[] = [
  { titulo: "Acompanhar", hrefs: ["/legis", "/legis/proposicoes", "/legis/agenda"] },
  { titulo: "Quem decide", hrefs: ["/legis/representantes", "/legis/ranking", "/legis/partidos"] },
  { titulo: "Sobre os dados", hrefs: ["/legis/como-atualizamos"] },
];

/** Chips de atalho do painel: buscas prontas por tema. */
const CHIPS = ["Saúde", "Educação", "Segurança pública", "Impostos", "PEC"];

/** Sites da família Kings, todos sob kingsnewsletter.com. */
const FAMILIA: { nome: string; descricao: string; href: string; icone: NomeIcone; atual?: boolean }[] = [
  { nome: "King's Newsletter", descricao: "A newsletter da família", href: "https://kingsnewsletter.com/", icone: "carta" },
  { nome: "King's Economy", descricao: "Economia explicada do zero", href: "https://kingsnewsletter.com/economy", icone: "economia" },
  { nome: "King's Legis", descricao: "Quem decide e o que muda na sua vida", href: "https://kingsnewsletter.com/legis", icone: "balanca", atual: true },
  { nome: "King's Sports", descricao: "Esporte", href: "https://kingsnewsletter.com/sports", icone: "trofeu" },
  { nome: "King's Finance", descricao: "Seu dinheiro no dia a dia", href: "https://kingsnewsletter.com/finance", icone: "cofre" },
];

export const PAINEL_ID = "kn-painel";

/** Atributos que o site.js usa para marcar o item ativo (aria-current) com o caminho real. */
function dadosDeRota(href: string) {
  const inclui = secao(href)?.inclui;
  return { "data-rota": href, "data-inclui": inclui?.length ? inclui.join(" ") : undefined };
}

function ListaFamilia({ compacta = false }: { compacta?: boolean }) {
  return (
    <ul className={compacta ? "kn-familia kn-familia-compacta" : "kn-familia"}>
      {FAMILIA.map((site) => (
        <li key={site.href}>
          <a href={site.href} aria-current={site.atual ? "page" : undefined}>
            <span className="kn-familia-icone">
              <Icone nome={site.icone} tamanho={18} />
            </span>
            <span className="kn-familia-texto">
              <strong translate="no">{site.nome}</strong>
              <span>{site.descricao}</span>
            </span>
            {site.atual ? (
              <span className="kn-familia-aqui">
                <Icone nome="check" tamanho={14} />
                <span className="kn-familia-aqui-texto">Você está aqui</span>
              </span>
            ) : (
              <Icone nome="seta" tamanho={16} className="kn-seta" />
            )}
          </a>
        </li>
      ))}
    </ul>
  );
}

/** Links das seções e seletor da família, em linha na navbar do computador. */
export function NavegacaoTopo() {
  return (
    <>
      <nav className="kn-links" aria-label="Principal">
        {PRINCIPAIS.map(({ href, prioridade }) => (
          <Link key={href} href={href} className="kn-link" data-prioridade={prioridade} {...dadosDeRota(href)}>
            {secao(href).label}
          </Link>
        ))}
      </nav>
      <div className="kn-acoes">
        <div className="kn-familia-seletor" data-familia>
          <button type="button" className="kn-familia-botao" aria-expanded="false" aria-controls="kn-familia-lista">
            <Icone nome="coroa" tamanho={15} />
            <span>Família Kings</span>
            <Icone nome="abaixo" tamanho={15} className="kn-familia-chevron" />
          </button>
          <div id="kn-familia-lista" className="kn-familia-pop" hidden>
            <ListaFamilia compacta />
          </div>
        </div>
        <button type="button" className="kn-botao kn-botao-buscar" data-painel-abrir="busca" aria-controls={PAINEL_ID} aria-expanded="false">
          <Icone nome="busca" tamanho={18} />
          <span>Buscar</span>
        </button>
        <button type="button" className="kn-botao kn-botao-menu" data-painel-abrir="menu" aria-controls={PAINEL_ID} aria-expanded="false">
          <Icone nome="menu" tamanho={18} />
          <span>Menu</span>
        </button>
      </div>
    </>
  );
}

/** Painel único: Menu do computador e Explorar do celular. */
export function PainelExplorar({ votacao = null }: { votacao?: DestaqueMenu | null }) {
  return (
    <div className="kn-painel" id={PAINEL_ID} role="dialog" aria-modal="false" aria-label="Explorar o King's Legis" hidden>
      <div className="kn-painel-conteudo">
        <form className="kn-busca" action="/legis/proposicoes" method="get" role="search">
          <Icone nome="busca" tamanho={20} />
          <input
            type="search"
            name="q"
            placeholder="Buscar projeto por tema ou número"
            aria-label="Buscar projeto por tema ou número"
            enterKeyHint="search"
            autoComplete="off"
          />
          <button type="submit" className="kn-busca-enviar">
            Buscar
          </button>
        </form>

        <ul className="kn-chips" aria-label="Buscas rápidas">
          {CHIPS.map((tema) => (
            <li key={tema}>
              <Link href={`/legis/proposicoes?q=${encodeURIComponent(tema)}`} className="kn-chip">
                <Icone nome="busca" tamanho={14} />
                {tema}
              </Link>
            </li>
          ))}
        </ul>

        <div className="kn-painel-grade">
          {votacao && (
            <Link className="kn-cartao kn-destaque" href={votacao.href}>
              <span className="kn-destaque-meta">Última votação na Câmara{votacao.data ? `, ${votacao.data}` : ""}</span>
              <strong>{votacao.titulo}</strong>
              <span className="kn-placar">
                <span className={votacao.aprovada ? "aprovada" : "rejeitada"}>{votacao.aprovada ? "Aprovada" : "Rejeitada"}</span>
                <span>
                  {votacao.sim} sim, {votacao.nao} não
                </span>
              </span>
              <span className="kn-destaque-rodape">
                Ver {votacao.sigla}
                <Icone nome="seta" tamanho={16} />
              </span>
            </Link>
          )}

          {GRUPOS.map((grupo) => (
            <section key={grupo.titulo} className="kn-cartao kn-grupo" aria-labelledby={`kn-grupo-${grupo.hrefs[0]!.replace(/\W+/g, "-")}`}>
              <h2 id={`kn-grupo-${grupo.hrefs[0]!.replace(/\W+/g, "-")}`}>{grupo.titulo}</h2>
              <ul>
                {grupo.hrefs.map((href) => {
                  const item = secao(href);
                  return (
                    <li key={href}>
                      <Link className="kn-item" href={href} {...dadosDeRota(href)}>
                        <span className="kn-item-icone">
                          <Icone nome={ICONE_DA_SECAO[href] ?? "seta"} tamanho={20} />
                        </span>
                        <span className="kn-item-texto">
                          <strong>{item.label}</strong>
                          <small>{item.descricao}</small>
                        </span>
                        <Icone nome="seta" tamanho={16} className="kn-seta" />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}

          <section className="kn-cartao kn-grupo kn-grupo-familia" aria-labelledby="kn-grupo-familia">
            <h2 id="kn-grupo-familia">Família Kings</h2>
            <ListaFamilia />
          </section>

          <section className="kn-cartao kn-grupo kn-grupo-tema" aria-labelledby="kn-grupo-tema">
            <h2 id="kn-grupo-tema">Aparência</h2>
            <button type="button" className="kn-item kn-tema" data-tema-botao aria-label="Mudar para o tema escuro">
              <span className="kn-item-icone">
                <Icone nome="tema" tamanho={20} />
              </span>
              <span className="kn-item-texto">
                <strong>Tema claro ou escuro</strong>
                <small>Segue o sistema até você escolher</small>
              </span>
            </button>
          </section>
        </div>
      </div>
    </div>
  );
}

/** Barra fixa no rodapé do celular. */
export function BarraInferior() {
  const atalho = ({ href, label }: { href: string; label: string }) => (
    <Link key={href} href={href} className="kn-barra-item" {...dadosDeRota(href)}>
      <span className="kn-barra-icone">
        <Icone nome={ICONE_DA_SECAO[href]!} tamanho={20} />
      </span>
      <span className="kn-barra-rotulo">{label}</span>
    </Link>
  );
  return (
    <nav className="kn-barra" aria-label="Atalhos">
      {BARRA_ESQUERDA.map(atalho)}
      <button type="button" className="kn-explorar" data-painel-abrir="explorar" aria-controls={PAINEL_ID} aria-expanded="false">
        <span className="kn-explorar-bola">
          <Icone nome="mais" tamanho={26} />
        </span>
        <span className="kn-barra-rotulo" data-rotulo-explorar>
          Explorar
        </span>
      </button>
      {BARRA_DIREITA.map(atalho)}
    </nav>
  );
}
