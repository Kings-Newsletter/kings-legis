import type { Metadata } from "@/src/types/metadata";
import Link from "@/src/compat/link";
import { notFound, permanentRedirect } from "@/src/compat/navigation";

import { LogoPartido } from "@/components/partidos/logo-partido";
import { SobrePartido } from "@/components/partidos/sobre-partido";
import { SobrePartidoCliente } from "@/components/partidos/sobre-partido-cliente";
import { AbasPerfil, type AbaPerfil } from "@/components/ranking/abas-perfil";
import { CriteriosPorAno } from "@/components/ranking/criterios-nota";
import { COR_PARTIDO } from "@/lib/bancadas";
import { descricaoCampo } from "@/lib/ideologia";
import type { Parlamentar } from "@/lib/parlamentares";
import {
  buscarNotaPartido,
  buscarPoliticosPartido,
  buscarWikipedia,
  partidoDoSlug,
  slugPartido,
} from "@/lib/partido-dados";
import { absoluteUrl } from "@/lib/site";

/** Nota e bancadas mudam pouco ao longo do dia; a história vem com cache semanal. */
export const revalidate = 21600;
export const maxDuration = 60;

type Props = { params: Promise<{ sigla: string }> };

async function carregarPartido(params: Props["params"]) {
  const { sigla } = await params;
  const partido = partidoDoSlug(sigla);
  if (!partido) return null;
  if (sigla !== slugPartido(partido.sigla)) permanentRedirect(`/legis/partidos/${slugPartido(partido.sigla)}`);
  return partido;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const partido = await carregarPartido(params);
  if (!partido) return { title: "Partido não encontrado" };
  return {
    title: `${partido.sigla}: ${partido.nome}`,
    description: `Nota no Ranking dos Políticos, história, direção, políticos em exercício e desempenho eleitoral do ${partido.nome} (${partido.sigla}).`,
    alternates: { canonical: absoluteUrl(`/legis/partidos/${slugPartido(partido.sigla)}`) },
  };
}

const notaBr = (n: number) => n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const NUM = new Intl.NumberFormat("pt-BR");

const ORDEM_CARGOS = [
  "Presidente(a)",
  "Vice-presidente(a)",
  "Governador(a)",
  "Vice-governador(a)",
  "Senador(a)",
  "Deputado(a) federal",
  "Deputado(a) estadual",
  "Deputado(a) distrital",
] as const;

const PLURAL: Record<string, string> = {
  "Presidente(a)": "Presidência da República",
  "Vice-presidente(a)": "Vice-presidência",
  "Governador(a)": "Governadores",
  "Vice-governador(a)": "Vice-governadores",
  "Senador(a)": "Senadores",
  "Deputado(a) federal": "Deputados federais",
  "Deputado(a) estadual": "Deputados estaduais",
  "Deputado(a) distrital": "Deputados distritais",
};

function contarPorCargo(lista: Parlamentar[]) {
  const c = new Map<string, number>();
  for (const p of lista) c.set(p.cargo, (c.get(p.cargo) ?? 0) + 1);
  return c;
}

export default async function PaginaPartido({ params }: Props) {
  const partido = await carregarPartido(params);
  if (!partido) notFound();

  const [nota, wiki, politicos] = await Promise.all([
    buscarNotaPartido(partido).catch((erro) => {
      console.error("[partido] Ranking indisponível", partido.sigla, erro);
      return null;
    }),
    buscarWikipedia(partido).catch((erro) => {
      console.error("[partido] Wikipédia indisponível", partido.sigla, erro);
      return null;
    }),
    buscarPoliticosPartido(partido),
  ]);

  const cor = COR_PARTIDO[partido.sigla] ?? "#9aa5b1";
  const atuaisPorCargo = contarPorCargo(politicos.atuais);
  const preenchimento = nota?.nota != null ? Math.max(0, Math.min(100, nota.nota * 10)) : 0;
  const presidente = wiki?.presidente ?? null;
  const fundacao = wiki?.campos.find((c) => c.rotulo === "Fundação")?.valor;

  const abas: AbaPerfil[] = [
    {
      id: "sobre",
      rotulo: "Sobre o partido",
      conteudo: wiki ? (
        <SobrePartido wiki={wiki} />
      ) : (
        <SobrePartidoCliente
          slug={slugPartido(partido.sigla)}
          sigla={partido.sigla}
          urlArtigo={`https://pt.wikipedia.org/wiki/${encodeURIComponent(partido.wikipedia.replace(/ /g, "_"))}`}
        />
      ),
    },
    {
      id: "politicos",
      rotulo: "Políticos e cargos",
      conteudo: <Politicos politicos={politicos} cor={cor} />,
    },
    {
      id: "historico",
      rotulo: "Histórico eleitoral",
      conteudo: <Historico politicos={politicos} nota={nota} />,
    },
  ];

  return (
    <div className="container pagina rk-pagina pagina-partido" style={{ ["--partido" as string]: cor }}>
      <nav className="politico-volta">
        <Link href="/legis/partidos">← Partidos</Link>
      </nav>

      <header className="rk-hero politico-hero">
        <div className="rk-identidade">
          <span className="partido-hero-logo">
            <LogoPartido sigla={partido.sigla} cor={cor} />
          </span>
          <div className="rk-identidade-texto">
            <span className="eyebrow">Partido político{partido.numero ? ` · nº ${partido.numero}` : ""}</span>
            <h1>{partido.sigla}</h1>
            <p className="muted partido-hero-nome">{partido.nome}</p>
            <div className="rk-etiquetas">
              <span className="rk-etiqueta politico-etiqueta-partido">
                <i aria-hidden="true" />
                {descricaoCampo(partido.sigla)}
              </span>
              {presidente && <span className="rk-etiqueta">Presidente: {presidente}</span>}
              {fundacao && <span className="rk-etiqueta">Fundado em {fundacao.replace(/\s*\(.*$/, "")}</span>}
            </div>
            <dl className="rk-contatos partido-numeros">
              {ORDEM_CARGOS.filter((c) => atuaisPorCargo.get(c)).map((c) => (
                <div key={c}>
                  <dt>{PLURAL[c]}</dt>
                  <dd>{NUM.format(atuaisPorCargo.get(c)!)}</dd>
                </div>
              ))}
              {politicos.eleitos2026.length > 0 && (
                <div>
                  <dt>Eleitos em 2026</dt>
                  <dd>
                    <a href="#politicos">{NUM.format(politicos.eleitos2026.length)}</a>
                  </dd>
                </div>
              )}
              {politicos.municipais?.prefeitos != null && (
                <div>
                  <dt>Prefeitos (2024)</dt>
                  <dd>{NUM.format(politicos.municipais.prefeitos)}</dd>
                </div>
              )}
              {politicos.municipais?.vereadores != null && (
                <div>
                  <dt>Vereadores (2024)</dt>
                  <dd>{NUM.format(politicos.municipais.vereadores)}</dd>
                </div>
              )}
            </dl>
          </div>
        </div>

        <div className="rk-placar">
          <div
            className="rk-anel"
            style={{ "--rk-preenchimento": `${preenchimento}%` } as React.CSSProperties}
            role="img"
            aria-label={nota?.nota != null ? `Nota ${notaBr(nota.nota)} de 10 no Ranking dos Políticos` : "Sem nota publicada"}
          >
            <span>
              <strong>{nota?.nota != null ? notaBr(nota.nota) : "—"}</strong>
              <small>pontos</small>
            </span>
          </div>
          <div className="rk-placar-detalhes">
            {nota ? (
              <>
                <p>
                  <strong>{nota.posicao}º</strong> de {nota.total} partidos
                </p>
                <p className="rk-placar-ano">
                  Média de {nota.deputados} {nota.deputados === 1 ? "deputado" : "deputados"} e {nota.senadores}{" "}
                  {nota.senadores === 1 ? "senador" : "senadores"} avaliados
                </p>
              </>
            ) : (
              <p className="rk-placar-ano">O Ranking dos Políticos não publica nota para este partido.</p>
            )}
          </div>
        </div>
      </header>

      {nota && nota.anos.some((a) => a.pontuacao != null) && (
        <section className="rk-cartao partido-nota" aria-labelledby="partido-nota-titulo">
          <div className="rk-cabecalho-secao">
            <h2 id="partido-nota-titulo" className="rk-titulo-secao">Nota no Ranking dos Políticos</h2>
            <span className="muted small">Média da bancada no Congresso, por critério</span>
          </div>
          <div className="partido-nota-grade">
            <CriteriosPorAno anos={nota.anos} />
            <div>
              <h3 className="rk-criterios-grupo">Nota por ano</h3>
              <ul className="partido-anos">
                {nota.anos
                  .filter((a) => a.pontuacao != null)
                  .map((a) => (
                    <li key={a.ano} title={`${a.ano}: ${notaBr(a.pontuacao!)}`}>
                      <span>{a.ano}</span>
                      <span className="partido-anos-trilho" aria-hidden="true">
                        <span style={{ width: `${Math.max(0, Math.min(100, a.pontuacao! * 10))}%` }} />
                      </span>
                      <strong>{notaBr(a.pontuacao!)}</strong>
                    </li>
                  ))}
              </ul>
              <p className="muted small">
                Nota acumulada da legislatura: <strong>{nota.nota != null ? notaBr(nota.nota) : "—"}</strong>.{" "}
                <a href={nota.fonte} target="_blank" rel="noopener noreferrer">
                  Ranking dos partidos ↗
                </a>
              </p>
            </div>
          </div>
        </section>
      )}

      <AbasPerfil abas={abas} rotulo="Seções do partido" />

      <footer className="rk-fonte">
        <p>
          Nota: <a href="https://ranking.org.br" target="_blank" rel="noopener noreferrer">Ranking dos Políticos</a> (o King&apos;s
          Legis não calcula notas). Políticos: Câmara, Senado e TSE (eleições de 2022, 2024 e 2026).
          {wiki && (
            <>
              {" "}
              História e direção:{" "}
              <a href={wiki.url} target="_blank" rel="noopener noreferrer">
                Wikipédia, “{wiki.titulo}”
              </a>{" "}
              (CC BY-SA 4.0), trecho reproduzido sem alterações de conteúdo.
            </>
          )}
        </p>
      </footer>
    </div>
  );
}

function Pessoas({ lista, cor }: { lista: Parlamentar[]; cor: string }) {
  return (
    <ul className="representantes-lista">
      {lista.map((p) => (
        <li key={p.id}>
          <Link className="pessoa" href={`/legis/politico/${encodeURIComponent(p.id)}`} style={{ borderTopColor: cor }}>
            <img src={p.foto} alt="" loading="lazy" width={72} height={72} />
            <span className="pessoa-nome">{p.nome}</span>
            <span className="pessoa-cargo">
              {p.cargo} · {p.uf === "BR" ? "Brasil" : p.uf}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Pessoas separadas por cargo; deputados estaduais (dezenas por partido) ficam recolhidos. */
function PorCargo({ lista, cor }: { lista: Parlamentar[]; cor: string }) {
  const grupos = ORDEM_CARGOS.map((cargo) => ({
    cargo,
    lista: lista
      .filter((p) => p.cargo === cargo)
      .sort((a, b) => a.uf.localeCompare(b.uf) || a.nome.localeCompare(b.nome, "pt-BR")),
  })).filter((g) => g.lista.length > 0);
  return (
    <>
      {grupos.map((g) => (
        <section key={g.cargo} className="politico-secao">
          <h3>
            {PLURAL[g.cargo]} <span className="muted">· {g.lista.length}</span>
          </h3>
          {g.cargo === "Deputado(a) estadual" && g.lista.length > 24 ? (
            <details className="partido-detalhes">
              <summary>Mostrar os {g.lista.length} deputados estaduais</summary>
              <Pessoas lista={g.lista} cor={cor} />
            </details>
          ) : (
            <Pessoas lista={g.lista} cor={cor} />
          )}
        </section>
      ))}
    </>
  );
}

function Politicos({ politicos, cor }: { politicos: Awaited<ReturnType<typeof buscarPoliticosPartido>>; cor: string }) {
  return (
    <div className="politico-painel">
      <section className="politico-secao">
        <h2>Em exercício</h2>
        {politicos.atuais.length > 0 ? (
          <>
            <p className="muted small">
              Câmara e Senado pela filiação atual informada pelas Casas. Presidência, governos e assembleias pelo partido com
              que cada pessoa foi eleita em 2022 (mudanças posteriores de partido não aparecem).
            </p>
            <PorCargo lista={politicos.atuais} cor={cor} />
          </>
        ) : (
          <p className="muted">O partido não tem mandatos em exercício no Congresso, nos governos estaduais ou nas assembleias.</p>
        )}
      </section>
      {politicos.eleitos2026.length > 0 && (
        <section className="politico-secao">
          <h2>
            Eleitos em 2026{" "}
            <span className="muted">
              · {NUM.format(politicos.eleitos2026.length)} · mandatos a partir de 2027
            </span>
          </h2>
          <p className="muted small">Resultado oficial do TSE, pelo partido com que cada pessoa disputou a eleição.</p>
          <PorCargo lista={politicos.eleitos2026} cor={cor} />
        </section>
      )}
      {politicos.municipais && (
        <section className="politico-secao">
          <h2>Prefeituras e câmaras municipais</h2>
          <div className="politico-numeros">
            {(
              [
                ["Prefeitos eleitos em 2024", politicos.municipais.prefeitos],
                ["Vice-prefeitos eleitos em 2024", politicos.municipais.vices],
                ["Vereadores eleitos em 2024", politicos.municipais.vereadores],
              ] as const
            ).map(([rotulo, valor]) => (
              <div key={rotulo} className="politico-numero">
                <p>{rotulo}</p>
                <p className="politico-numero-valor">{valor == null ? "—" : NUM.format(valor)}</p>
              </div>
            ))}
          </div>
          <p className="muted small">
            Para ver os nomes, use a página <Link href="/legis/representantes">Pessoas</Link> filtrando por estado e cargo.
          </p>
        </section>
      )}
    </div>
  );
}

function Historico({
  politicos,
  nota,
}: {
  politicos: Awaited<ReturnType<typeof buscarPoliticosPartido>>;
  nota: Awaited<ReturnType<typeof buscarNotaPartido>>;
}) {
  const de2022 = contarPorCargo(politicos.eleitos2022);
  const de2026 = contarPorCargo(politicos.eleitos2026);
  const linhas = ORDEM_CARGOS.filter((c) => de2022.get(c) || de2026.get(c));
  return (
    <div className="politico-painel">
      <section className="politico-secao">
        <h2>Eleitos pela sigla</h2>
        {linhas.length > 0 ? (
          <div className="tabela-rolagem" tabIndex={0} role="region" aria-label="Tabela com rolagem horizontal">
            <table className="tabela">
              <thead>
                <tr>
                  <th>Cargo</th>
                  <th className="num">2022</th>
                  <th className="num">2026</th>
                  <th className="num">Variação</th>
                </tr>
              </thead>
              <tbody>
                {linhas.map((c) => {
                  const a = de2022.get(c) ?? 0;
                  const b = de2026.get(c) ?? 0;
                  return (
                    <tr key={c}>
                      <td>{PLURAL[c]}</td>
                      <td className="num">{NUM.format(a)}</td>
                      <td className="num">{NUM.format(b)}</td>
                      <td className={`num ${b > a ? "partido-sobe" : b < a ? "partido-desce" : ""}`}>
                        {b === a ? "=" : `${b > a ? "▲ +" : "▼ −"}${NUM.format(Math.abs(b - a))}`}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="muted">O partido não elegeu ninguém para cargos federais ou estaduais em 2022 nem em 2026.</p>
        )}
        <p className="muted small">
          Fonte: TSE, candidatos eleitos (inclui quem foi eleito por média ou quociente). Em 2022 alguns partidos atuais
          ainda não existiam ou disputaram com outra sigla (fusões e incorporações).
        </p>
      </section>
      {politicos.municipais && (
        <section className="politico-secao">
          <h2>Eleições municipais de 2024</h2>
          <div className="politico-numeros">
            <div className="politico-numero">
              <p>Prefeituras conquistadas</p>
              <p className="politico-numero-valor">{politicos.municipais.prefeitos == null ? "—" : NUM.format(politicos.municipais.prefeitos)}</p>
            </div>
            <div className="politico-numero">
              <p>Cadeiras de vereador</p>
              <p className="politico-numero-valor">{politicos.municipais.vereadores == null ? "—" : NUM.format(politicos.municipais.vereadores)}</p>
            </div>
          </div>
        </section>
      )}
      {politicos.eleitos2026.length > 0 && (
        <section className="politico-secao">
          <p className="muted small">
            Os {NUM.format(politicos.eleitos2026.length)} eleitos em 2026, inclusive deputados estaduais, estão na aba{" "}
            <a href="#politicos">Políticos e cargos</a>.
          </p>
        </section>
      )}
      {nota && nota.anos.length === 0 && <p className="muted">O ranking não publicou notas anuais para este partido.</p>}
    </div>
  );
}
