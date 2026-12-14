import type { Metadata } from "@/src/types/metadata";
import Link from "@/src/compat/link";
import { notFound } from "@/src/compat/navigation";

import { GraficoVotos } from "@/components/politicos/grafico-votos";
import { ProjetosExplicados } from "@/components/politicos/projetos-explicados";
import { explicarProjeto, type CasaProjeto } from "@/lib/explicar-projeto";
import { IconeRede } from "@/components/politicos/icone-rede";
import { SecaoBens, SecaoContas, SecaoEleicoes, SecaoEmendas, SecaoEmendasPix, SecaoFaltando, SecaoFrentes } from "@/components/politicos/secoes-historico";
import { AbasPerfil, type AbaPerfil } from "@/components/ranking/abas-perfil";
import { descricaoCampo } from "@/lib/ideologia";
import {
  buscarPerfil,
  type Bloco,
  type Despesas,
  type Perfil,
  type Votacoes,
} from "@/lib/perfil";
import type { ContasCampanha } from "@/lib/perfil-extra";
import { buscarDetalheRankingOficial } from "@/lib/ranking";
import { buscarPerfilRanking } from "@/lib/ranking-perfil";
import { identificarRedeSocial } from "@/lib/redes-sociais";
import { absoluteUrl } from "@/lib/site";

/** A ficha é refeita no máximo a cada 6 horas; cada fonte tem seu próprio cache. */
export const revalidate = 21600;

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const p = await buscarPerfil(decodeURIComponent(id));
  if (!p) return { title: "Político não encontrado" };
  return {
    title: `${p.nome} (${p.partido}${p.uf ? `-${p.uf}` : ""})`,
    description: `${p.cargo}: gastos, votações, projetos e o que ainda não é público, com a fonte oficial de cada dado.`,
    alternates: { canonical: absoluteUrl(`/legis/politico/${p.id}`) },
  };
}

const REAL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const REAL_CURTO = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
const NUM = new Intl.NumberFormat("pt-BR");
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

const pct = (n: number, de: number) => (de ? `${((n / de) * 100).toFixed(1).replace(".", ",")}%` : "—");
const dataBr = (iso: string | null) => (iso ? iso.slice(0, 10).split("-").reverse().join("/") : "—");

export default async function PaginaPolitico({ params }: Props) {
  const { id } = await params;
  const p = await buscarPerfil(decodeURIComponent(id));
  if (!p) notFound();
  const ranking = await rankingDoPolitico(p);

  const secaoProjetos = (
    <>
      {p.projetos && (
        <section className="politico-secao" id="projetos" aria-labelledby="projetos-titulo">
          <h2 id="projetos-titulo">
            {p.projetos.ok ? p.projetos.dados.rotulo ?? "Projetos de autoria" : "Projetos de autoria"}
          </h2>
          {p.projetos.ok ? (
            <>
              <p className="muted">
                {p.projetos.dados.total
                  ? `${NUM.format(p.projetos.dados.total)} proposições com a autoria ou coautoria dele(a). As mais recentes:`
                  : "As proposições mais recentes:"}
              </p>
              <ProjetosExplicados
                itens={p.projetos.dados.itens.map((pr) => ({ ...pr, exp: explicarProjeto(pr.titulo, pr.ementa, casaDoProjeto(p)) }))}
              />
            </>
          ) : (
            <Ausente bloco={p.projetos} />
          )}
        </section>
      )}
    </>
  );
  const secaoSalario = (
    <>
      {p.remuneracao && (
        <section className="politico-secao" id="salario" aria-labelledby="salario-titulo">
          <h2 id="salario-titulo">Salário e benefícios</h2>
          {p.remuneracao.ok ? (
            <>
              <div className="politico-numeros">
                <Numero
                  rotulo={
                    p.remuneracao.dados.estimativa
                      ? "Teto mensal estimado"
                      : p.remuneracao.dados.pagoNoMes
                        ? "Subsídio mensal (bruto)"
                        : "Subsídio legal bruto (mensal)"
                  }
                  valor={REAL.format(p.remuneracao.dados.subsidio)}
                  detalhe={
                    p.remuneracao.dados.estimativa ??
                    (p.remuneracao.dados.pagoNoMes
                      ? `Contracheque publicado em ${p.remuneracao.dados.pagoNoMes.referencia}`
                      : `Valor legal vigente desde ${p.remuneracao.dados.vigencia}; não comprova pagamento individual`)
                  }
                />
                {p.remuneracao.dados.pagoNoMes && (
                  <Numero
                    rotulo={`Recebido em ${p.remuneracao.dados.pagoNoMes.referencia} (líquido)`}
                    valor={REAL.format(p.remuneracao.dados.pagoNoMes.liquido)}
                    detalhe={`Bruto: ${REAL.format(p.remuneracao.dados.pagoNoMes.bruto)}`}
                  />
                )}
                {p.remuneracao.dados.beneficios.map((b) => (
                  <Numero key={b.rotulo} rotulo={b.rotulo} valor={b.situacao} />
                ))}
              </div>
              {p.remuneracao.dados.pagoNoMes?.previdencia != null && (
                <>
                  <h3>Contracheque de {p.remuneracao.dados.pagoNoMes.referencia}</h3>
                  <div className="tabela-rolagem" tabIndex={0} role="region" aria-label="Tabela com rolagem horizontal">
                    <table className="tabela">
                      <tbody>
                        <tr>
                          <td>Remuneração bruta</td>
                          <td className="num">{REAL.format(p.remuneracao.dados.pagoNoMes.bruto)}</td>
                        </tr>
                        <tr>
                          <td>Contribuição previdenciária</td>
                          <td className="num">{REAL.format(p.remuneracao.dados.pagoNoMes.previdencia)}</td>
                        </tr>
                        <tr>
                          <td>Imposto de renda</td>
                          <td className="num">{REAL.format(p.remuneracao.dados.pagoNoMes.imposto ?? 0)}</td>
                        </tr>
                        {!!p.remuneracao.dados.pagoNoMes.redutor && (
                          <tr>
                            <td>Redutor constitucional (teto)</td>
                            <td className="num">{REAL.format(p.remuneracao.dados.pagoNoMes.redutor)}</td>
                          </tr>
                        )}
                        <tr>
                          <td>
                            <strong>Líquido</strong>
                          </td>
                          <td className="num">
                            <strong>{REAL.format(p.remuneracao.dados.pagoNoMes.liquido)}</strong>
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                  {p.remuneracao.dados.pagoNoMes.fonte && (
                    <p className="muted small carimbo">
                      Fonte:{" "}
                      <a href={p.remuneracao.dados.pagoNoMes.fonte.href} target="_blank" rel="noopener noreferrer">
                        {p.remuneracao.dados.pagoNoMes.fonte.rotulo}
                      </a>
                      .
                    </p>
                  )}
                </>
              )}
              {p.remuneracao.dados.recursos.length > 0 && (
                <>
                  <h3>Recursos usados em {p.remuneracao.dados.anoRecursos ?? "no ano"}, segundo o Senado</h3>
                  <div className="tabela-rolagem" tabIndex={0} role="region" aria-label="Tabela com rolagem horizontal">
                    <table className="tabela">
                      <tbody>
                        {p.remuneracao.dados.recursos.map((r) => (
                          <tr key={r.rotulo}>
                            <td>{r.rotulo}</td>
                            <td className="num">{REAL.format(r.valor)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
              {p.remuneracao.dados.historico && p.remuneracao.dados.historico.length > 0 && (
                <>
                  <h3>
                    {p.remuneracao.dados.estimativa
                      ? "Histórico anual do teto estimado durante o mandato"
                      : "Histórico anual do subsídio legal durante o mandato"}
                  </h3>
                  <p className="muted small">
                    {p.remuneracao.dados.estimativa
                      ? "Valores calculados a partir do limite legal vigente em cada mês; não representam pagamentos individuais."
                      : "Valores mensais definidos em lei; o total anual é calculado pelas vigências e não representa o valor efetivamente recebido pelo parlamentar."}
                  </p>
                  <div className="tabela-rolagem" tabIndex={0} role="region" aria-label="Tabela com rolagem horizontal">
                    <table className="tabela">
                      <thead>
                        <tr>
                          <th>Ano</th>
                          <th className="num">Meses cobertos</th>
                          <th className="num">
                            {p.remuneracao.dados.estimativa ? "Teto mensal médio" : "Subsídio mensal médio"}
                          </th>
                          <th className="num">
                            {p.remuneracao.dados.estimativa ? "Total anual estimado" : "Total bruto calculado"}
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {p.remuneracao.dados.historico.map((ano) => (
                          <tr key={ano.ano}>
                            <td>{ano.ano}</td>
                            <td className="num">{ano.meses}</td>
                            <td className="num">{REAL.format(ano.valorMensalMedio)}</td>
                            <td className="num">{REAL.format(ano.totalCalculado)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
              <p className="muted small">
                {p.remuneracao.dados.nota} Fonte do subsídio:{" "}
                <a href={p.remuneracao.dados.base.href} target="_blank" rel="noopener noreferrer">
                  {p.remuneracao.dados.base.rotulo}
                </a>
                .
              </p>
            </>
          ) : (
            <Ausente bloco={p.remuneracao} />
          )}
        </section>
      )}
    </>
  );
  const secaoGabinete = (
    <>
      {p.gabinete && (
        <section className="politico-secao" id="gabinete" aria-labelledby="gabinete-titulo">
          <h2 id="gabinete-titulo">Quem trabalha no gabinete</h2>
          {p.gabinete.ok ? (
            <>
              <div className="politico-numeros">
                <Numero rotulo="Pessoas" valor={NUM.format(p.gabinete.dados.pessoas.length)} />
                {p.gabinete.dados.porLocal.length > 1 &&
                  p.gabinete.dados.porLocal.map((l) => <Numero key={l.local} rotulo={l.local} valor={NUM.format(l.n)} />)}
                {p.gabinete.dados.totalBruto != null && (
                  <Numero
                    rotulo={`Folha bruta em ${p.gabinete.dados.referencia}`}
                    valor={REAL_CURTO.format(p.gabinete.dados.totalBruto)}
                  />
                )}
              </div>
              <div className="tabela-rolagem tabela-alta" tabIndex={0} role="region" aria-label="Tabela com rolagem horizontal">
                <table className="tabela">
                  <thead>
                    <tr>
                      <th>Nome</th>
                      <th>Cargo</th>
                      {p.gabinete.dados.porLocal.length > 1 && <th>Onde</th>}
                      <th>Desde</th>
                      {p.gabinete.dados.referencia ? (
                        <>
                          <th className="num">Bruto</th>
                          <th className="num">Líquido</th>
                        </>
                      ) : (
                        <th className="num">Vencimento básico</th>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {p.gabinete.dados.pessoas.map((g, i) => (
                      <tr key={`${g.nome}-${i}`}>
                        <td>{g.nome}</td>
                        <td>{g.cargo}</td>
                        {p.gabinete!.ok && p.gabinete!.dados.porLocal.length > 1 && <td>{g.local}</td>}
                        <td>{g.desde ?? "—"}</td>
                        {p.gabinete!.ok && p.gabinete!.dados.referencia ? (
                          <>
                            <td className="num">{g.bruto != null ? REAL.format(g.bruto) : "—"}</td>
                            <td className="num">{g.liquido != null ? REAL.format(g.liquido) : "—"}</td>
                          </>
                        ) : (
                          <td className="num">{g.vencimentoTabela != null ? REAL.format(g.vencimentoTabela) : "—"}</td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="muted small carimbo carimbo">
                {p.gabinete.dados.nota} Fonte:{" "}
                <a href={p.gabinete.dados.fonte.href} target="_blank" rel="noopener noreferrer">
                  {p.gabinete.dados.fonte.rotulo}
                </a>
                .
              </p>
            </>
          ) : (
            <Ausente bloco={p.gabinete} />
          )}
        </section>
      )}
    </>
  );
  const secaoEmendas = (
    <>
      <SecaoEmendas nome={p.nome} emendas={p.emendas} />
      <SecaoEmendasPix nome={p.nome} pix={p.emendasPix} />
      <SecaoFrentes nome={p.nome} frentes={p.frentes} />
    </>
  );
  const secaoBens = <SecaoBens nome={p.nome} bens={p.bens} />;
  const secaoEleicoes = (
    <SecaoEleicoes nome={p.nome} eleicoes={p.eleicoes} limites={p.campanha} mostrarLimites={!p.contas?.ok} />
  );
  const secaoContas = <SecaoContas nome={p.nome} contas={p.contas} />;
  const secaoFaltando = <SecaoFaltando faltando={p.faltando} />;

  const temEleicoes = p.campanha.length > 0 || p.eleicoes.length > 0;
  const candidatas: (AbaPerfil | false | null | undefined)[] = [
    (p.votacoes || p.emendas || p.emendasPix || p.frentes) && {
      id: "mandato",
      rotulo: "Atuação no mandato",
      conteudo: (
        <div className="politico-painel">
          {secaoEmendas}
          {p.votacoes && <SecaoVotacoes bloco={p.votacoes} />}
        </div>
      ),
    },
    p.despesas && {
      id: "gastos",
      rotulo: "Gastos",
      conteudo: (
        <div className="politico-painel">
          <SecaoDespesas bloco={p.despesas} contas={p.contas} />
        </div>
      ),
    },
    p.projetos && {
      id: "projetos",
      rotulo: "Projetos",
      conteudo: <div className="politico-painel">{secaoProjetos}</div>,
    },
    p.contatos.some((c) => c.href?.startsWith("http")) && {
      id: "redes",
      rotulo: "Redes e sites",
      conteudo: (
        <div className="politico-painel">
          <PresencaOnline contatos={p.contatos} />
        </div>
      ),
    },
    (p.remuneracao || p.gabinete) && {
      id: "recursos",
      rotulo: "Salário e gabinete",
      conteudo: (
        <div className="politico-painel">
          {secaoSalario}
          {secaoGabinete}
        </div>
      ),
    },
    (p.bens || temEleicoes || p.contas) && {
      id: "historico",
      rotulo: "Histórico eleitoral",
      conteudo: (
        <div className="politico-painel">
          {secaoBens}
          {secaoContas}
          {secaoEleicoes}
        </div>
      ),
    },
    ranking && {
      id: "avaliacao",
      rotulo: "Avaliação externa",
      conteudo: (
        <div className="politico-painel">
          <AvaliacaoExterna ranking={ranking} p={p} />
        </div>
      ),
    },
    p.faltando.length > 0 && {
      id: "transparencia",
      rotulo: "O que falta",
      conteudo: <div className="politico-painel">{secaoFaltando}</div>,
    },
  ];
  const abas = candidatas.filter((a): a is AbaPerfil => Boolean(a));

  return (
    <div className="container pagina pagina-politico rk-pagina">
      <nav className="politico-volta">
        <Link href="/legis/representantes">← Quem decide</Link>
      </nav>

      <Cabecalho p={p} />

      <ResumoFinanceiro p={p} />

      <AbasPerfil abas={abas} />

      <footer className="rk-fonte politico-fontes">
        <p>
          Fontes, consultadas em {p.consultadoEm}:{" "}
          {p.fontes.map((f, i) => (
            <span key={f.href}>
              {i > 0 && " · "}
              <a href={f.href} target="_blank" rel="noopener noreferrer">
                {f.rotulo}
              </a>
            </span>
          ))}
          {ranking && (
            <>
              {" · "}
              <a href={ranking.urlOficial} target="_blank" rel="noopener noreferrer">
                Ranking dos Políticos
              </a>
            </>
          )}
        </p>
      </footer>
    </div>
  );
}

/** Casa onde o projeto tramita, para a explicação dizer onde e como ele anda. */
function casaDoProjeto(p: Perfil): CasaProjeto {
  if (p.fonte === "camara" || p.fonte === "senado") return p.fonte;
  const cargo = p.cargo.toLowerCase();
  if (cargo.includes("distrital")) return "distrital";
  if (cargo.includes("vereador")) return "municipal";
  return "assembleia";
}

/** Sites e redes sociais numa seção própria, cada uma com o nome de usuário, em faixa com rolagem. */
function PresencaOnline({ contatos }: { contatos: Perfil["contatos"] }) {
  const links = contatos.filter((c) => c.href?.startsWith("http"));
  if (links.length === 0) return null;
  const comRede = links.map((c) => ({ c, rede: identificarRedeSocial(c.href!) }));
  const sites = comRede.filter((x) => !x.rede);
  const redes = comRede.filter((x) => x.rede);
  return (
    <section className="politico-presenca" aria-labelledby="presenca-titulo">
      <h2 id="presenca-titulo">{sites.length && redes.length ? "Redes sociais e sites" : redes.length ? "Redes sociais" : "Sites"}</h2>
      {redes.length > 0 && (
        <ul className="politico-presenca-faixa" aria-label="Redes sociais">
          {redes.map(({ c, rede }, i) => (
            <li key={`${c.href}-${i}`}>
              <a
                className={`politico-presenca-item rede-${rede!.nome.toLowerCase()}`}
                href={c.href!}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${rede!.nome}${rede!.usuario ? `: ${rede!.usuario}` : ""} (abre em nova aba)`}
              >
                <IconeRede nome={rede!.nome} />
                <span>
                  <strong>{rede!.nome}</strong>
                  {rede!.usuario && <small>{rede!.usuario}</small>}
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
      {sites.length > 0 && (
        <ul className="politico-presenca-faixa" aria-label="Sites">
          {sites.map(({ c }, i) => (
            <li key={`${c.href}-${i}`}>
              <a className="politico-presenca-item" href={c.href!} target="_blank" rel="noopener noreferrer">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="12" cy="12" r="9" />
                  <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
                </svg>
                <span>
                  <strong>{c.rotulo}</strong>
                  <small>{c.valor}</small>
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

type RankingResumo = NonNullable<Awaited<ReturnType<typeof rankingDoPolitico>>>;

/** Nota e posições do Ranking dos Políticos, para deputados federais e senadores em exercício. */
async function rankingDoPolitico(p: Perfil) {
  if (p.fonte !== "camara" && p.fonte !== "senado") return null;
  try {
    const detalhe = await buscarDetalheRankingOficial(p.id);
    if (!detalhe) return null;
    const perfil = await buscarPerfilRanking(detalhe.item.slug);
    if (!perfil) return null;
    return {
      slug: perfil.slug,
      nota: perfil.pontuavel ? perfil.nota : null,
      urlOficial: perfil.urlOficial,
      casa: perfil.posicoes.find((x) => x.chave === "casa"),
      estado: perfil.posicoes.find((x) => x.chave === "casa_estado"),
      notasPorAno: perfil.notasPorAno,
      anoAtual: perfil.anoAtual,
    };
  } catch (erro) {
    console.error("[politico] Ranking indisponível para", p.id, erro);
    return null;
  }
}

const notaBr = (n: number) => n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function Cabecalho({ p }: { p: Perfil }) {
  const sigla = p.partido.split(/[ /]/)[0] ?? p.partido;
  return (
    <header className="rk-hero politico-hero" style={{ ["--partido" as string]: p.cor }}>
      <div className="rk-identidade">
        <img className="rk-foto" src={p.foto} alt={`Foto de ${p.nome}`} width={112} height={112} />
        <div className="rk-identidade-texto">
          <span className="eyebrow">{p.cargo}</span>
          <h1>{p.nome}</h1>
          {p.nomeCompleto && p.nomeCompleto !== p.nome && <p className="muted small politico-nome-civil">{p.nomeCompleto}</p>}
          <div className="rk-etiquetas">
            <Link className="rk-etiqueta politico-etiqueta-partido" href={`/legis/partidos/${encodeURIComponent(sigla)}`}>
              <i aria-hidden="true" />
              {p.partido}
            </Link>
            {p.uf && <span className="rk-etiqueta">{p.uf}</span>}
            <span className="rk-etiqueta">{descricaoCampo(p.partido)}</span>
            {p.urlOficial && (
              <a className="rk-etiqueta" href={p.urlOficial} target="_blank" rel="noopener noreferrer">
                Página oficial ↗
              </a>
            )}
          </div>
          <dl className="rk-contatos">
            {p.fatos.map((f) => (
              <div key={f.rotulo}>
                <dt>{f.rotulo}</dt>
                <dd>{f.valor}</dd>
              </div>
            ))}
            {p.contatos
              .filter((c) => !c.href?.startsWith("http"))
              .map((c, i) => (
                <div key={`${c.rotulo}-${i}`}>
                  <dt>{c.rotulo}</dt>
                  <dd>{c.href ? <a href={c.href}>{c.valor}</a> : c.valor}</dd>
                </div>
              ))}
          </dl>
        </div>
      </div>

    </header>
  );
}

/**
 * Nota do Ranking dos Políticos, entidade independente. Fica numa aba própria:
 * o King's Legis cita a avaliação, mas não a calcula nem a usa como destaque.
 */
function AvaliacaoExterna({ p, ranking }: { p: Perfil; ranking: RankingResumo }) {
  const preenchimento = ranking.nota != null ? Math.max(0, Math.min(100, ranking.nota * 10)) : 0;
  return (
    <section className="politico-secao" id="avaliacao-externa" aria-labelledby="avaliacao-titulo">
      <h2 id="avaliacao-titulo">Avaliação do Ranking dos Políticos</h2>
      <p className="muted">
        Nota publicada pelo{" "}
        <a href={ranking.urlOficial} target="_blank" rel="noopener noreferrer">
          Ranking dos Políticos
        </a>
        , entidade independente. Os critérios e pesos são dela; o King&apos;s Legis apenas reproduz o resultado.
      </p>
      <div className="rk-placar">
        <div
          className="rk-anel"
          style={{ "--rk-preenchimento": `${preenchimento}%` } as React.CSSProperties}
          role="img"
          aria-label={ranking.nota != null ? `Nota ${notaBr(ranking.nota)} de 10 no Ranking dos Políticos` : "Sem nota atribuída"}
        >
          <span>
            <strong>{ranking.nota != null ? notaBr(ranking.nota) : "—"}</strong>
            <small>pontos</small>
          </span>
        </div>
        <div className="rk-placar-detalhes">
          {ranking.casa?.acumulado != null && (
            <p>
              <strong>{ranking.casa.acumulado}º</strong> {p.fonte === "senado" ? "do Senado" : "da Câmara"}
              {ranking.casa.total != null && <span> de {ranking.casa.total}</span>}
            </p>
          )}
          {ranking.estado?.acumulado != null && (
            <p>
              <strong>{ranking.estado.acumulado}º</strong> {p.uf}
              {ranking.estado.total != null && <span> de {ranking.estado.total}</span>}
            </p>
          )}
          <p className="rk-placar-ano">
            <Link href={`/legis/ranking/${ranking.slug}`}>Critérios e posições no ranking →</Link>
          </p>
        </div>
      </div>
    </section>
  );
}

function ResumoFinanceiro({ p }: { p: Perfil }) {
  if (!p.remuneracao && !p.despesas) return null;

  return (
    <div className="politico-financeiro-resumo rk-resumo" role="group" aria-label="Resumo financeiro">
      {p.remuneracao && (
        <a href="#salario" className="politico-financeiro-link">
          <Numero
            rotulo={
              p.remuneracao.ok && p.remuneracao.dados.estimativa
                ? "Teto legal estimado (mensal)"
                : p.remuneracao.ok && p.remuneracao.dados.pagoNoMes
                  ? "Salário individual (mensal)"
                  : "Subsídio legal bruto (mensal)"
            }
            valor={p.remuneracao.ok ? REAL.format(p.remuneracao.dados.subsidio) : "Não publicado"}
            detalhe={
              p.remuneracao.ok
                ? p.remuneracao.dados.estimativa
                  ? "Estimativa; veja o histórico anual"
                  : p.remuneracao.dados.pagoNoMes
                    ? `Contracheque publicado em ${p.remuneracao.dados.pagoNoMes.referencia}`
                    : `Valor legal vigente desde ${p.remuneracao.dados.vigencia}; não comprova pagamento individual`
                : "Ver motivo e fontes disponíveis"
            }
          />
        </a>
      )}
      {p.despesas && (
        <a href="#gastos" className="politico-financeiro-link">
          <Numero
            rotulo={p.despesas.ok || !p.contas?.ok ? "Despesas do mandato" : `Gastos da campanha de ${p.contas.dados.ano}`}
            valor={
              p.despesas.ok
                ? REAL.format(p.despesas.dados.total)
                : p.contas?.ok
                  ? REAL_CURTO.format(p.contas.dados.gasto)
                  : "Não disponível"
            }
            detalhe={
              p.despesas.ok
                ? `Total publicado em ${p.despesas.dados.ano}`
                : p.contas?.ok
                  ? "Inclui fundo eleitoral e partidário"
                  : "Ver motivo e fonte oficial"
            }
          />
        </a>
      )}
      {p.bens?.ok && (
        <a href="#bens" className="politico-financeiro-link">
          <Numero rotulo={`Bens declarados (${p.bens.dados.eleicao})`} valor={REAL.format(p.bens.dados.total)} detalhe={`${NUM.format(p.bens.dados.itens.length)} itens`} />
        </a>
      )}
      {p.contas?.ok && (
        <a href="#contas" className="politico-financeiro-link">
          <Numero rotulo={`Campanha de ${p.contas.dados.ano}`} valor={REAL_CURTO.format(p.contas.dados.recebido)} detalhe="Recebido" />
        </a>
      )}
    </div>
  );
}

function Numero({ rotulo, valor, detalhe }: { rotulo: string; valor: string; detalhe?: string }) {
  return (
    <div className="politico-numero">
      <p>{rotulo}</p>
      <p className="politico-numero-valor">{valor}</p>
      {detalhe && <p className="muted small">{detalhe}</p>}
    </div>
  );
}

function Ausente({ bloco }: { bloco: Extract<Bloco<unknown>, { ok: false }> }) {
  return (
    <div className="politico-ausente">
      <p>
        <strong>Sem dados.</strong> {bloco.motivo}
      </p>
      {bloco.onde && (
        <a href={bloco.onde.href} target="_blank" rel="noopener noreferrer">
          {bloco.onde.rotulo} →
        </a>
      )}
    </div>
  );
}

function SecaoDespesas({ bloco, contas }: { bloco: Bloco<Despesas>; contas: Perfil["contas"] }) {
  const campanha = contas?.ok ? contas.dados : null;
  return (
    <section className="politico-secao" id="gastos" aria-labelledby="gastos-titulo">
      <h2 id="gastos-titulo">Gastos com dinheiro público</h2>
      {bloco.ok ? (
        <DespesasDetalhe d={bloco.dados} />
      ) : campanha ? (
        // Sem despesas do mandato, a campanha é o gasto público individualizado que existe.
        <p className="politico-nota-mandato">
          <strong>Mandato:</strong> {bloco.motivo}
          {bloco.onde && (
            <>
              {" "}
              <a href={bloco.onde.href} target="_blank" rel="noopener noreferrer">
                {bloco.onde.rotulo} →
              </a>
            </>
          )}
        </p>
      ) : (
        <Ausente bloco={bloco} />
      )}
      {campanha && <GastosCampanha c={campanha} />}
    </section>
  );
}

/** Gastos da campanha declarados ao TSE, com o que saiu dos fundos públicos. */
function GastosCampanha({ c }: { c: ContasCampanha }) {
  const publico = c.fundos.filter((f) => f.rotulo !== "Outros recursos");
  const totalPublico = publico.reduce((soma, f) => soma + f.valor, 0);
  const maiorTipo = Math.max(1, ...c.despesasPorTipo.map((t) => t.valor));
  return (
    <div className="gastos-campanha">
      <h3>Campanha de {c.ano}</h3>
      <p className="muted">
        Campanhas são pagas em boa parte com dinheiro público: o Fundo Especial de Financiamento de Campanha (fundo
        eleitoral) e o Fundo Partidário. Valores declarados ao TSE na prestação de contas
        {c.atualizadaEm ? `, atualizada em ${c.atualizadaEm}` : ""}.
      </p>
      <div className="politico-numeros">
        <Numero rotulo="Gasto na campanha" valor={REAL.format(c.gasto)} />
        <Numero
          rotulo="Pago com fundos públicos"
          valor={REAL.format(totalPublico)}
          detalhe={c.gasto ? `${pct(totalPublico, c.gasto)} do gasto` : undefined}
        />
        {publico.map((f) => (
          <Numero key={f.rotulo} rotulo={f.rotulo} valor={REAL.format(f.valor)} />
        ))}
        {c.limite != null && c.limite > 0 && (
          <Numero rotulo="Limite de gastos" valor={REAL_CURTO.format(c.limite)} detalhe={`${pct(c.gasto, c.limite)} usado`} />
        )}
      </div>
      {c.despesasPorTipo.length > 0 && (
        <>
          <h3>Com o quê</h3>
          <ul className="barras-tipo">
            {c.despesasPorTipo.map((t) => (
              <li key={t.tipo}>
                <span className="barras-tipo-nome">{t.tipo}</span>
                <span className="barras-tipo-trilho" aria-hidden="true">
                  <span style={{ width: `${(t.valor / maiorTipo) * 100}%` }} />
                </span>
                <span className="barras-tipo-valor">
                  {REAL_CURTO.format(t.valor)} <span className="muted">· {pct(t.valor, c.gasto)}</span>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
      <p>
        <a href="#contas">Ver a prestação de contas completa: doadores e fornecedores →</a>
      </p>
    </div>
  );
}

function DespesasDetalhe({ d }: { d: Despesas }) {
  const mesesComGasto = d.porMes.filter((v) => v > 0).length;
  const maiorMes = Math.max(1, ...d.porMes);
  const maiorTipo = Math.max(1, ...d.porTipo.map((t) => t.total));
  const maior = d.itens.reduce((m, i) => (i.valor > (m?.valor ?? -1) ? i : m), d.itens[0]);
  const limite = 300;
  return (
    <>
      <p className="muted">
        {d.nome} em {d.ano}: despesas reembolsadas com dinheiro público, nota por nota, como a casa publica.
      </p>
      <div className="politico-numeros">
        <Numero rotulo={`Total em ${d.ano}`} valor={REAL.format(d.total)} />
        <Numero
          rotulo="Média por mês com gasto"
          valor={REAL_CURTO.format(mesesComGasto ? d.total / mesesComGasto : 0)}
          detalhe={`${mesesComGasto} ${mesesComGasto === 1 ? "mês" : "meses"}`}
        />
        <Numero rotulo="Notas e recibos" valor={NUM.format(d.itens.length)} />
        {maior && <Numero rotulo="Maior gasto" valor={REAL.format(maior.valor)} detalhe={`${maior.tipo} · ${maior.fornecedor}`} />}
      </div>

      <div className="gastos-graficos">
        <div>
          <h3>Por mês</h3>
          <ul className="barras-mes" aria-label="Gasto por mês">
            {d.porMes.map((v, i) => (
              <li key={i} title={`${MESES[i]}: ${REAL.format(v)}`}>
                <span className="barra-mes" style={{ height: `${(v / maiorMes) * 100}%` }} />
                <span className="barra-mes-rotulo">{MESES[i]}</span>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h3>Com o quê</h3>
          <ul className="barras-tipo">
            {d.porTipo.map((t) => (
              <li key={t.tipo}>
                <span className="barras-tipo-nome">{t.tipo}</span>
                <span className="barras-tipo-trilho" aria-hidden="true">
                  <span style={{ width: `${(t.total / maiorTipo) * 100}%` }} />
                </span>
                <span className="barras-tipo-valor">
                  {REAL_CURTO.format(t.total)} <span className="muted">· {pct(t.total, d.total)}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <h3>Quem mais recebeu</h3>
      <div className="tabela-rolagem" tabIndex={0} role="region" aria-label="Tabela com rolagem horizontal">
        <table className="tabela">
          <thead>
            <tr>
              <th>Fornecedor</th>
              <th>CNPJ/CPF</th>
              <th className="num">Notas</th>
              <th className="num">Total</th>
            </tr>
          </thead>
          <tbody>
            {d.fornecedores.map((f) => (
              <tr key={`${f.nome}-${f.documento}`}>
                <td>{f.nome}</td>
                <td className="muted">{f.documento ?? "—"}</td>
                <td className="num">{f.n}</td>
                <td className="num">{REAL.format(f.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3>Cada despesa</h3>
      <div className="tabela-rolagem tabela-alta" tabIndex={0} role="region" aria-label="Tabela com rolagem horizontal">
        <table className="tabela">
          <thead>
            <tr>
              <th>Data</th>
              <th>Tipo</th>
              <th>Fornecedor</th>
              <th className="num">Valor</th>
              <th>Nota</th>
            </tr>
          </thead>
          <tbody>
            {d.itens.slice(0, limite).map((i, k) => (
              <tr key={k}>
                <td>{dataBr(i.data)}</td>
                <td>{i.tipo}</td>
                <td>
                  {i.fornecedor}
                  {i.documentoFornecedor && <span className="muted small"> · {i.documentoFornecedor}</span>}
                </td>
                <td className="num">{REAL.format(i.valor)}</td>
                <td>
                  {i.url ? (
                    <a href={i.url} target="_blank" rel="noopener noreferrer">
                      ver
                    </a>
                  ) : (
                    <span className="muted">—</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {d.itens.length > limite && (
        <p className="muted small">
          Mostrando as {limite} despesas mais recentes de {NUM.format(d.itens.length)}. Os totais acima contam todas.
        </p>
      )}
    </>
  );
}

const CLASSE_VOTO: Record<string, string> = {
  Sim: "voto-sim",
  Não: "voto-nao",
  Abstenção: "voto-neutro",
  Obstrução: "voto-neutro",
  Votou: "voto-neutro",
  "Sem voto registrado": "voto-ausente",
  NCom: "voto-ausente",
  "Não Votou": "voto-ausente",
  "Não votou": "voto-ausente",
  Ausente: "voto-ausente",
};

function SecaoVotacoes({ bloco }: { bloco: Bloco<Votacoes> }) {
  const registrosParciais = bloco.ok && bloco.dados.coberturaParcial;
  const presencas = bloco.ok ? bloco.dados.presencas : undefined;
  return (
    <section className="politico-secao" id="votacoes" aria-labelledby="votacoes-titulo">
      <h2 id="votacoes-titulo">{registrosParciais ? "Votações nominais registradas" : "Votações e presença"}</h2>
      {!bloco.ok ? (
        <Ausente bloco={bloco} />
      ) : (
        <>
          <p className="muted">{bloco.dados.nota}</p>
          <GraficoVotos
            total={bloco.dados.total}
            registrados={bloco.dados.registrados}
            periodo={bloco.dados.periodo}
            parcial={!!registrosParciais}
            fatias={bloco.dados.porVoto.map((v) => ({
              voto: v.voto,
              n: v.n,
              legenda: v.legenda,
              classe: CLASSE_VOTO[v.voto] ?? "voto-neutro",
              exemplos: bloco.dados.itens
                .filter((i) => i.voto === v.voto)
                .slice(0, 5)
                .map((i) => ({
                  data: i.data,
                  texto: [i.materia, i.descricao].filter(Boolean).join(": "),
                  url: i.url,
                  resultado: i.resultado,
                })),
            }))}
            presencas={presencas?.ok ? presencas.dados : null}
          />
          {presencas && !presencas.ok && (
            <div>
              <h3>Presenças no SAPL</h3>
              <p className="muted">
                {presencas.motivo}{" "}
                {presencas.onde && (
                  <a href={presencas.onde.href} target="_blank" rel="noopener noreferrer">
                    {presencas.onde.rotulo}
                  </a>
                )}
              </p>
            </div>
          )}
        </>
      )}
    </section>
  );
}
