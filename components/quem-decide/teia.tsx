"use client";

import { useEffect, useMemo, useState } from "react";

import { LIGACOES, NOS, NO_POR_ID, PODERES, RAIO, posicao, type Lado, type NoTeia } from "@/lib/quem-decide";

const RAIOS_TEIA = [70, RAIO.federal, RAIO.estadual, RAIO.municipal];
const RAIOS_FIOS = 18;
/** Divisas entre os poderes (graus). */
const DIVISAS = [-150, -30, 90];

/** Uma casa decimal: servidor e navegador geram o mesmo SVG. */
const arred = (n: number) => Math.round(n * 10) / 10;

function pontosAnel(r: number) {
  return Array.from({ length: RAIOS_FIOS }, (_, i) => {
    const a = ((i * 360) / RAIOS_FIOS) * (Math.PI / 180);
    return `${(Math.cos(a) * r).toFixed(1)},${(Math.sin(a) * r).toFixed(1)}`;
  }).join(" ");
}

function cor(no: NoTeia) {
  return no.poder ? PODERES[no.poder].cor : "var(--text)";
}

function tamanho(no: NoTeia, compacto: boolean) {
  // Em telas pequenas a teia inteira encolhe: nós maiores compensam e seguem fáceis de tocar.
  const escala = compacto ? 1.3 : 1;
  if (no.tipo !== "cargo") return (no.tipo === "centro" ? 32 : 30) * escala;
  return (no.esfera === "federal" ? 24 : no.esfera === "estadual" ? 21 : 19) * escala;
}

/** Acompanha a largura da tela; começa em `false` para o HTML do servidor bater com o do navegador. */
function useCompacto() {
  const [compacto, setCompacto] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 640px)");
    const atualizar = () => setCompacto(mq.matches);
    atualizar();
    mq.addEventListener("change", atualizar);
    return () => mq.removeEventListener("change", atualizar);
  }, []);
  return compacto;
}

/** Curva da ligação: puxa para o centro entre anéis diferentes e acompanha o anel no mesmo anel. */
function caminho(a: NoTeia, b: NoTeia) {
  const pa = posicao(a);
  const pb = posicao(b);
  if (a.raio === 0 || b.raio === 0) return `M${pa.x},${pa.y} L${pb.x},${pb.y}`;
  const mx = (pa.x + pb.x) / 2;
  const my = (pa.y + pb.y) / 2;
  const dist = Math.hypot(mx, my) || 1;
  const fator = a.raio === b.raio ? (a.raio / dist) * 1.06 : 0.82;
  return `M${pa.x},${pa.y} Q${(mx * fator).toFixed(1)},${(my * fator).toFixed(1)} ${pb.x},${pb.y}`;
}

interface Props {
  selecionado: string | null;
  aoEscolher: (id: string) => void;
}

export function TeiaPoder({ selecionado, aoEscolher }: Props) {
  const [sobre, setSobre] = useState<string | null>(null);
  const compacto = useCompacto();
  const foco = sobre ?? selecionado;

  const vizinhos = useMemo(() => {
    const set = new Set<string>();
    if (!foco) return set;
    set.add(foco);
    for (const l of LIGACOES) {
      if (l.de === foco) set.add(l.para);
      if (l.para === foco) set.add(l.de);
    }
    return set;
  }, [foco]);

  return (
    <svg
      className={compacto ? "teia compacta" : "teia"}
      viewBox={compacto ? "-400 -455 800 800" : "-410 -445 820 780"}
      role="group"
      aria-label="Teia de quem decide: cargos ligados por quem elege, indica, fiscaliza e julga quem"
    >
      <g className="teia-fundo" aria-hidden="true">
        {Array.from({ length: RAIOS_FIOS }, (_, i) => {
          const a = ((i * 360) / RAIOS_FIOS) * (Math.PI / 180);
          return <line key={i} x1={0} y1={0} x2={arred(Math.cos(a) * RAIO.municipal)} y2={arred(Math.sin(a) * RAIO.municipal)} />;
        })}
        {RAIOS_TEIA.map((r) => (
          <polygon key={r} points={pontosAnel(r)} />
        ))}
        {DIVISAS.map((g) => {
          const a = (g * Math.PI) / 180;
          return (
            <line
              key={g}
              className="teia-divisa"
              x1={arred(Math.cos(a) * 48)}
              y1={arred(Math.sin(a) * 48)}
              x2={arred(Math.cos(a) * (RAIO.municipal + 40))}
              y2={arred(Math.sin(a) * (RAIO.municipal + 40))}
            />
          );
        })}
        {(
          [
            ["Federal", RAIO.federal],
            ["Estadual", RAIO.estadual],
            ["Municipal", RAIO.municipal],
          ] as const
        ).map(([nome, r]) => (
          <text key={nome} className="teia-anel-rotulo" x={0} y={r + 4} textAnchor="middle">
            {nome}
          </text>
        ))}
      </g>

      <g className="teia-ligacoes" aria-hidden="true">
        {LIGACOES.map((l) => {
          const a = NO_POR_ID.get(l.de);
          const b = NO_POR_ID.get(l.para);
          if (!a || !b) return null;
          const ativa = foco != null && (l.de === foco || l.para === foco);
          const agrupa = a.tipo === "poder" || b.tipo === "poder";
          const classe = [
            "teia-ligacao",
            l.voto && "voto",
            agrupa && "grupo",
            ativa && "ativa",
            foco && !ativa && "apagada",
          ]
            .filter(Boolean)
            .join(" ");
          const corLigacao = a.tipo === "poder" || a.tipo === "centro" ? cor(b) : cor(a);
          return <path key={`${l.de}-${l.para}`} className={classe} d={caminho(a, b)} style={{ color: corLigacao }} />;
        })}
      </g>

      {/* Energia correndo pelos fios do cargo selecionado, no sentido de quem age para quem recebe. */}
      {selecionado && (
        <g className="teia-energia" aria-hidden="true" key={selecionado}>
          {LIGACOES.filter((l) => l.de === selecionado || l.para === selecionado).map((l, i) => {
            const a = NO_POR_ID.get(l.de);
            const b = NO_POR_ID.get(l.para);
            if (!a || !b) return null;
            const d = caminho(a, b);
            const corLigacao = a.tipo === "poder" || a.tipo === "centro" ? cor(b) : cor(a);
            const atraso = `${((i * 0.37) % 2.4).toFixed(2)}s`;
            return (
              <g key={`${l.de}-${l.para}`} style={{ color: corLigacao }}>
                <path className="teia-energia-fio" d={d} style={{ animationDelay: `-${atraso}` }} />
                <circle className="teia-energia-faisca" r={compacto ? 6 : 4.5}>
                  <animateMotion dur="2.4s" begin={`-${atraso}`} repeatCount="indefinite" path={d} />
                </circle>
              </g>
            );
          })}
        </g>
      )}

      <g className="teia-nos">
        {NOS.map((no) => {
          const { x, y } = posicao(no);
          const r = tamanho(no, compacto);
          const ativo = selecionado === no.id;
          const apagado = foco != null && !vizinhos.has(no.id);
          const classe = ["teia-no", `tipo-${no.tipo}`, ativo && "ativo", apagado && "apagado"].filter(Boolean).join(" ");
          return (
            <g
              key={no.id}
              className={classe}
              transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}
              style={{ color: cor(no) }}
              role="button"
              tabIndex={0}
              aria-pressed={ativo}
              aria-label={no.rotulo}
              onClick={() => aoEscolher(no.id)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  aoEscolher(no.id);
                }
              }}
              onMouseEnter={() => setSobre(no.id)}
              onMouseLeave={() => setSobre(null)}
              onFocus={() => setSobre(no.id)}
              onBlur={() => setSobre(null)}
            >
              <circle className="teia-no-alvo" r={r + 10} />
              {ativo && <circle className="teia-no-pulso" r={r} />}
              <circle className="teia-no-circulo" r={r} />
              {no.tipo === "cargo" && <circle className="teia-no-miolo" r={no.cargo ? 5 : 3.5} />}
              {no.tipo === "poder" && <circle className="teia-no-miolo" r={9} />}
              {no.tipo === "centro" ? (
                <text className="teia-no-sigla" y={5} textAnchor="middle">
                  Você
                </text>
              ) : (
                <Rotulo no={no} r={r} y={y} compacto={compacto} />
              )}
            </g>
          );
        })}
      </g>
    </svg>
  );
}

/** Nome do nó: o do poder fica do lado de fora da teia; o dos cargos, abaixo ou, em telas pequenas, no lado livre. */
function Rotulo({ no, r, y, compacto }: { no: NoTeia; r: number; y: number; compacto: boolean }) {
  if (no.tipo === "poder") {
    return (
      <text className="teia-no-rotulo" y={y < 0 ? -r - 12 : r + (compacto ? 30 : 24)} textAnchor="middle">
        {no.curto}
      </text>
    );
  }
  const lado = compacto ? (no.compacto?.lado ?? "abaixo") : "abaixo";
  const texto = compacto ? (no.compacto?.curto ?? no.curto) : no.curto;
  const posicoes: Record<Lado, { x: number; y: number; ancora: "middle" | "start" | "end" }> = {
    abaixo: { x: 0, y: r + (compacto ? 22 : 17), ancora: "middle" },
    acima: { x: 0, y: -r - 9, ancora: "middle" },
    esq: { x: -r - 7, y: 7, ancora: "end" },
    dir: { x: r + 7, y: 7, ancora: "start" },
  };
  const posicaoTexto = posicoes[lado];
  return (
    <text className="teia-no-rotulo" x={posicaoTexto.x} y={posicaoTexto.y} textAnchor={posicaoTexto.ancora}>
      {texto}
    </text>
  );
}
