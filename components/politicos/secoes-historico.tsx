import type { ReactNode } from "react";

import type { Bens, Bloco, Eleicao, Link } from "@/lib/perfil";
import type { ContasCampanha, Emendas, EmendasPix, Frentes } from "@/lib/perfil-extra";

/**
 * Seções de patrimônio, eleições, contas de campanha e lacunas da ficha de um político,
 * escritas para leitura rápida: uma frase-resumo, barras com a proporção e listas curtas
 * (o resto fica atrás de "ver todos"). Tudo é HTML do servidor; não precisa de JS.
 */

const REAL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const NUM = new Intl.NumberFormat("pt-BR");

/** R$ 554 mil, R$ 1,3 mi: para frases e rótulos. O valor exato fica no title. */
function realResumido(valor: number) {
  const abs = Math.abs(valor);
  if (abs >= 1e9) return `R$ ${(valor / 1e9).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} bi`;
  if (abs >= 1e6) return `R$ ${(valor / 1e6).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mi`;
  if (abs >= 1e4) return `R$ ${Math.round(valor / 1e3).toLocaleString("pt-BR")} mil`;
  return REAL.format(valor);
}

function porcento(parte: number, todo: number) {
  if (!todo) return "—";
  const p = (parte / todo) * 100;
  return `${p < 1 && p > 0 ? "<1" : Math.round(p).toLocaleString("pt-BR")}%`;
}

const CORES = ["#34a89a", "#e0a43a", "#6c8ef5", "#d36b8f", "#8fbf5a", "#9aa5b1", "#b98cf0", "#5fc4d9"];

interface Fatia {
  rotulo: string;
  valor: number;
  cor?: string;
  detalhe?: string;
}

/** Barra empilhada com legenda: mostra de relance como um total se divide. */
function BarraComposicao({
  fatias,
  total,
  rotulo,
  contagem = false,
}: {
  fatias: Fatia[];
  total: number;
  rotulo: string;
  /** Valores são quantidades, não reais: a legenda mostra só o detalhe e a porcentagem. */
  contagem?: boolean;
}) {
  const valor = (v: number) => (contagem ? NUM.format(v) : REAL.format(v));
  const visiveis = fatias.filter((f) => f.valor > 0);
  if (!visiveis.length || !total) return null;
  return (
    <div className="composicao">
      <div className="composicao-barra" role="img" aria-label={`${rotulo}: ${visiveis.map((f) => `${f.rotulo} ${porcento(f.valor, total)}`).join(", ")}`}>
        {visiveis.map((f, i) => (
          <span
            key={f.rotulo}
            style={{ width: `${(f.valor / total) * 100}%`, background: f.cor ?? CORES[i % CORES.length] }}
            title={`${f.rotulo}: ${valor(f.valor)}`}
          />
        ))}
      </div>
      <ul className="composicao-legenda">
        {visiveis.map((f, i) => (
          <li key={f.rotulo}>
            <i style={{ background: f.cor ?? CORES[i % CORES.length] }} aria-hidden="true" />
            <span className="composicao-nome">
              {f.rotulo}
              {f.detalhe && <span className="muted"> · {f.detalhe}</span>}
            </span>
            {!contagem && <strong title={REAL.format(f.valor)}>{realResumido(f.valor)}</strong>}
            <span className="muted">{porcento(f.valor, total)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

interface ItemRanking {
  chave: string;
  nome: string;
  valor: number;
  detalhe?: string;
}

/** Lista ordenada com barra proporcional; mostra os primeiros e guarda o resto num "ver todos". */
function ListaRanking({ itens, total, visiveis = 5, rotuloMais }: { itens: ItemRanking[]; total: number; visiveis?: number; rotuloMais: string }) {
  const maior = Math.max(1, ...itens.map((i) => i.valor));
  const linha = (i: ItemRanking) => (
    <li key={i.chave}>
      <div className="ranking-linha-topo">
        <span className="ranking-linha-nome">
          {i.nome}
          {i.detalhe && <span className="muted"> · {i.detalhe}</span>}
        </span>
        <span className="ranking-linha-valor">
          <strong title={REAL.format(i.valor)}>{REAL.format(i.valor)}</strong>
          {total > 0 && <span className="muted"> {porcento(i.valor, total)}</span>}
        </span>
      </div>
      <span className="ranking-linha-trilho" aria-hidden="true">
        <span style={{ width: `${(i.valor / maior) * 100}%` }} />
      </span>
    </li>
  );
  return (
    <>
      <ol className="ranking-linhas">{itens.slice(0, visiveis).map(linha)}</ol>
      {itens.length > visiveis && (
        <details className="ver-todos">
          <summary>
            {rotuloMais} ({NUM.format(itens.length - visiveis)} a mais)
          </summary>
          <ol className="ranking-linhas" start={visiveis + 1}>
            {itens.slice(visiveis).map(linha)}
          </ol>
        </details>
      )}
    </>
  );
}

function Resumo({ children }: { children: ReactNode }) {
  return <p className="secao-resumo">{children}</p>;
}

function SemDados({ bloco }: { bloco: Extract<Bloco<unknown>, { ok: false }> }) {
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

/* ---------------------------------- Bens ---------------------------------- */

const CATEGORIAS_BENS: { rotulo: string; teste: RegExp; cor: string }[] = [
  { rotulo: "Empresas e participações", teste: /quota|quinh|participa|empresa|a[çc][õo]es/i, cor: "#b98cf0" },
  { rotulo: "Imóveis", teste: /casa|apartamento|terreno|im[óo]ve|pr[ée]dio|sala|loja|galp[ãa]o|fazenda|s[íi]tio|ch[áa]cara|lote|constru/i, cor: "#34a89a" },
  { rotulo: "Veículos", teste: /ve[íi]culo|autom|caminh|motocic|aeronave|embarca|lancha|barco/i, cor: "#6c8ef5" },
  { rotulo: "Dinheiro e aplicações", teste: /dep[óo]sito|poupan|aplica|fundo|esp[ée]cie|t[íi]tulo|previd|vgbl|pgbl|cr[ée]dito|cripto|renda fixa|conta/i, cor: "#e0a43a" },
];

function categoriaBem(tipo: string) {
  return CATEGORIAS_BENS.find((c) => c.teste.test(tipo)) ?? { rotulo: "Outros bens", teste: /./, cor: "#9aa5b1" };
}

export function SecaoBens({ nome, bens }: { nome: string; bens: Bloco<Bens> | null }) {
  if (!bens) return null;
  return (
    <section className="politico-secao" id="bens" aria-labelledby="bens-titulo">
      <h2 id="bens-titulo">Patrimônio declarado</h2>
      {!bens.ok ? (
        <SemDados bloco={bens} />
      ) : (
        <ConteudoBens nome={nome} d={bens.dados} />
      )}
    </section>
  );
}

function ConteudoBens({ nome, d }: { nome: string; d: Bens }) {
  const porCategoria = new Map<string, { valor: number; n: number; cor: string }>();
  for (const item of d.itens) {
    const c = categoriaBem(item.tipo);
    const atual = porCategoria.get(c.rotulo) ?? { valor: 0, n: 0, cor: c.cor };
    porCategoria.set(c.rotulo, { ...atual, valor: atual.valor + item.valor, n: atual.n + 1 });
  }
  const fatias = [...porCategoria]
    .map(([rotulo, v]) => ({ rotulo, valor: v.valor, cor: v.cor, detalhe: `${v.n} ${v.n === 1 ? "item" : "itens"}` }))
    .sort((a, b) => b.valor - a.valor);
  const maior = fatias[0];
  return (
    <>
      <Resumo>
        Na eleição de {d.eleicao}, {nome} declarou ao TSE <strong>{REAL.format(d.total)}</strong> em{" "}
        {d.itens.length === 1 ? "1 bem" : `${NUM.format(d.itens.length)} bens`}
        {maior && fatias.length > 1 ? (
          <>
            , a maior parte em <strong>{maior.rotulo.toLowerCase()}</strong> ({porcento(maior.valor, d.total)}).
          </>
        ) : (
          "."
        )}
      </Resumo>
      <BarraComposicao fatias={fatias} total={d.total} rotulo="Patrimônio por tipo" />
      <h3>Item por item</h3>
      <ListaRanking
        itens={d.itens.map((b, i) => ({
          chave: `${b.tipo}-${i}`,
          nome: b.tipo,
          detalhe: b.descricao && b.descricao.toUpperCase() !== b.tipo.toUpperCase() ? b.descricao : undefined,
          valor: b.valor,
        }))}
        total={d.total}
        visiveis={6}
        rotuloMais="Ver todos os bens"
      />
      <p className="muted small">
        Valores informados pelo próprio candidato no registro da candidatura, sem correção pela inflação. Não é uma
        auditoria do patrimônio.
      </p>
    </>
  );
}

/* -------------------------------- Eleições -------------------------------- */

function tipoResultado(resultado: string): "eleito" | "suplente" | "nao" | "outro" {
  const r = resultado.toLowerCase();
  if (/n[ãa]o eleito|indeferid|cassad|renúncia|renuncia/.test(r)) return "nao";
  if (/suplente/.test(r)) return "suplente";
  if (/eleito|m[ée]dia|^qp/.test(r)) return "eleito";
  return "outro";
}

function rotuloResultado(resultado: string) {
  const r = resultado.trim();
  if (/^m[ée]dia$/i.test(r)) return "Eleito por média";
  if (/^eleito por qp$/i.test(r)) return "Eleito (quociente partidário)";
  return r.charAt(0).toUpperCase() + r.slice(1).toLowerCase();
}

export function SecaoEleicoes({
  nome,
  eleicoes,
  limites,
  mostrarLimites,
}: {
  nome: string;
  eleicoes: Eleicao[];
  limites: { rotulo: string; valor: number }[];
  mostrarLimites: boolean;
}) {
  if (!eleicoes.length && !(mostrarLimites && limites.length)) return null;
  const vitorias = eleicoes.filter((e) => tipoResultado(e.resultado) === "eleito").length;
  const partidos = [...new Set(eleicoes.map((e) => e.partido))];
  const primeira = eleicoes.at(-1);
  return (
    <section className="politico-secao" id="eleicoes" aria-labelledby="eleicoes-titulo">
      <h2 id="eleicoes-titulo">Trajetória eleitoral</h2>
      {eleicoes.length > 0 && (
        <>
          <Resumo>
            {nome} disputou <strong>{eleicoes.length === 1 ? "1 eleição" : `${eleicoes.length} eleições`}</strong>
            {primeira && eleicoes.length > 1 ? ` desde ${primeira.ano}` : ""} e foi eleito(a) em{" "}
            <strong>{vitorias === 1 ? "1 delas" : `${vitorias} delas`}</strong>
            {partidos.length > 1 ? `, passando por ${partidos.length} partidos (${partidos.join(", ")})` : ""}.
          </Resumo>
          <ol className="linha-tempo">
            {eleicoes.map((e, i) => {
              const tipo = tipoResultado(e.resultado);
              return (
                <li key={`${e.ano}-${e.cargo}-${i}`} className={`linha-tempo-item resultado-${tipo}`}>
                  <span className="linha-tempo-ano">{e.ano}</span>
                  <span className="linha-tempo-marco" aria-hidden="true" />
                  <div className="linha-tempo-conteudo">
                    <p className="linha-tempo-cargo">
                      {e.cargo} <span className="muted">· {e.local}</span>
                    </p>
                    <p className="linha-tempo-meta">
                      <span className="chip-partido">{e.partido}</span>
                      <span className={`selo-resultado selo-${tipo}`}>{rotuloResultado(e.resultado)}</span>
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
        </>
      )}
      {mostrarLimites && limites.length > 0 && (
        <p className="muted small">
          {limites.map((l) => `${l.rotulo}: ${REAL.format(l.valor)}`).join(" · ")}.
        </p>
      )}
    </section>
  );
}

/* ---------------------------- Contas da campanha --------------------------- */

const CORES_ORIGEM: Record<string, string> = {
  Partidos: "#34a89a",
  "Pessoas físicas": "#6c8ef5",
  "Recursos próprios": "#e0a43a",
  "Outros candidatos": "#d36b8f",
  "Financiamento coletivo": "#8fbf5a",
  Internet: "#5fc4d9",
  Empresas: "#b98cf0",
  "Origem não identificada": "#9aa5b1",
};

export function SecaoContas({ nome, contas }: { nome: string; contas: Bloco<ContasCampanha> | null }) {
  if (!contas) return null;
  return (
    <section className="politico-secao" id="contas" aria-labelledby="contas-titulo">
      <h2 id="contas-titulo">Dinheiro da campanha</h2>
      {!contas.ok ? <SemDados bloco={contas} /> : <ConteudoContas nome={nome} c={contas.dados} />}
    </section>
  );
}

function ConteudoContas({ nome, c }: { nome: string; c: ContasCampanha }) {
  const publico = c.fundos.filter((f) => f.rotulo !== "Outros recursos").reduce((s, f) => s + f.valor, 0);
  const sobra = c.recebido - c.gasto;
  return (
    <>
      <Resumo>
        Na campanha de {c.ano}, {nome} recebeu <strong>{realResumido(c.recebido)}</strong> e gastou{" "}
        <strong>{realResumido(c.gasto)}</strong>
        {c.limite ? <> ({porcento(c.gasto, c.limite)} do limite permitido)</> : ""}.
        {publico > 0 && (
          <>
            {" "}
            Desse gasto, <strong>{realResumido(publico)}</strong> ({porcento(publico, c.gasto)}) saíram de fundos públicos.
          </>
        )}
      </Resumo>

      <div className="contas-placar">
        <div>
          <p>Recebido</p>
          <strong>{REAL.format(c.recebido)}</strong>
        </div>
        <div>
          <p>Gasto</p>
          <strong>{REAL.format(c.gasto)}</strong>
        </div>
        <div>
          <p>{sobra >= 0 ? "Sobrou" : "Gastou além do recebido"}</p>
          <strong>{REAL.format(Math.abs(sobra))}</strong>
        </div>
        {c.limite ? (
          <div>
            <p>Limite legal de gastos</p>
            <strong>{REAL.format(c.limite)}</strong>
            <span className="contas-limite" aria-hidden="true">
              <span style={{ width: `${Math.min(100, (c.gasto / c.limite) * 100)}%` }} />
            </span>
          </div>
        ) : null}
      </div>

      {c.origens.length > 0 && (
        <>
          <h3>De onde veio o dinheiro</h3>
          <BarraComposicao
            rotulo="Origem das receitas"
            total={c.recebido}
            fatias={[
              ...c.origens.map((o) => ({
                rotulo: o.rotulo,
                valor: o.valor,
                cor: CORES_ORIGEM[o.rotulo],
                detalhe: `${NUM.format(o.n)} ${o.n === 1 ? "repasse" : "repasses"}`,
              })),
              // O TSE não detalha toda receita por origem (ex.: rendimentos, estimáveis); a diferença fica explícita.
              {
                rotulo: "Sem origem detalhada pelo TSE",
                valor: Math.max(0, c.recebido - c.origens.reduce((soma, o) => soma + o.valor, 0)),
                cor: "#4a5156",
              },
            ]}
          />
        </>
      )}

      {c.fundos.length > 0 && (
        <>
          <h3>Quanto do gasto foi dinheiro público</h3>
          <BarraComposicao
            rotulo="Recursos usados nas despesas"
            total={c.fundos.reduce((s, f) => s + f.valor, 0)}
            fatias={c.fundos.map((f) => ({
              rotulo: f.rotulo === "Outros recursos" ? "Outros recursos (doações e próprios)" : f.rotulo,
              valor: f.valor,
              cor: f.rotulo === "Outros recursos" ? "#4a5156" : f.rotulo.startsWith("Fundo Especial") ? "#e0a43a" : "#34a89a",
            }))}
          />
        </>
      )}

      <div className="contas-colunas">
        {c.doadores.length > 0 && (
          <div>
            <h3>Quem mais doou</h3>
            <ListaRanking
              itens={c.doadores.map((d, i) => ({ chave: `${d.nome}-${i}`, nome: d.nome, valor: d.valor, detalhe: d.n > 1 ? `${d.n} doações` : undefined }))}
              total={c.recebido}
              rotuloMais="Ver todos os doadores"
            />
          </div>
        )}
        {c.fornecedores.length > 0 && (
          <div>
            <h3>Quem mais recebeu da campanha</h3>
            <ListaRanking
              itens={c.fornecedores.map((f, i) => ({ chave: `${f.nome}-${i}`, nome: f.nome, valor: f.valor, detalhe: f.n > 1 ? `${f.n} pagamentos` : undefined }))}
              total={c.gasto}
              rotuloMais="Ver todos os fornecedores"
            />
          </div>
        )}
      </div>

      {c.despesasPorTipo.length > 0 && (
        <details className="ver-todos">
          <summary>Com o que a campanha gastou ({c.despesasPorTipo.length} tipos de despesa)</summary>
          <ListaRanking
            itens={c.despesasPorTipo.map((d) => ({ chave: d.tipo, nome: d.tipo, valor: d.valor, detalhe: `${NUM.format(d.n)} ${d.n === 1 ? "nota" : "notas"}` }))}
            total={c.gasto}
            visiveis={c.despesasPorTipo.length}
            rotuloMais=""
          />
        </details>
      )}

      <p className="muted small">
        Valores declarados à Justiça Eleitoral na prestação de contas{c.atualizadaEm ? `, atualizada em ${c.atualizadaEm}` : ""}.
        Mostramos só o nome de doadores e fornecedores, sem CPF ou CNPJ.
      </p>
    </>
  );
}

/* -------------------------------- Emendas --------------------------------- */

/** O Portal da Transparência usa rótulos técnicos para a localidade; traduzimos os genéricos. */
function rotuloLocal(local: string) {
  const l = local.trim();
  if (/^m[úu]ltiplo$/i.test(l)) return "Vários municípios (sem detalhe por cidade)";
  if (/^nacional$/i.test(l)) return "Abrangência nacional";
  const uf = l.match(/^(.+?) \(UF\)$/);
  if (uf) return `Estado: ${nomeTitulo(uf[1] ?? l)}`;
  const cidade = l.match(/^(.+?) - ([A-Z]{2})$/);
  if (cidade) return `${nomeTitulo(cidade[1] ?? l)} (${cidade[2]})`;
  return nomeTitulo(l);
}

function nomeTitulo(s: string) {
  return s
    .toLowerCase()
    .replace(/(^|\s|-)(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase())
    .replace(/(?<=\s)(De|Da|Do|Das|Dos|E)(?=\s)/g, (m) => m.toLowerCase());
}

const CORES_AREA = ["#34a89a", "#6c8ef5", "#e0a43a", "#d36b8f", "#8fbf5a", "#b98cf0", "#5fc4d9", "#9aa5b1"];

export function SecaoEmendas({ nome, emendas }: { nome: string; emendas: Bloco<Emendas> | null }) {
  if (!emendas) return null;
  return (
    <section className="politico-secao" id="emendas" aria-labelledby="emendas-titulo">
      <h2 id="emendas-titulo">Emendas parlamentares</h2>
      {!emendas.ok ? <SemDados bloco={emendas} /> : <ConteudoEmendas nome={nome} e={emendas.dados} />}
    </section>
  );
}

function ConteudoEmendas({ nome, e }: { nome: string; e: Emendas }) {
  const anos = e.anos.slice().sort((a, b) => a - b).join(" e ");
  const n = e.itens.length;
  const maiorArea = e.porFuncao.slice().sort((a, b) => b.pago - a.pago)[0];
  const execucao = e.empenhado ? Math.min(100, (e.pago / e.empenhado) * 100) : 0;
  if (!n && !e.empenhado && !e.pago) {
    return <Resumo>Nenhuma emenda individual deste parlamentar foi encontrada no Portal da Transparência para {anos}.</Resumo>;
  }
  return (
    <>
      <Resumo>
        Em {anos}, {nome} indicou{" "}
        <strong>{n === 1 ? "1 emenda" : `${NUM.format(n)} emendas`}</strong> no Orçamento federal, com{" "}
        <strong>{realResumido(e.empenhado)}</strong> reservados para elas. Já foram pagos{" "}
        <strong>{realResumido(e.pago)}</strong>
        {e.empenhado ? <> ({porcento(e.pago, e.empenhado)} do reservado)</> : ""}
        {maiorArea && maiorArea.pago > 0 ? (
          <>
            , a maior parte para <strong>{maiorArea.funcao.toLowerCase()}</strong> ({porcento(maiorArea.pago, e.pago)})
          </>
        ) : null}
        .
      </Resumo>
      <p className="muted small explicacao">
        Emenda é a parte do Orçamento que cada parlamentar decide para onde vai. <em>Reservado</em> (empenhado) é o
        valor comprometido pelo governo; <em>pago</em> é o que já saiu do caixa, incluindo pagamentos atrasados de anos
        anteriores.
      </p>

      <div className="contas-placar">
        <div>
          <p>Reservado (empenhado)</p>
          <strong>{REAL.format(e.empenhado)}</strong>
        </div>
        <div>
          <p>Pago</p>
          <strong>{REAL.format(e.pago)}</strong>
          <span className="contas-limite" aria-hidden="true">
            <span style={{ width: `${execucao}%` }} />
          </span>
        </div>
        <div>
          <p>Ainda não pago</p>
          <strong>{REAL.format(Math.max(0, e.empenhado - e.pago))}</strong>
        </div>
      </div>

      {e.porFuncao.length > 0 && (
        <>
          <h3>Para que área foi o dinheiro pago</h3>
          <BarraComposicao
            rotulo="Valor pago por área"
            total={e.porFuncao.reduce((soma, f) => soma + f.pago, 0)}
            fatias={e.porFuncao
              .slice()
              .sort((a, b) => b.pago - a.pago)
              .map((f, i) => ({
                rotulo: f.funcao,
                valor: f.pago,
                cor: CORES_AREA[i % CORES_AREA.length],
                detalhe: `${NUM.format(f.n)} ${f.n === 1 ? "emenda" : "emendas"}`,
              }))}
          />
        </>
      )}

      {e.porLocal.length > 0 && (
        <>
          <h3>Onde o dinheiro foi aplicado</h3>
          <ListaRanking
            itens={e.porLocal
              .slice()
              .sort((a, b) => b.pago - a.pago)
              .map((l) => ({
                chave: l.local,
                nome: rotuloLocal(l.local),
                valor: l.pago,
                detalhe: `${NUM.format(l.n)} ${l.n === 1 ? "emenda" : "emendas"}`,
              }))}
            total={e.pago}
            rotuloMais="Ver todas as localidades"
          />
        </>
      )}

      {n > 0 && (
        <details className="ver-todos">
          <summary>Emenda por emenda ({NUM.format(n)})</summary>
          <ListaRanking
            itens={e.itens
              .slice()
              .sort((a, b) => b.pago - a.pago || b.empenhado - a.empenhado)
              .map((i) => ({
                chave: `${i.codigo}-${i.ano}`,
                nome: `${i.funcao} · ${rotuloLocal(i.local)}`,
                valor: i.pago,
                detalhe: `${i.ano} · nº ${i.codigo}${i.empenhado ? ` · reservado ${realResumido(i.empenhado)}` : ""}`,
              }))}
            total={e.pago}
            visiveis={n}
            rotuloMais=""
          />
        </details>
      )}

      <p className="muted small carimbo">
        Fonte:{" "}
        <a href="https://portaldatransparencia.gov.br/emendas" target="_blank" rel="noopener noreferrer">
          Portal da Transparência (CGU)
        </a>
        . Valores do autor da emenda; não incluem emendas de bancada ou de comissão.
      </p>
    </>
  );
}

/* ------------------------------ O que falta ------------------------------- */

/* ------------------------------- Emendas Pix ------------------------------ */

export function SecaoEmendasPix({ nome, pix }: { nome: string; pix: Bloco<EmendasPix> | null }) {
  if (!pix) return null;
  // Quem nunca mandou emenda Pix não precisa de um bloco vazio.
  if (!pix.ok && /não traz/.test(pix.motivo)) return null;
  return (
    <section className="politico-secao" id="emendas-pix" aria-labelledby="emendas-pix-titulo">
      <h2 id="emendas-pix-titulo">Emendas Pix</h2>
      {!pix.ok ? <SemDados bloco={pix} /> : <ConteudoPix nome={nome} p={pix.dados} />}
    </section>
  );
}

function ConteudoPix({ nome, p }: { nome: string; p: EmendasPix }) {
  const periodo = p.primeiroAno === p.ultimoAno ? `em ${p.primeiroAno}` : `de ${p.primeiroAno} a ${p.ultimoAno}`;
  const cidades = p.porCidade.length;
  const maior = p.porCidade[0];
  const execucao = p.indicado ? Math.min(100, (p.transferido / p.indicado) * 100) : 0;
  return (
    <>
      <Resumo>
        {nome} mandou <strong>{realResumido(p.indicado)}</strong> em emendas Pix {periodo},
        para <strong>{cidades === 1 ? "1 prefeitura ou estado" : `${NUM.format(cidades)} prefeituras e estados`}</strong>
        {maior ? (
          <>
            . Quem mais recebeu foi <strong>{maior.rotulo}</strong>, com {porcento(maior.indicado, p.indicado)} do total
          </>
        ) : null}
        .
      </Resumo>
      <p className="muted small explicacao">
        Na emenda Pix, o dinheiro cai direto na conta da prefeitura ou do estado, sem convênio nem projeto aprovado antes.
        Quem recebe decide como gastar e presta contas depois. <em>Transferido</em> é o que já saiu do Tesouro;
        <em> com impedimento</em> é a indicação que o governo travou por problema técnico, como dados bancários ou
        cadastro do município.
      </p>

      <div className="contas-placar">
        <div>
          <p>Indicado</p>
          <strong>{REAL.format(p.indicado)}</strong>
        </div>
        <div>
          <p>Transferido</p>
          <strong>{REAL.format(p.transferido)}</strong>
          <span className="contas-limite" aria-hidden="true">
            <span style={{ width: `${execucao}%` }} />
          </span>
        </div>
        <div>
          <p>Com impedimento</p>
          <strong>{REAL.format(p.valorImpedido)}</strong>
          {p.impedidos > 0 && (
            <span className="muted small">
              {NUM.format(p.impedidos)} {p.impedidos === 1 ? "indicação" : "indicações"} com impedimento
            </span>
          )}
        </div>
      </div>

      {cidades > 0 && (
        <>
          <h3>Para onde foi o dinheiro</h3>
          <ListaRanking
            itens={p.porCidade.map((c) => ({
              chave: `${c.ente}-${c.uf}`,
              nome: c.rotulo,
              valor: c.indicado,
              detalhe: `${NUM.format(c.n)} ${c.n === 1 ? "emenda" : "emendas"}${
                c.transferido < c.indicado ? `, ${realResumido(c.transferido)} transferidos` : ""
              }`,
            }))}
            total={p.indicado}
            rotuloMais="Ver todas as cidades"
          />
        </>
      )}

      {p.porAno.length > 1 && (
        <>
          <h3>Ano a ano</h3>
          <ListaRanking
            itens={p.porAno
              .slice()
              .reverse()
              .map((a) => ({
                chave: String(a.ano),
                nome: String(a.ano),
                valor: a.indicado,
                detalhe: a.transferido < a.indicado ? `${realResumido(a.transferido)} transferidos` : "tudo transferido",
              }))}
            total={p.indicado}
            visiveis={p.porAno.length}
            rotuloMais=""
          />
        </>
      )}
    </>
  );
}

/* ------------------------------- Frentes -------------------------------- */

const linkFrente = (id: number) => `https://www.camara.leg.br/internet/deputado/frenteDetalhe.asp?id=${id}`;

export function SecaoFrentes({ nome, frentes }: { nome: string; frentes: Bloco<Frentes> | null }) {
  if (!frentes) return null;
  return (
    <section className="politico-secao" id="frentes" aria-labelledby="frentes-titulo">
      <h2 id="frentes-titulo">Frentes parlamentares</h2>
      {!frentes.ok ? <SemDados bloco={frentes} /> : <ConteudoFrentes nome={nome} f={frentes.dados} />}
    </section>
  );
}

function ConteudoFrentes({ nome, f }: { nome: string; f: Frentes }) {
  const coordena = f.coordena.length;
  return (
    <>
      <Resumo>
        Nesta legislatura, {nome} assinou <strong>{f.total === 1 ? "1 frente" : `${NUM.format(f.total)} frentes`}</strong>
        {coordena ? (
          <>
            {" "}e coordena <strong>{coordena === 1 ? "1 delas" : `${NUM.format(coordena)} delas`}</strong>
          </>
        ) : (
          " e não coordena nenhuma"
        )}
        .
      </Resumo>
      <p className="muted small explicacao">
        Frente parlamentar é um grupo de deputados e senadores em torno de um tema. Entrar é só assinar a lista, então o
        número diz pouco. Coordenar mostra onde o deputado de fato puxa o assunto.
      </p>

      {coordena > 0 && (
        <>
          <h3>{coordena === 1 ? "Frente que coordena" : "Frentes que coordena"}</h3>
          <ul className="frentes-coordena">
            {f.coordena.map((c) => (
              <li key={c.id}>
                <a href={linkFrente(c.id)} target="_blank" rel="noopener noreferrer">
                  {c.nome}
                </a>
              </li>
            ))}
          </ul>
        </>
      )}

      <h3>Temas das frentes</h3>
      <BarraComposicao
        rotulo="Frentes por tema"
        contagem
        total={f.total}
        fatias={f.porTema.map((t, i) => ({
          rotulo: t.tema,
          valor: t.n,
          cor: t.tema === "Outros temas" ? "#9aa5b1" : CORES_AREA[i % CORES_AREA.length],
          detalhe: `${NUM.format(t.n)} ${t.n === 1 ? "frente" : "frentes"}`,
        }))}
      />

      <details className="ver-todos">
        <summary>Todas as frentes ({NUM.format(f.total)})</summary>
        <ul className="frentes-lista">
          {f.nomes.map((n) => (
            <li key={n.id}>
              <a href={linkFrente(n.id)} target="_blank" rel="noopener noreferrer">
                {n.nome}
              </a>
            </li>
          ))}
        </ul>
      </details>
    </>
  );
}

export function SecaoFaltando({ faltando }: { faltando: { item: string; porque: string; onde?: Link }[] }) {
  if (!faltando.length) return null;
  return (
    <section className="politico-secao politico-faltando" id="faltando" aria-labelledby="faltando-titulo">
      <h2 id="faltando-titulo">O que ainda não está aqui</h2>
      <p className="muted">
        {faltando.length === 1 ? "Um dado" : `${faltando.length} dados`} que um eleitor deveria conseguir ver e que esta
        ficha ainda não mostra. Indisponível não significa que não exista.
      </p>
      <ul className="lacunas">
        {faltando.map((f) => (
          <li key={f.item}>
            <span className="lacuna-icone" aria-hidden="true">
              !
            </span>
            <div>
              <p className="lacuna-titulo">{f.item}</p>
              <p className="lacuna-porque">{f.porque}</p>
              {f.onde && (
                <a href={f.onde.href} target="_blank" rel="noopener noreferrer">
                  Onde procurar: {f.onde.rotulo} →
                </a>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
