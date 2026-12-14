"use client";

import { useRef, useState } from "react";

import { DiretorioRepresentantes, type CargoFiltro } from "@/components/representantes/diretorio";
import type { Parlamentar } from "@/lib/parlamentares";
import { DIRETORIO_TRIBUNAIS_CNJ } from "@/lib/justica";

import { COR_TIPO, DiagramaFoco } from "./diagrama-foco";
import {
  NO_POR_ID,
  PODERES,
  TIPOS_LIGACAO,
  cargosDoPoder,
  ligacoesDe,
  noDoCargo,
  type LigacaoVista,
  type NoTeia,
  type Poder,
  type TipoLigacao,
} from "@/lib/quem-decide";

const ESFERA = { federal: "Federal", estadual: "Estadual", municipal: "Municipal" } as const;

const ORDEM_PODERES: Poder[] = ["legislativo", "executivo", "judiciario"];
const ORDEM_ESFERAS = ["federal", "estadual", "municipal"] as const;

/** Nome no chip: tribunais pela sigla, o resto pelo nome do cargo. */
function nomeCurto(no: NoTeia) {
  return ["stf", "stj", "tse"].includes(no.id) ? no.curto : no.id === "presidente" ? "Presidente" : no.rotulo;
}

export function QuemDecide({ parlamentaresInicial }: { parlamentaresInicial: Parlamentar[] }) {
  const [selecionado, setSelecionado] = useState<string>("voce");
  const [cargo, setCargo] = useState<CargoFiltro>("todos");
  const foco = useRef<HTMLElement>(null);

  function escolher(id: string, rolar = true) {
    const no = NO_POR_ID.get(id);
    if (!no) return;
    setSelecionado(id);
    setCargo(no.tipo === "cargo" && no.cargo ? no.cargo : "todos");
    // Leva o leitor ao cargo escolhido quando o topo dele está fora da tela.
    const el = foco.current;
    if (rolar && el && el.getBoundingClientRect().top < 0) {
      requestAnimationFrame(() => el.scrollIntoView({ behavior: "smooth", block: "start" }));
    }
  }

  function aoMudarCargo(valor: CargoFiltro) {
    setCargo(valor);
    const no = noDoCargo(valor);
    if (no) setSelecionado(no.id);
  }

  const no = NO_POR_ID.get(selecionado);

  return (
    <>
      <section className="quem-decide" aria-labelledby="quem-decide-titulo">
        <h2 id="quem-decide-titulo" className="sr-only">
          Quem decide
        </h2>
        <Seletor selecionado={selecionado} aoEscolher={(id) => escolher(id, false)} />
        <section className="foco" ref={foco} aria-live="polite" aria-label="Cargo escolhido e suas ligações">
          {no && <Foco no={no} aoEscolher={escolher} />}
        </section>
      </section>

      <div id="lista-pessoas" className="quem-decide-lista">
        <DiretorioRepresentantes cargo={cargo} aoMudarCargo={aoMudarCargo} parlamentaresInicial={parlamentaresInicial} />
      </div>
    </>
  );
}

/** Grade de escolha: uma coluna por poder, cargos agrupados por esfera. */
function Seletor({ selecionado, aoEscolher }: { selecionado: string; aoEscolher: (id: string) => void }) {
  return (
    <nav className="seletor-cargos" aria-label="Escolha um cargo">
      <button
        type="button"
        className="seletor-voce"
        aria-pressed={selecionado === "voce"}
        onClick={() => aoEscolher("voce")}
      >
        Você, eleitor
      </button>
      <div className="seletor-poderes">
        {ORDEM_PODERES.map((p) => (
          <div key={p} className="seletor-poder" style={{ ["--poder" as string]: PODERES[p].cor }}>
            <button
              type="button"
              className="seletor-poder-nome"
              aria-pressed={selecionado === p}
              onClick={() => aoEscolher(p)}
            >
              {PODERES[p].nome}
            </button>
            {ORDEM_ESFERAS.map((e) => {
              const cargos = cargosDoPoder(p).filter((c) => c.esfera === e);
              if (cargos.length === 0) return null;
              return (
                <div key={e} className="seletor-esfera">
                  <span>{ESFERA[e]}</span>
                  <div className="seletor-chips">
                    {cargos.map((c) => (
                      <button key={c.id} type="button" aria-pressed={selecionado === c.id} onClick={() => aoEscolher(c.id)}>
                        {nomeCurto(c)}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </nav>
  );
}

/** Traço curto na cor do tipo de ligação. */
function Traco({ tipo }: { tipo: TipoLigacao }) {
  return <span className="rede-ponto" style={{ background: COR_TIPO[tipo] }} aria-hidden="true" />;
}

function Foco({ no, aoEscolher }: { no: NoTeia; aoEscolher: (id: string) => void }) {
  const ligacoes = ligacoesDe(no.id);
  const chegando = ligacoes.filter((l) => !l.saindo);
  const saindo = ligacoes.filter((l) => l.saindo);
  const membros = no.tipo === "poder" && no.poder ? cargosDoPoder(no.poder) : [];
  const poder = no.poder ? PODERES[no.poder] : null;
  const temLigacoes = ligacoes.length > 0;

  return (
    <div className={temLigacoes ? "foco-grade" : "foco-grade sem-ligacoes"} style={{ ["--poder" as string]: poder?.cor ?? "var(--accent)" }}>
      <header className="foco-cabeca">
        <p className="painel-etiquetas">
          {poder && <span className="painel-etiqueta poder">{poder.nome}</span>}
          {no.tipo === "cargo" && <span className="painel-etiqueta">{ESFERA[no.esfera]}</span>}
        </p>
        <h3>{no.rotulo}</h3>
        {no.tipo === "cargo" && (
          <dl className="painel-fatos">
            <div>
              <dt>Quantos</dt>
              <dd>{no.quantos}</dd>
            </div>
            <div>
              <dt>Mandato</dt>
              <dd>{no.mandato}</dd>
            </div>
          </dl>
        )}
        <p className="foco-resumo">{no.oQueFaz}</p>
      </header>

      {temLigacoes && (
        <div className="foco-diagrama">
          <DiagramaFoco no={no} chegando={chegando} saindo={saindo} aoEscolher={aoEscolher} />
        </div>
      )}

      <div className="foco-detalhes painel-no">
        {no.tipo === "cargo" && (
          <section>
            <h4>Como chega lá</h4>
            <p>{no.comoChega}</p>
          </section>
        )}
        <section>
          <h4>Como faz</h4>
          <ul>
            {no.comoFaz.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </section>
        <section>
          <h4>Por que existe</h4>
          <p>{no.porQue}</p>
        </section>
        {membros.length > 0 && (
          <section>
            <h4>Cargos deste poder</h4>
            <div className="painel-chips">
              {membros.map((m) => (
                <button key={m.id} type="button" onClick={() => aoEscolher(m.id)}>
                  {m.rotulo}
                </button>
              ))}
            </div>
          </section>
        )}
        {no.base && <p className="muted small painel-base">Base: {no.base}</p>}
        {no.tipo === "cargo" && no.cargo && (
          <a
            className="btn btn-primario painel-cta"
            href="#lista-pessoas"
            onClick={(e) => {
              e.preventDefault();
              document.getElementById("lista-pessoas")?.scrollIntoView({ behavior: "smooth", block: "start" });
            }}
          >
            Ver quem ocupa o cargo
          </a>
        )}
        {no.id === "tj" && (
          <a className="btn painel-cta" href={DIRETORIO_TRIBUNAIS_CNJ} target="_blank" rel="noopener noreferrer">
            Tribunais no diretório do CNJ
          </a>
        )}
      </div>
    </div>
  );
}
