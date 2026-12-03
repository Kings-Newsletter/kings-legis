"use client";

import { useEffect, useMemo, useState } from "react";

import {
  LIGACOES,
  NOS,
  NO_POR_ID,
  PODERES,
  RAIO,
  cargosDoPoder,
  chavePar,
  posicao,
  type Lado,
  type Ligacao,
  type NoTeia,
  type Poder,
} from "@/lib/quem-decide";

/** Fatia de cada poder em graus (0 = direita, sentido horário), com folga entre elas. */
const SETORES: Record<Poder, [number, number]> = {
  legislativo: [-147, -33],
  judiciario: [-27, 87],
  executivo: [93, 207],
};
const RAIOS_TEIA = [70, RAIO.federal, RAIO.estadual, RAIO.municipal];
const FIOS = 18;
const BORDA_TEIA = 334;
const ARCO = { dentro: 342, fora: 354 };

/** Uma casa decimal: servidor e navegador geram o mesmo SVG. */
const arred = (n: number) => Math.round(n * 10) / 10;
const rad = (g: number) => (g * Math.PI) / 180;
const ponto = (g: number, r: number) => `${arred(Math.cos(rad(g)) * r)},${arred(Math.sin(rad(g)) * r)}`;

/** Arco de circunferência; `inverso` percorre no sentido anti-horário (texto de pé na metade de baixo). */
function arco(r: number, a0: number, a1: number, inverso = false) {
  const grande = a1 - a0 > 180 ? 1 : 0;
  return inverso
    ? `M${ponto(a1, r)} A${r},${r} 0 ${grande} 0 ${ponto(a0, r)}`
    : `M${ponto(a0, r)} A${r},${r} 0 ${grande} 1 ${ponto(a1, r)}`;
}

/** Faixa entre dois raios (coroa circular). */
function faixa(r0: number, r1: number, a0: number, a1: number) {
  const grande = a1 - a0 > 180 ? 1 : 0;
  return `M${ponto(a0, r1)} A${r1},${r1} 0 ${grande} 1 ${ponto(a1, r1)} L${ponto(a1, r0)} A${r0},${r0} 0 ${grande} 0 ${ponto(a0, r0)} Z`;
}

/** Anel da teia: entre dois raios vizinhos o fio cede para dentro, como numa teia de verdade. */
function anelCedido(r: number) {
  const passo = 360 / FIOS;
  let d = `M${ponto(0, r)}`;
  for (let i = 0; i < FIOS; i++) {
    const meio = (i + 0.5) * passo;
    d += ` Q${ponto(meio, r * 0.93)} ${ponto((i + 1) * passo, r)}`;
  }
  return d;
}

function cor(no: NoTeia) {
  return no.poder ? PODERES[no.poder].cor : "var(--text)";
}

function tamanho(no: NoTeia, compacto: boolean) {
  // Em telas pequenas a teia inteira encolhe: nós maiores compensam e seguem fáceis de tocar.
  const escala = compacto ? 1.3 : 1;
  if (no.tipo === "centro") return 32 * escala;
  if (no.tipo !== "cargo") return 0;
  if (!no.cargo) return 17 * escala;
  return (no.esfera === "federal" ? 23 : no.esfera === "estadual" ? 20 : 18) * escala;
}

/** Curva da ligação: puxa para o centro entre anéis diferentes e acompanha o anel no mesmo anel. */
function caminho(a: NoTeia, b: NoTeia) {
  const pa = posicao(a);
  const pb = posicao(b);
  if (a.raio === 0 || b.raio === 0) return `M${pa.x},${pa.y} L${pb.x},${pb.y}`;
  const mx = (pa.x + pb.x) / 2;
  const my = (pa.y + pb.y) / 2;
  const dist = Math.hypot(mx, my) || 1;
  const fator = a.raio === b.raio ? (a.raio / dist) * 1.06 : 0.78;
  return `M${pa.x},${pa.y} Q${arred(mx * fator)},${arred(my * fator)} ${pb.x},${pb.y}`;
}

/** Ligações agrupadas por par: um fio por par de nós, com o tipo da primeira ligação. */
const PARES: Ligacao[] = (() => {
  const vistos = new Map<string, Ligacao>();
  for (const l of LIGACOES) if (!vistos.has(chavePar(l.de, l.para))) vistos.set(chavePar(l.de, l.para), l);
  return [...vistos.values()];
})();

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

interface Props {
  selecionado: string | null;
  aoEscolher: (id: string) => void;
}

export function TeiaPoder({ selecionado, aoEscolher }: Props) {
  const [sobre, setSobre] = useState<string | null>(null);
  const compacto = useCompacto();
  const foco = sobre ?? selecionado;
  const focoNo = foco ? NO_POR_ID.get(foco) : undefined;
  const poderEmFoco = focoNo?.tipo === "poder" ? focoNo.poder : undefined;

  const vizinhos = useMemo(() => {
    const set = new Set<string>();
    if (!foco) return set;
    set.add(foco);
    if (poderEmFoco) {
      for (const c of cargosDoPoder(poderEmFoco)) set.add(c.id);
      return set;
    }
    for (const l of LIGACOES) {
      if (l.de === foco) set.add(l.para);
      if (l.para === foco) set.add(l.de);
    }
    return set;
  }, [foco, poderEmFoco]);

  const eventos = (id: string, rotulo: string, ativo: boolean) => ({
    role: "button" as const,
    tabIndex: 0,
    "aria-pressed": ativo,
    "aria-label": rotulo,
    onClick: () => aoEscolher(id),
    onKeyDown: (e: React.KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        aoEscolher(id);
      }
    },
    onMouseEnter: () => setSobre(id),
    onMouseLeave: () => setSobre(null),
    onFocus: () => setSobre(id),
    onBlur: () => setSobre(null),
  });

  const fiosSelecionados = selecionado ? PARES.filter((l) => l.de === selecionado || l.para === selecionado) : [];
  // Poder do nó em foco (um cargo acende a sua fatia; um poder, a própria).
  const setorAceso = poderEmFoco ?? (focoNo?.tipo === "cargo" ? focoNo.poder : undefined);

  return (
    <svg
      className={compacto ? "teia compacta" : "teia"}
      viewBox={compacto ? "-392 -392 784 784" : "-402 -400 804 800"}
      role="group"
      aria-label="Teia de quem decide: cargos ligados por quem elege, indica, fiscaliza e julga quem"
    >
      <defs>
        <radialGradient id="teia-luz" cx="0" cy="0" r={BORDA_TEIA} gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#f1f3f2" stopOpacity="0.07" />
          <stop offset="1" stopColor="#f1f3f2" stopOpacity="0" />
        </radialGradient>
        {(Object.keys(SETORES) as Poder[]).map((p) => {
          const [a0, a1] = SETORES[p];
          const baixo = Math.sin(rad((a0 + a1) / 2)) > 0;
          return (
            <path
              key={p}
              id={`teia-arco-${p}`}
              d={baixo ? arco(ARCO.fora + (compacto ? 30 : 24), a0, a1, true) : arco(ARCO.fora + 12, a0, a1)}
            />
          );
        })}
      </defs>

      <circle r={BORDA_TEIA} fill="url(#teia-luz)" />

      {/* Fatias dos poderes: tom leve, que acende quando o poder (ou um cargo dele) está em foco. */}
      <g aria-hidden="true">
        {(Object.keys(SETORES) as Poder[]).map((p) => (
          <path
            key={p}
            className={setorAceso === p ? "teia-setor ativo" : "teia-setor"}
            d={faixa(48, BORDA_TEIA, SETORES[p][0], SETORES[p][1])}
            style={{ color: PODERES[p].cor }}
          />
        ))}
      </g>

      <g className="teia-fundo" aria-hidden="true">
        {Array.from({ length: FIOS }, (_, i) => {
          const g = (i * 360) / FIOS;
          return <path key={i} d={`M${ponto(g, 40)} L${ponto(g, BORDA_TEIA)}`} />;
        })}
        {RAIOS_TEIA.map((r) => (
          <path key={r} d={anelCedido(r)} />
        ))}
        {(
          [
            ["federal", RAIO.federal],
            ["estadual", RAIO.estadual],
            ["municipal", RAIO.municipal],
          ] as const
        ).map(([nome, r]) => (
          <text key={nome} className="teia-anel-rotulo" x={0} y={r * 0.93 + 4} textAnchor="middle">
            {nome}
          </text>
        ))}
      </g>

      {/* Os poderes: arcos em volta da teia, clicáveis, com o nome ao longo da curva. */}
      <g className="teia-poderes">
        {(Object.keys(SETORES) as Poder[]).map((p) => {
          const [a0, a1] = SETORES[p];
          const ativo = selecionado === p;
          const apagado = foco != null && setorAceso !== p && !vizinhos.has(p);
          return (
            <g
              key={p}
              className={["teia-poder", ativo && "ativo", apagado && "apagado"].filter(Boolean).join(" ")}
              style={{ color: PODERES[p].cor }}
              {...eventos(p, `Poder ${PODERES[p].nome}`, ativo)}
            >
              <path className="teia-poder-alvo" d={faixa(ARCO.dentro - 6, ARCO.fora + 40, a0, a1)} />
              <path className="teia-poder-faixa" d={faixa(ARCO.dentro, ARCO.fora, a0, a1)} />
              <text className="teia-poder-nome">
                <textPath href={`#teia-arco-${p}`} startOffset="50%" textAnchor="middle">
                  {PODERES[p].nome}
                </textPath>
              </text>
            </g>
          );
        })}
      </g>

      <g className="teia-ligacoes" aria-hidden="true">
        {PARES.map((l) => {
          const a = NO_POR_ID.get(l.de);
          const b = NO_POR_ID.get(l.para);
          if (!a || !b) return null;
          const ativa = foco != null && !poderEmFoco && (l.de === foco || l.para === foco);
          const classe = ["teia-ligacao", `tipo-${l.tipo}`, ativa && "ativa", foco && !ativa && "apagada"]
            .filter(Boolean)
            .join(" ");
          const corLigacao = a.tipo === "centro" ? cor(b) : cor(a);
          return <path key={chavePar(l.de, l.para)} className={classe} d={caminho(a, b)} style={{ color: corLigacao }} />;
        })}
      </g>

      {/* Energia correndo pelos fios do cargo selecionado, no sentido de quem age para quem recebe. */}
      {fiosSelecionados.length > 0 && (
        <g className="teia-energia" aria-hidden="true" key={selecionado}>
          {fiosSelecionados.map((l, i) => {
            const a = NO_POR_ID.get(l.de);
            const b = NO_POR_ID.get(l.para);
            if (!a || !b) return null;
            const d = caminho(a, b);
            const corLigacao = a.tipo === "centro" ? cor(b) : cor(a);
            const atraso = `${((i * 0.37) % 2.4).toFixed(2)}s`;
            return (
              <g key={chavePar(l.de, l.para)} style={{ color: corLigacao }}>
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
        {NOS.filter((no) => no.tipo !== "poder").map((no) => {
          const { x, y } = posicao(no);
          const r = tamanho(no, compacto);
          const ativo = selecionado === no.id;
          const apagado = foco != null && !vizinhos.has(no.id);
          const classe = [
            "teia-no",
            `tipo-${no.tipo}`,
            ativo && "ativo",
            apagado && "apagado",
            no.tipo === "cargo" && !no.cargo && "sem-lista",
          ]
            .filter(Boolean)
            .join(" ");
          return (
            <g key={no.id} className={classe} transform={`translate(${x} ${y})`} style={{ color: cor(no) }} {...eventos(no.id, no.rotulo, ativo)}>
              <circle className="teia-no-alvo" r={r + 12} />
              <circle className="teia-no-halo" r={r + 7} />
              {ativo && <circle className="teia-no-pulso" r={r} />}
              <circle className="teia-no-disco" r={r} />
              {no.tipo === "centro" ? (
                <text className="teia-no-sigla" y={6} textAnchor="middle">
                  Você
                </text>
              ) : (
                <>
                  <circle className="teia-no-miolo" r={arred(no.tipo === "cargo" && no.cargo ? r * 0.26 : r * 0.18)} />
                  <Rotulo no={no} r={r} compacto={compacto} />
                </>
              )}
            </g>
          );
        })}
      </g>
    </svg>
  );
}

/** Nome do cargo: abaixo do nó ou, em telas pequenas, no lado livre. */
function Rotulo({ no, r, compacto }: { no: NoTeia; r: number; compacto: boolean }) {
  const lado = compacto ? (no.compacto?.lado ?? "abaixo") : "abaixo";
  const texto = compacto ? (no.compacto?.curto ?? no.curto) : no.curto;
  const posicoes: Record<Lado, { x: number; y: number; ancora: "middle" | "start" | "end" }> = {
    abaixo: { x: 0, y: arred(r + (compacto ? 24 : 19)), ancora: "middle" },
    acima: { x: 0, y: arred(-r - 11), ancora: "middle" },
    esq: { x: arred(-r - 9), y: 7, ancora: "end" },
    dir: { x: arred(r + 9), y: 7, ancora: "start" },
  };
  const p = posicoes[lado];
  return (
    <text className="teia-no-rotulo" x={p.x} y={p.y} textAnchor={p.ancora}>
      {texto}
    </text>
  );
}
