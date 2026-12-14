"use client";

import { useEffect, useMemo, useState } from "react";

import { CriteriosPorAno } from "./criterios-nota";
import type { BlocoTexto, ComposicaoAno, PerfilRanking, PosicaoRanking } from "@/lib/ranking-perfil";

const NUM = new Intl.NumberFormat("pt-BR");
const BRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const BRL_CURTO = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", notation: "compact", maximumFractionDigits: 1 });
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

const ABAS = [
  { id: "sobre", rotulo: "Sobre o parlamentar" },
  { id: "atuacao", rotulo: "Atuação no mandato" },
  { id: "historico", rotulo: "Histórico eleitoral" },
] as const;
type Aba = (typeof ABAS)[number]["id"];

function nota(valor: number | null | undefined, casas = 2) {
  return valor == null ? "—" : valor.toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
}

function percentual(valor: number | null) {
  return valor == null ? "—" : `${valor.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
}

function dataBr(iso: string | null) {
  return iso ? iso.split("-").reverse().join("/") : "—";
}

function dataExtenso(iso: string | null) {
  if (!iso) return null;
  const [a, m, d] = iso.split("-").map(Number);
  return `${d} de ${MESES[(m ?? 1) - 1]} de ${a}`;
}

/** Variação de posição: positivo = subiu na classificação. */
export function Variacao({ valor, compacto = false }: { valor: number | null | undefined; compacto?: boolean }) {
  if (valor == null) return compacto ? null : <span className="rk-var rk-var-nd">sem comparação</span>;
  if (valor === 0) {
    return (
      <span className="rk-var rk-var-igual" title="Manteve a posição">
        <span aria-hidden="true">●</span> {compacto ? "=" : "manteve"}
      </span>
    );
  }
  const sobe = valor > 0;
  const n = Math.abs(valor);
  return (
    <span
      className={`rk-var ${sobe ? "rk-var-sobe" : "rk-var-desce"}`}
      title={`${sobe ? "Subiu" : "Caiu"} ${n} ${n === 1 ? "posição" : "posições"}`}
    >
      <span aria-hidden="true">{sobe ? "▲" : "▼"}</span>
      <span className="rk-sr">{sobe ? "subiu" : "caiu"}</span> {NUM.format(n)}
    </span>
  );
}

function Blocos({ blocos }: { blocos: BlocoTexto[] }) {
  const saida: React.ReactNode[] = [];
  let itens: string[] = [];
  const fecharLista = (chave: string) => {
    if (itens.length) {
      saida.push(
        <ul key={chave}>
          {itens.map((t, i) => <li key={i}>{t}</li>)}
        </ul>,
      );
      itens = [];
    }
  };
  blocos.forEach((b, i) => {
    if (b.tipo === "li") {
      itens.push(b.texto);
      return;
    }
    fecharLista(`ul-${i}`);
    saida.push(b.tipo === "h" ? <h3 key={i}>{b.texto}</h3> : <p key={i}>{b.texto}</p>);
  });
  fecharLista("ul-fim");
  return <>{saida}</>;
}

function Medidor({ rotulo, valor, descricao }: { rotulo: string; valor: number | null; descricao: string }) {
  return (
    <div className="rk-tile">
      <p className="rk-tile-rotulo">{rotulo}</p>
      <p className="rk-tile-valor">{percentual(valor)}</p>
      <div className="rk-medidor" role="img" aria-label={`${rotulo}: ${percentual(valor)}`}>
        <span style={{ width: `${Math.max(0, Math.min(100, valor ?? 0))}%` }} />
      </div>
      <p className="rk-tile-desc">{descricao}</p>
    </div>
  );
}

/** Barras horizontais de uma série só: rótulo à esquerda, valor no fim da barra. */
function BarrasHorizontais({
  dados,
  formatar,
  maximo,
  titulo,
}: {
  dados: { rotulo: string; valor: number; destaque?: boolean }[];
  formatar: (n: number) => string;
  maximo?: number;
  titulo: string;
}) {
  const topo = maximo ?? Math.max(...dados.map((d) => d.valor), 0);
  return (
    <ul className="rk-barras" aria-label={titulo}>
      {dados.map((d) => (
        <li key={d.rotulo} title={`${d.rotulo}: ${formatar(d.valor)}`} className={d.destaque ? "rk-destaque" : undefined}>
          <span className="rk-barras-rotulo">{d.rotulo}</span>
          <span className="rk-barras-trilho">
            <span className="rk-barras-barra" style={{ width: `${topo > 0 ? Math.max(1.5, (d.valor / topo) * 100) : 0}%` }} />
          </span>
          <span className="rk-barras-valor">{formatar(d.valor)}</span>
        </li>
      ))}
    </ul>
  );
}

/** Colunas de uma série (gasto por mês): rótulo só no maior valor e no último; o resto no tooltip. */
function Colunas({ dados, titulo }: { dados: { rotulo: string; valor: number }[]; titulo: string }) {
  const [ativo, setAtivo] = useState<number | null>(null);
  const topo = Math.max(...dados.map((d) => d.valor), 0);
  const iMax = dados.findIndex((d) => d.valor === topo);
  return (
    <figure className="rk-colunas" aria-label={titulo}>
      <div className="rk-colunas-area" onMouseLeave={() => setAtivo(null)}>
        {dados.map((d, i) => {
          const rotulada = i === iMax || i === dados.length - 1;
          return (
            <button
              type="button"
              key={d.rotulo}
              className="rk-coluna"
              onMouseEnter={() => setAtivo(i)}
              onFocus={() => setAtivo(i)}
              onBlur={() => setAtivo(null)}
              aria-label={`${d.rotulo}: ${BRL.format(d.valor)}`}
            >
              {(rotulada || ativo === i) && <span className="rk-coluna-valor">{BRL_CURTO.format(d.valor)}</span>}
              <span className="rk-coluna-barra" style={{ height: `${topo > 0 ? Math.max(2, (d.valor / topo) * 100) : 0}%` }} data-ativa={ativo === i || undefined} />
              <span className="rk-coluna-rotulo">{d.rotulo}</span>
            </button>
          );
        })}
      </div>
      {ativo !== null && dados[ativo] && (
        <figcaption className="rk-tooltip" role="status">
          {dados[ativo].rotulo} · <strong>{BRL.format(dados[ativo].valor)}</strong>
        </figcaption>
      )}
    </figure>
  );
}

function PosicaoCard({ p, anoAtual }: { p: PosicaoRanking; anoAtual: number }) {
  return (
    <li className="rk-posicao">
      <span className="rk-posicao-rotulo">{p.rotulo}</span>
      <span className="rk-posicao-valor">
        {p.acumulado != null ? `${NUM.format(p.acumulado)}º` : "—"}
        {p.total != null && <small> de {NUM.format(p.total)}</small>}
      </span>
      <span className="rk-posicao-ano">
        {p.anoAtual != null ? <>Em {anoAtual}: <strong>{NUM.format(p.anoAtual)}º</strong></> : <>Sem posição em {anoAtual}</>}
        <Variacao valor={p.variacao} compacto />
      </span>
    </li>
  );
}

function TabelaComposicao({ anos }: { anos: ComposicaoAno[] }) {
  const linhas: { rotulo: string; chave: keyof ComposicaoAno; grupo?: string }[] = [
    { rotulo: "Votações (V)", chave: "votacoes", grupo: "Nota base" },
    { rotulo: "Gastos (G)", chave: "gastos" },
    { rotulo: "Presença (PRE)", chave: "presenca" },
    { rotulo: "Privilégios (PRI)", chave: "privilegios" },
    { rotulo: "Processos (PRO)", chave: "processos", grupo: "Bônus e penalidades" },
    { rotulo: "Produção legislativa (PL)", chave: "producaoLegislativa" },
    { rotulo: "Articulação legislativa (AL)", chave: "articulacaoLegislativa" },
    { rotulo: "Nota do ano", chave: "pontuacao", grupo: "Resultado" },
  ];
  return (
    <div className="tabela-rolagem" tabIndex={0} role="region" aria-label="Tabela com rolagem horizontal">
      <table className="tabela rk-tabela">
        <thead>
          <tr>
            <th>Critério</th>
            {anos.map((a) => <th key={a.ano} className="num">{a.ano}</th>)}
          </tr>
        </thead>
        <tbody>
          {linhas.map((l) => (
            <tr key={l.chave} className={l.grupo ? "rk-grupo" : undefined} data-grupo={l.grupo}>
              <th scope="row">
                {l.grupo && <span className="rk-grupo-nome">{l.grupo}</span>}
                {l.rotulo}
              </th>
              {anos.map((a) => (
                <td key={a.ano} className="num">{nota(a[l.chave] as number | null)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Sobre({ perfil }: { perfil: PerfilRanking }) {
  const comNota = perfil.notasPorAno.filter((a) => a.pontuacao != null);
  return (
    <div className="rk-sobre">
      <article className="rk-texto">
        <h2 className="rk-titulo-secao">Trajetória</h2>
        {perfil.trajetoria.length ? (
          <Blocos blocos={perfil.trajetoria} />
        ) : (
          <p className="muted">A entidade ainda não publicou a trajetória deste parlamentar.</p>
        )}
      </article>
      <aside className="rk-lateral">
        {comNota.length > 0 && (
          <section className="rk-cartao">
            <h2 className="rk-titulo-secao">Critérios da nota</h2>
            <CriteriosPorAno anos={perfil.notasPorAno} anoInicial={perfil.anoAtual} />
          </section>
        )}
        {comNota.length > 0 && (
          <section className="rk-cartao">
            <h2 className="rk-titulo-secao">Notas por ano</h2>
            <BarrasHorizontais
              titulo="Nota publicada em cada ano (escala de 0 a 10)"
              dados={comNota.map((a) => ({ rotulo: String(a.ano), valor: a.pontuacao!, destaque: a.ano === perfil.anoAtual }))}
              formatar={(n) => nota(n)}
              maximo={10}
            />
            <p className="rk-rodape">
              Nota acumulada da legislatura: <strong>{nota(perfil.nota)}</strong>
            </p>
          </section>
        )}
        <section className="rk-cartao">
          <h2 className="rk-titulo-secao">Reconhecimentos</h2>
          {perfil.reconhecimentos.length ? (
            perfil.reconhecimentos.map((r, i) => (
              <div key={i} className="rk-reconhecimento">
                <Blocos blocos={r} />
              </div>
            ))
          ) : (
            <p className="muted small">Não há reconhecimentos registrados pela entidade.</p>
          )}
        </section>
      </aside>
      {perfil.notasPorAno.length > 0 && (
        <section className="rk-largo">
          <h2 className="rk-titulo-secao">Composição da pontuação</h2>
          <p className="muted small">
            Valores publicados pela entidade para cada critério. A metodologia de {perfil.anoAtual} usa outra escala em alguns
            critérios; compare anos com cautela.
          </p>
          <TabelaComposicao anos={perfil.notasPorAno} />
        </section>
      )}
    </div>
  );
}

function Atuacao({ atuacao }: { atuacao: NonNullable<PerfilRanking["atuacao"]> }) {
  const [votosVisiveis, setVotosVisiveis] = useState(15);
  const [frentesTodas, setFrentesTodas] = useState(false);
  const [despesasVisiveis, setDespesasVisiveis] = useState(10);
  const [filtroVoto, setFiltroVoto] = useState("todos");
  const votos = filtroVoto === "todos" ? atuacao.votos : atuacao.votos.filter((v) => v.voto === filtroVoto);
  const mensal = atuacao.despesaMensal.map((m) => {
    const [mes, ano] = m.mes.split("/");
    return { rotulo: `${MESES[Number(mes) - 1] ?? mes}/${(ano ?? "").slice(2)}`, valor: m.valor };
  });

  return (
    <div className="rk-atuacao">
      <div className="rk-tiles">
        <Medidor
          rotulo="Alinhamento ao governo"
          valor={atuacao.alinhamentoGoverno}
          descricao="Votos que seguiram a orientação do governo"
        />
        <Medidor
          rotulo="Fidelidade partidária"
          valor={atuacao.fidelidadePartidaria}
          descricao="Votos que seguiram a orientação do partido"
        />
        <div className="rk-tile">
          <p className="rk-tile-rotulo">Proposições de autoria</p>
          <p className="rk-tile-valor">{atuacao.totalProposicoes != null ? NUM.format(atuacao.totalProposicoes) : "—"}</p>
          <p className="rk-tile-desc">Total de proposições apresentadas no mandato</p>
        </div>
        <div className="rk-tile">
          <p className="rk-tile-rotulo">Votações registradas</p>
          <p className="rk-tile-valor">{NUM.format(atuacao.totalVotos)}</p>
          <p className="rk-tile-desc">Votações nominais acompanhadas pela entidade</p>
        </div>
      </div>

      <div className="rk-duas">
        <section className="rk-cartao">
          <h2 className="rk-titulo-secao">Histórico de votações</h2>
          {atuacao.resumoVotos.length > 0 && (
            <BarrasHorizontais
              titulo="Distribuição dos votos registrados"
              dados={atuacao.resumoVotos.map((r) => ({ rotulo: r.voto, valor: r.total }))}
              formatar={(n) => `${NUM.format(n)} (${Math.round((n / Math.max(1, atuacao.totalVotos)) * 100)}%)`}
            />
          )}
          <div className="rk-chips" role="group" aria-label="Filtrar votos">
            {["todos", ...atuacao.resumoVotos.map((r) => r.voto)].map((v) => (
              <button
                key={v}
                type="button"
                className="rk-chip"
                aria-pressed={filtroVoto === v}
                onClick={() => {
                  setFiltroVoto(v);
                  setVotosVisiveis(15);
                }}
              >
                {v === "todos" ? "Todos" : v}
              </button>
            ))}
          </div>
          <ul className="rk-votos">
            {votos.slice(0, votosVisiveis).map((v, i) => (
              <li key={`${v.id}-${i}`}>
                <span>{v.projeto}</span>
                <span className={`rk-voto rk-voto-${v.voto.toLowerCase().replace(/[^a-z]/g, "")}`}>{v.voto}</span>
              </li>
            ))}
          </ul>
          {votos.length > votosVisiveis && (
            <button type="button" className="rk-mais" onClick={() => setVotosVisiveis((n) => n + 30)}>
              Ver mais votações
            </button>
          )}
          {atuacao.totalVotos > atuacao.votos.length && (
            <p className="rk-rodape">Exibindo as {NUM.format(atuacao.votos.length)} votações mais recentes.</p>
          )}
        </section>

        <section className="rk-cartao">
          <h2 className="rk-titulo-secao">Comissões</h2>
          {atuacao.comissoes.length ? (
            <ol className="rk-linha-tempo">
              {atuacao.comissoes.map((c, i) => (
                <li key={`${c.nome}-${i}`}>
                  <p>{c.nome}</p>
                  <span>
                    <span className="rk-papel">{c.papel}</span>
                    {c.inicio && <> · desde {dataExtenso(c.inicio)}</>}
                  </span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="muted small">Nenhuma comissão registrada.</p>
          )}

          <h2 className="rk-titulo-secao rk-espaco">Frentes parlamentares</h2>
          {atuacao.frentes.length ? (
            <>
              <ul className="rk-frentes">
                {(frentesTodas ? atuacao.frentes : atuacao.frentes.slice(0, 10)).map((f, i) => <li key={`${f}-${i}`}>{f}</li>)}
              </ul>
              {atuacao.frentes.length > 10 && (
                <button type="button" className="rk-mais" onClick={() => setFrentesTodas((v) => !v)}>
                  {frentesTodas ? "Ver menos" : `Ver todas as ${NUM.format(atuacao.frentes.length)} frentes`}
                </button>
              )}
            </>
          ) : (
            <p className="muted small">Nenhuma frente registrada.</p>
          )}
        </section>
      </div>

      <section className="rk-cartao">
        <div className="rk-cabecalho-secao">
          <h2 className="rk-titulo-secao">Despesas da cota parlamentar</h2>
          <div className="rk-totais">
            <span>
              <small>Gasto no período</small>
              <strong>{atuacao.totalPeriodo != null ? BRL.format(atuacao.totalPeriodo) : "—"}</strong>
            </span>
            <span>
              <small>Média mensal</small>
              <strong>{atuacao.mediaMensal != null ? BRL.format(atuacao.mediaMensal) : "—"}</strong>
            </span>
          </div>
        </div>
        <div className="rk-duas rk-duas-despesas">
          {mensal.length > 0 && (
            <div>
              <h3 className="rk-subtitulo">Evolução mensal · últimos 12 meses</h3>
              <Colunas dados={mensal} titulo="Gasto da cota parlamentar por mês" />
            </div>
          )}
          {atuacao.despesasPorTipo.length > 0 && (
            <div>
              <h3 className="rk-subtitulo">Por tipo de despesa · todo o mandato</h3>
              <BarrasHorizontais
                titulo="Despesas registradas por tipo"
                dados={atuacao.despesasPorTipo.slice(0, 6).map((t) => ({ rotulo: t.tipo, valor: t.valor }))}
                formatar={(n) => BRL_CURTO.format(n)}
              />
            </div>
          )}
        </div>
        {atuacao.despesas.length > 0 && (
          <>
            <h3 className="rk-subtitulo">Lançamentos recentes</h3>
            <div className="tabela-rolagem" tabIndex={0} role="region" aria-label="Tabela com rolagem horizontal">
              <table className="tabela rk-tabela">
                <thead>
                  <tr>
                    <th>Data</th>
                    <th>Fornecedor</th>
                    <th>Tipo</th>
                    <th className="num">Valor</th>
                  </tr>
                </thead>
                <tbody>
                  {atuacao.despesas.slice(0, despesasVisiveis).map((d, i) => (
                    <tr key={i}>
                      <td>{dataBr(d.data)}</td>
                      <td>{d.fornecedor}</td>
                      <td className="muted">{d.tipo}</td>
                      <td className="num">{BRL.format(d.valor)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {atuacao.despesas.length > despesasVisiveis && (
              <button type="button" className="rk-mais" onClick={() => setDespesasVisiveis((n) => n + 20)}>
                Ver mais lançamentos
              </button>
            )}
            <p className="rk-rodape">
              {NUM.format(atuacao.totalDespesasRegistradas)} lançamentos registrados; a soma por tipo considera todos eles.
            </p>
          </>
        )}
      </section>
    </div>
  );
}

function Historico({ historico }: { historico: NonNullable<PerfilRanking["historico"]> }) {
  const [ano, setAno] = useState(historico.candidaturas[0]?.ano ?? 0);
  const [bensTodos, setBensTodos] = useState(false);
  const c = historico.candidaturas.find((x) => x.ano === ano) ?? historico.candidaturas[0];
  if (!c) return <p className="muted">A entidade não publicou candidaturas deste parlamentar.</p>;
  const bens = bensTodos ? c.bens : c.bens.slice(0, 8);

  return (
    <div className="rk-historico">
      <div className="rk-anos" role="tablist" aria-label="Ano da eleição">
        {historico.candidaturas.map((x) => (
          <button
            key={x.ano}
            type="button"
            role="tab"
            aria-selected={x.ano === c.ano}
            className="rk-ano"
            onClick={() => {
              setAno(x.ano);
              setBensTodos(false);
            }}
          >
            {x.ano}
          </button>
        ))}
      </div>

      <div className="rk-duas">
        <section className="rk-cartao">
          <h2 className="rk-titulo-secao">Candidatura em {c.ano}</h2>
          <div className="rk-resultado">
            <span>
              <small>Votos</small>
              <strong>{c.votos != null && c.votos > 0 ? NUM.format(c.votos) : "—"}</strong>
            </span>
            <span className="rk-selo">{c.resultado ?? c.situacao ?? "Resultado não informado"}</span>
          </div>
          <dl className="rk-dados">
            <div><dt>Cargo disputado</dt><dd>{c.cargo || "—"}</dd></div>
            <div><dt>Nome na urna</dt><dd>{c.nomeUrna || "—"}</dd></div>
            <div><dt>Número</dt><dd>{c.numero || "—"}</dd></div>
            <div><dt>Partido</dt><dd>{c.partidoSigla ? `${c.partidoSigla} · ${c.partidoNome}` : c.partidoNome || "—"}</dd></div>
            {c.situacao && <div><dt>Situação da candidatura</dt><dd>{c.situacao}</dd></div>}
          </dl>
        </section>
        <section className="rk-cartao">
          <h2 className="rk-titulo-secao">Dados civis</h2>
          <dl className="rk-dados">
            {c.dadosCivis.map((d) => (
              <div key={d.rotulo}><dt>{d.rotulo}</dt><dd>{d.valor}</dd></div>
            ))}
          </dl>
        </section>
      </div>

      <div className="rk-duas">
        <section className="rk-cartao">
          <div className="rk-cabecalho-secao">
            <h2 className="rk-titulo-secao">Bens declarados em {c.ano}</h2>
            <strong className="rk-total-bens">{BRL.format(c.totalBens)}</strong>
          </div>
          {c.bens.length ? (
            <>
              <ul className="rk-bens">
                {bens.map((b, i) => (
                  <li key={i}>
                    <span>
                      <strong>{b.tipo}</strong>
                      <small>{b.descricao}</small>
                    </span>
                    <span className="rk-bens-valor">{BRL.format(b.valor)}</span>
                  </li>
                ))}
              </ul>
              {c.bens.length > 8 && (
                <button type="button" className="rk-mais" onClick={() => setBensTodos((v) => !v)}>
                  {bensTodos ? "Ver menos" : `Ver os ${NUM.format(c.bens.length)} bens`}
                </button>
              )}
            </>
          ) : (
            <p className="muted small">Nenhum bem declarado nesta candidatura.</p>
          )}
        </section>
        {historico.evolucaoBens.length > 0 && (
          <section className="rk-cartao">
            <h2 className="rk-titulo-secao">Evolução do patrimônio</h2>
            <BarrasHorizontais
              titulo="Total de bens declarados por eleição"
              dados={historico.evolucaoBens.map((e) => ({ rotulo: String(e.ano), valor: e.valor, destaque: e.ano === c.ano }))}
              formatar={(n) => BRL_CURTO.format(n)}
            />
            <p className="rk-rodape">Valores declarados ao TSE, sem correção monetária.</p>
          </section>
        )}
      </div>
    </div>
  );
}

export function PerfilRankingConteudo({ perfil }: { perfil: PerfilRanking }) {
  const [aba, setAba] = useState<Aba>("sobre");

  useEffect(() => {
    const deHash = () => {
      const h = window.location.hash.slice(1);
      if (ABAS.some((a) => a.id === h)) setAba(h as Aba);
    };
    deHash();
    window.addEventListener("hashchange", deHash);
    return () => window.removeEventListener("hashchange", deHash);
  }, []);

  // As abas grudam logo abaixo do cabeçalho do site, cuja altura muda com a largura da tela.
  useEffect(() => {
    const cabecalho = document.querySelector<HTMLElement>(".site-header");
    if (!cabecalho) return;
    const medir = () =>
      document.documentElement.style.setProperty("--altura-cabecalho", `${cabecalho.getBoundingClientRect().height}px`);
    medir();
    const observador = new ResizeObserver(medir);
    observador.observe(cabecalho);
    return () => observador.disconnect();
  }, []);

  const posicoes = useMemo(() => perfil.posicoes, [perfil.posicoes]);

  function escolher(id: Aba) {
    setAba(id);
    window.history.replaceState(null, "", `#${id}`);
  }

  return (
    <>
      {posicoes.length > 0 && (
        <section className="rk-posicoes-bloco" aria-labelledby="rk-posicoes-titulo">
          <div className="rk-cabecalho-secao">
            <h2 id="rk-posicoes-titulo" className="rk-titulo-secao">Posições no ranking</h2>
            <span className="muted small">Acumulado da legislatura · variação em {perfil.anoAtual}</span>
          </div>
          <ul className="rk-posicoes">
            {posicoes.map((p) => <PosicaoCard key={p.chave} p={p} anoAtual={perfil.anoAtual} />)}
          </ul>
        </section>
      )}

      <div className="rk-abas" role="tablist" aria-label="Seções do perfil">
        {ABAS.map((a) => (
          <button
            key={a.id}
            id={`rk-aba-${a.id}`}
            type="button"
            role="tab"
            aria-selected={aba === a.id}
            aria-controls={`rk-painel-${a.id}`}
            className="rk-aba"
            onClick={() => escolher(a.id)}
          >
            {a.rotulo}
          </button>
        ))}
      </div>

      <div id={`rk-painel-${aba}`} role="tabpanel" aria-labelledby={`rk-aba-${aba}`} className="rk-painel">
        {aba === "sobre" && <Sobre perfil={perfil} />}
        {aba === "atuacao" &&
          (perfil.atuacao ? <Atuacao atuacao={perfil.atuacao} /> : <p className="muted">A entidade não publicou dados de atuação.</p>)}
        {aba === "historico" &&
          (perfil.historico ? <Historico historico={perfil.historico} /> : <p className="muted">A entidade não publicou o histórico eleitoral.</p>)}
      </div>
    </>
  );
}
