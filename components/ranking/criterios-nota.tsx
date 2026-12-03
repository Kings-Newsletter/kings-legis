"use client";

import { useId, useState } from "react";

import type { ComposicaoAno } from "@/lib/ranking-perfil";

type ChaveCriterio = Exclude<keyof ComposicaoAno, "ano" | "pontuacao">;

interface Criterio {
  chave: ChaveCriterio;
  nome: string;
  sigla: string;
  /** Pontos máximos na nota final (no bônus, o teto do bônus). */
  maximo: number;
  /** Peso na nota base (0 a 1); bônus e penalidades não têm peso. */
  peso?: number;
  resumo: string;
  explicacao: string;
  /** O que a nota do critério representa, em linguagem direta (a partir da fração do máximo). */
  indicador: (fracao: number, pontos: number) => string;
  icone: React.ReactNode;
}

const ICONE = { width: 20, height: 20, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round", strokeLinejoin: "round" } as const;

const fmt = (n: number) => n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const pct = (f: number) => `${Math.round(f * 100)}%`;

/** Critérios e pesos segundo ranking.org.br/criterios-e-metodologia (texto resumido pelo King's Legis). */
const BASE: Criterio[] = [
  {
    chave: "votacoes",
    nome: "Votações",
    sigla: "V",
    maximo: 7.5,
    peso: 0.75,
    resumo: "Como votou nas propostas acompanhadas pela entidade.",
    explicacao:
      "Compara cada voto com a posição definida pelo Conselho de Leis do Ranking, que só acompanha uma proposta quando ao menos 70% dos conselheiros concordam. Vale 75% da nota base.",
    indicador: (f) => `${pct(f)} de votos alinhados às pautas acompanhadas`,
    icone: (
      <svg {...ICONE} aria-hidden="true">
        <path d="M4 15l4 4 12-12" />
        <rect x="3" y="3" width="18" height="18" rx="3" />
      </svg>
    ),
  },
  {
    chave: "gastos",
    nome: "Gastos",
    sigla: "G",
    maximo: 1,
    peso: 0.1,
    resumo: "Uso da cota parlamentar e de outras verbas do gabinete.",
    explicacao:
      "Quanto menos o parlamentar gasta das verbas a que tem direito, maior a pontuação. Vale 10% da nota base.",
    indicador: (f) => `${pct(f)} de economia das verbas a que tem direito`,
    icone: (
      <svg {...ICONE} aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <path d="M14.5 9.2c-.5-.8-1.4-1.2-2.5-1.2-1.5 0-2.5.8-2.5 1.9 0 2.6 5 1.4 5 4.1 0 1.1-1.1 2-2.6 2-1.2 0-2.1-.5-2.6-1.3M12 6.5V8m0 8v1.5" />
      </svg>
    ),
  },
  {
    chave: "presenca",
    nome: "Presença",
    sigla: "PRE",
    maximo: 1,
    peso: 0.1,
    resumo: "Comparecimento às sessões deliberativas.",
    explicacao:
      "Mede a presença registrada nas sessões em que há votação, a partir dos dados oficiais da Câmara e do Senado. Vale 10% da nota base.",
    indicador: (f) => `${pct(f)} de presença nas sessões deliberativas`,
    icone: (
      <svg {...ICONE} aria-hidden="true">
        <path d="M8 13V5.5a1.5 1.5 0 013 0V12m0-1V4.5a1.5 1.5 0 013 0V12m0-5.5a1.5 1.5 0 013 0V15a6 6 0 01-6 6h-.6a6 6 0 01-4.8-2.4L4.2 15.4a1.5 1.5 0 012.3-1.9L8 15" />
      </svg>
    ),
  },
  {
    chave: "privilegios",
    nome: "Privilégios",
    sigla: "PRI",
    maximo: 0.5,
    peso: 0.05,
    resumo: "Renúncia a benefícios do cargo.",
    explicacao:
      "Pontua quem abre mão de vantagens como auxílio-moradia, apartamento funcional e outras verbas além do salário. Vale 5% da nota base.",
    indicador: (f) =>
      f >= 0.999
        ? "Renunciou a todos os privilégios avaliados (100%)"
        : f <= 0.001
          ? "Não renunciou a nenhum privilégio avaliado (0%)"
          : `Renunciou a ${pct(f)} dos privilégios avaliados`,
    icone: (
      <svg {...ICONE} aria-hidden="true">
        <path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" />
      </svg>
    ),
  },
];

const BONUS: Criterio[] = [
  {
    chave: "processos",
    nome: "Processos",
    sigla: "PRO",
    maximo: 0,
    resumo: "Penalidade por condenações.",
    explicacao: "Cada condenação considerada pela entidade tira 0,5 ponto da nota final. Sem condenações, o valor fica em zero.",
    indicador: (_f, pontos) =>
      pontos ? `${Math.round(Math.abs(pontos) / 0.5)} condenação(ões) considerada(s): −${fmt(Math.abs(pontos))}` : "Nenhuma condenação considerada",
    icone: (
      <svg {...ICONE} aria-hidden="true">
        <path d="M12 4v16M5 20h14M6 8h12M6 8l-3 6a3 3 0 006 0zM18 8l-3 6a3 3 0 006 0z" />
      </svg>
    ),
  },
  {
    chave: "producaoLegislativa",
    nome: "Produção legislativa",
    sigla: "PL",
    maximo: 0.6,
    resumo: "Bônus por proposições de autoria própria.",
    explicacao:
      "Soma até 0,6 ponto por projetos e relatorias alinhados aos pilares do Ranking: eficiência da máquina pública, ambiente de negócios e combate à corrupção.",
    indicador: (f, pontos) => `${fmt(pontos)} de 0,60 de bônus possível (${pct(f)})`,
    icone: (
      <svg {...ICONE} aria-hidden="true">
        <path d="M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8z" />
        <path d="M14 3v5h5M9 13h6M9 17h6" />
      </svg>
    ),
  },
  {
    chave: "articulacaoLegislativa",
    nome: "Articulação legislativa",
    sigla: "AL",
    maximo: 0.4,
    resumo: "Bônus por atuação para aprovar ou barrar propostas.",
    explicacao:
      "Soma até 0,4 ponto pela articulação em favor das pautas acompanhadas: requerimentos, destaques, emendas e outras ações registradas.",
    indicador: (f, pontos) => `${fmt(pontos)} de 0,40 de bônus possível (${pct(f)})`,
    icone: (
      <svg {...ICONE} aria-hidden="true">
        <path d="M3 10v4a1 1 0 001 1h2l5 4V5L6 9H4a1 1 0 00-1 1zM15.5 8.5a5 5 0 010 7M18 6a8.5 8.5 0 010 12" />
      </svg>
    ),
  },
];

/**
 * Até 2025 a entidade publicava cada critério da base numa escala de 0 a 10; a partir daí, já
 * em pontos da nota final. Detecta pela grandeza dos valores.
 */
function emEscalaDeDez(c: ComposicaoAno) {
  return BASE.some((k) => (c[k.chave] ?? 0) > k.maximo + 0.001);
}

function Linha({ criterio, valor, escalaDez }: { criterio: Criterio; valor: number | null; escalaDez: boolean }) {
  const [aberto, setAberto] = useState(false);
  const id = useId();
  const penalidade = criterio.chave === "processos";
  const pontos = valor == null ? null : escalaDez && criterio.peso ? valor * criterio.peso : valor;
  const teto = criterio.maximo;
  const proporcao = pontos == null || !teto ? 0 : Math.max(0, Math.min(1, pontos / teto));
  return (
    <li className="rk-criterio" data-aberto={aberto || undefined}>
      <div className="rk-criterio-linha">
        <span className="rk-criterio-icone">{criterio.icone}</span>
        <span className="rk-criterio-corpo">
          <span className="rk-criterio-nome">{criterio.nome}</span>
          <span className="rk-criterio-resumo">{criterio.resumo}</span>
          {pontos != null && (
            <span className={`rk-criterio-indicador${penalidade && pontos ? " rk-negativo" : ""}`}>
              {!penalidade && (
                <span className="rk-criterio-trilho" aria-hidden="true">
                  <span style={{ width: `${proporcao * 100}%` }} />
                </span>
              )}
              {criterio.indicador(proporcao, pontos)}
            </span>
          )}
        </span>
        <span className="rk-criterio-valor">
          <strong className={penalidade && pontos ? "rk-negativo" : undefined}>
            {pontos == null ? "—" : `${penalidade && pontos ? "−" : ""}${fmt(Math.abs(pontos))}`}
          </strong>
          <small>pontos</small>
        </span>
        <button
          type="button"
          className="rk-criterio-mais"
          aria-expanded={aberto}
          aria-controls={id}
          aria-label={`${aberto ? "Ocultar" : "Mostrar"} detalhes de ${criterio.nome}`}
          onClick={() => setAberto((v) => !v)}
        >
          <span aria-hidden="true">{aberto ? "−" : "+"}</span>
        </button>
      </div>
      <div id={id} className="rk-criterio-detalhe" hidden={!aberto}>
        <p>{criterio.explicacao}</p>
        {!penalidade && pontos != null && (
          <>
            <p className="rk-criterio-meta">
              {fmt(pontos)} de {fmt(teto)} possíveis ({criterio.sigla}
              {criterio.peso ? ` · peso ${Math.round(criterio.peso * 100)}%` : " · bônus"})
              {escalaDez && criterio.peso && valor != null && <> · nota {fmt(valor)} de 10 no critério</>}
            </p>
          </>
        )}
        <p className="rk-criterio-meta">
          Os percentuais são a fração da nota máxima de cada critério, que o Ranking calcula de forma proporcional ao
          indicador.
        </p>
      </div>
    </li>
  );
}

/** Nota base + bônus/penalidades de um ano, com o detalhe de cada critério atrás de um “+”. */
export function CriteriosNota({ composicao, titulo }: { composicao: ComposicaoAno; titulo?: string }) {
  const escalaDez = emEscalaDeDez(composicao);
  return (
    <div className="rk-criterios">
      {titulo && <p className="rk-criterios-titulo">{titulo}</p>}
      <h3 className="rk-criterios-grupo">Nota base</h3>
      <ul>
        {BASE.map((c) => <Linha key={c.chave} criterio={c} valor={composicao[c.chave]} escalaDez={escalaDez} />)}
      </ul>
      <h3 className="rk-criterios-grupo">Nota bônus</h3>
      <ul>
        {BONUS.map((c) => <Linha key={c.chave} criterio={c} valor={composicao[c.chave]} escalaDez={escalaDez} />)}
      </ul>
      <div className="rk-criterios-total">
        <span>
          Total
          <span
            className="rk-criterio-ajuda"
            role="img"
            title="[(V × 0,75) + (G × 0,1) + (PRE × 0,1) + (PRI × 0,05)] + [PL + AL] − [PRO], de 0 a 10"
            aria-label="Fórmula: nota base mais bônus, menos penalidades, de 0 a 10"
          >
            ?
          </span>
        </span>
        <span className="rk-criterio-valor">
          <strong>{composicao.pontuacao == null ? "—" : fmt(composicao.pontuacao)}</strong>
          <small>pontos</small>
        </span>
      </div>
      {escalaDez && (
        <p className="rk-criterios-nota">
          Em {composicao.ano} a entidade publicou a nota base de 0 a 10 por critério; os pontos acima aplicam os pesos e
          podem diferir levemente do total oficial.
        </p>
      )}
    </div>
  );
}

/** Seletor de ano + critérios, para a página do perfil. */
export function CriteriosPorAno({ anos, anoInicial }: { anos: ComposicaoAno[]; anoInicial?: number }) {
  const validos = anos.filter((a) => a.pontuacao != null);
  const [ano, setAno] = useState(anoInicial && validos.some((a) => a.ano === anoInicial) ? anoInicial : validos.at(-1)?.ano);
  const atual = validos.find((a) => a.ano === ano);
  if (!atual) return null;
  return (
    <div>
      {validos.length > 1 && (
        <div className="rk-chips" role="group" aria-label="Ano da nota">
          {validos.map((a) => (
            <button key={a.ano} type="button" className="rk-chip" aria-pressed={a.ano === ano} onClick={() => setAno(a.ano)}>
              {a.ano}
            </button>
          ))}
        </div>
      )}
      <CriteriosNota composicao={atual} />
    </div>
  );
}
