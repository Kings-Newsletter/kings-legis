"use client";

import { useRef, useState } from "react";

import { DiretorioRepresentantes, type CargoFiltro } from "@/components/representantes/diretorio";
import { DIRETORIO_TRIBUNAIS_CNJ } from "@/lib/justica";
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

import { TeiaPoder } from "./teia";

const ESFERA = { federal: "Federal", estadual: "Estadual", municipal: "Municipal" } as const;

export function QuemDecide() {
  const [selecionado, setSelecionado] = useState<string>("voce");
  const [cargo, setCargo] = useState<CargoFiltro>("todos");
  const painel = useRef<HTMLElement>(null);

  function escolher(id: string, rolar = false) {
    const no = NO_POR_ID.get(id);
    if (!no) return;
    setSelecionado(id);
    setCargo(no.tipo === "cargo" && no.cargo ? no.cargo : "todos");
    // No celular o painel fica abaixo da teia: leva o leitor até ele.
    if (rolar && window.matchMedia("(max-width: 900px)").matches) {
      requestAnimationFrame(() => painel.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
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
      <section className="quem-decide" aria-labelledby="teia-titulo">
        <h2 id="teia-titulo" className="sr-only">
          Teia de quem decide
        </h2>
        <div className="quem-decide-teia">
          <TeiaPoder selecionado={selecionado} aoEscolher={(id) => escolher(id, true)} />
          <div className="teia-legenda">
            <p>
              Cada cor é um poder; os anéis vão do federal, no centro, ao municipal. O traço diz que tipo de ligação
              une dois cargos:
            </p>
            <ul aria-label="Tipos de ligação">
              {(Object.keys(TIPOS_LIGACAO) as TipoLigacao[]).map((t) => (
                <li key={t}>
                  <Traco tipo={t} />
                  {TIPOS_LIGACAO[t]}
                </li>
              ))}
            </ul>
          </div>
        </div>
        <aside className="quem-decide-painel" ref={painel} aria-live="polite">
          {no && <Painel no={no} aoEscolher={(id) => escolher(id)} />}
        </aside>
      </section>

      <div id="lista-pessoas" className="quem-decide-lista">
        <DiretorioRepresentantes cargo={cargo} aoMudarCargo={aoMudarCargo} />
      </div>
    </>
  );
}

/** Amostra do traço de um tipo de ligação, igual ao da teia. */
function Traco({ tipo }: { tipo: TipoLigacao }) {
  return (
    <svg className="teia-traco" width="34" height="10" viewBox="0 0 34 10" aria-hidden="true">
      <path className={`teia-ligacao ativa tipo-${tipo}`} d="M2 5 H32" />
    </svg>
  );
}

const ORDEM_GRUPOS: (Poder | "voce")[] = ["legislativo", "executivo", "judiciario", "voce"];

function Painel({ no, aoEscolher }: { no: NoTeia; aoEscolher: (id: string) => void }) {
  const ligacoes = ligacoesDe(no.id);
  const membros = no.tipo === "poder" && no.poder ? cargosDoPoder(no.poder) : [];
  const poder = no.poder ? PODERES[no.poder] : null;

  // Agrupa as ligações pelo poder do outro lado: responde "com quem este cargo se liga em cada poder".
  const grupos = ORDEM_GRUPOS.map((g) => ({
    grupo: g,
    itens: ligacoes.filter((l) => (NO_POR_ID.get(l.outro)?.poder ?? "voce") === g),
  })).filter((g) => g.itens.length > 0);

  return (
    <div className="painel-no" style={{ ["--poder" as string]: poder?.cor ?? "var(--accent)" }}>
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
          <div>
            <dt>Como chega lá</dt>
            <dd>{no.comoChega}</dd>
          </div>
        </dl>
      )}

      <section>
        <h4>O que faz</h4>
        <p>{no.oQueFaz}</p>
      </section>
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

      {grupos.length > 0 && (
        <section className="painel-ligacoes-bloco">
          <h4>Com quem se liga</h4>
          {grupos.map(({ grupo, itens }) => (
            <div key={grupo} className="painel-grupo" style={{ ["--grupo" as string]: grupo === "voce" ? "var(--text)" : PODERES[grupo].cor }}>
              <h5>
                {grupo === "voce"
                  ? "Eleitor"
                  : grupo === no.poder
                    ? `No próprio ${PODERES[grupo].nome}`
                    : `No ${PODERES[grupo].nome}`}
              </h5>
              <ul className="painel-ligacoes">
                {itens.map((l) => (
                  <ItemLigacao key={`${l.outro}-${l.frase}`} l={l} aoEscolher={aoEscolher} />
                ))}
              </ul>
            </div>
          ))}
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
  );
}

/** Uma ligação lida como frase: "indica os ministros do STF" (saindo) ou "Senadores julgam o impeachment" (chegando). */
function ItemLigacao({ l, aoEscolher }: { l: LigacaoVista; aoEscolher: (id: string) => void }) {
  const outro = NO_POR_ID.get(l.outro);
  if (!outro) return null;
  const botao = (
    <button type="button" onClick={() => aoEscolher(l.outro)}>
      {outro.rotulo}
    </button>
  );
  return (
    <li className={l.saindo ? "saindo" : "chegando"}>
      <Traco tipo={l.tipo} />
      <span>
        {l.saindo ? (
          <>
            {l.frase} <span className="painel-seta" aria-label="para">→</span> {botao}
          </>
        ) : (
          <>
            {botao} {l.frase}
          </>
        )}
      </span>
    </li>
  );
}
