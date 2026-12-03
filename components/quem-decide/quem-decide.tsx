"use client";

import { useRef, useState } from "react";

import { DiretorioRepresentantes, type CargoFiltro } from "@/components/representantes/diretorio";
import { DIRETORIO_TRIBUNAIS_CNJ } from "@/lib/justica";
import { NO_POR_ID, PODERES, ligacoesDe, noDoCargo, type NoTeia } from "@/lib/quem-decide";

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
          <ul className="teia-legenda" aria-label="Legenda">
            {Object.values(PODERES).map((p) => (
              <li key={p.nome} style={{ color: p.cor }}>
                <i aria-hidden="true" />
                <span>{p.nome}</span>
              </li>
            ))}
            <li className="teia-legenda-anel">Anéis: federal, estadual e municipal, do centro para fora</li>
          </ul>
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

function Painel({ no, aoEscolher }: { no: NoTeia; aoEscolher: (id: string) => void }) {
  const { saem, chegam } = ligacoesDe(no.id);
  const membros = saem.filter((l) => l.frase === "inclui");
  const ehPoder = (id: string) => NO_POR_ID.get(id)?.tipo === "poder";
  const influencia = saem.filter((l) => !ehPoder(no.id));
  const influenciado = chegam.filter((l) => !ehPoder(l.outro));
  const poder = no.poder ? PODERES[no.poder] : null;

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
              <button key={m.outro} type="button" onClick={() => aoEscolher(m.outro)}>
                {NO_POR_ID.get(m.outro)?.rotulo}
              </button>
            ))}
          </div>
        </section>
      )}

      <ListaLigacoes
        titulo={no.tipo === "centro" ? "O que você faz" : "O que faz com os outros"}
        itens={influencia}
        saindo
        aoEscolher={aoEscolher}
      />
      <ListaLigacoes
        titulo={no.tipo === "centro" ? "Quem age sobre você" : "Quem age sobre este cargo"}
        itens={influenciado}
        aoEscolher={aoEscolher}
      />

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
          Ver quem ocupa o cargo ↓
        </a>
      )}
      {no.id === "tj" && (
        <a className="btn painel-cta" href={DIRETORIO_TRIBUNAIS_CNJ} target="_blank" rel="noopener noreferrer">
          Tribunais no diretório do CNJ ↗
        </a>
      )}
    </div>
  );
}

function ListaLigacoes({
  titulo,
  itens,
  saindo = false,
  aoEscolher,
}: {
  titulo: string;
  itens: { outro: string; frase: string }[];
  /** Saindo: "indica os ministros → STF". Chegando: "Presidente da República indica os ministros". */
  saindo?: boolean;
  aoEscolher: (id: string) => void;
}) {
  if (itens.length === 0) return null;
  return (
    <section>
      <h4>{titulo}</h4>
      <ul className="painel-ligacoes">
        {itens.map((l) => {
          const outro = NO_POR_ID.get(l.outro);
          if (!outro) return null;
          return (
            <li key={`${l.outro}-${l.frase}`}>
              {saindo && <span className="muted">{l.frase} →</span>}
              <button
                type="button"
                onClick={() => aoEscolher(l.outro)}
                style={{ color: outro.poder ? PODERES[outro.poder].cor : undefined }}
              >
                {outro.rotulo}
              </button>
              {!saindo && <span className="muted">{l.frase}</span>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
