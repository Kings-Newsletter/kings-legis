"use client";

import { useCallback, useLayoutEffect, useRef, useState } from "react";

import { NO_POR_ID, PODERES, TIPOS_LIGACAO, type LigacaoVista, type NoTeia, type TipoLigacao } from "@/lib/quem-decide";

/** Cor de cada tipo de ligação: seta, etiqueta e ponto da legenda usam a mesma. */
export const COR_TIPO: Record<TipoLigacao, string> = {
  elege: "var(--tipo-elege)",
  leis: "var(--tipo-leis)",
  controla: "var(--tipo-controla)",
  julga: "var(--tipo-julga)",
  indica: "var(--tipo-indica)",
  repassa: "var(--tipo-repassa)",
  substitui: "var(--tipo-substitui)",
};

/** A partir desta largura o diagrama fica lado a lado; abaixo, empilhado. */
const LARGURA_HORIZONTAL = 860;
const TRILHO = 12;

const SIGLA: Record<string, string> = { voce: "V", stf: "STF", stj: "STJ", tse: "TSE", tj: "TJ" };

function sigla(no: NoTeia) {
  return SIGLA[no.id] ?? no.rotulo.charAt(0);
}

function corDoNo(no: NoTeia) {
  return no.poder ? PODERES[no.poder].cor : "var(--accent)";
}

interface Fio {
  chave: string;
  d: string;
  cor: string;
  seta: TipoLigacao | "neutra" | null;
  /** Etiqueta no meio do fio (só no modo lado a lado). */
  etiqueta?: { x: number; y: number; texto: string };
  /** Cartão vizinho dono do fio, para acender ao passar o mouse. */
  dono?: string;
  tronco?: boolean;
}

interface Props {
  no: NoTeia;
  chegando: LigacaoVista[];
  saindo: LigacaoVista[];
  aoEscolher: (id: string) => void;
}

const chaveDe = (l: LigacaoVista, lado: "c" | "s") => `${lado}-${l.outro}-${l.tipo}`;

export function DiagramaFoco({ no, chegando, saindo, aoEscolher }: Props) {
  const raiz = useRef<HTMLDivElement>(null);
  const centro = useRef<HTMLDivElement>(null);
  const cartoes = useRef(new Map<string, HTMLElement>());
  const [horizontal, setHorizontal] = useState(false);
  const [fios, setFios] = useState<Fio[]>([]);
  const [tamanho, setTamanho] = useState({ l: 0, a: 0 });
  const [sobre, setSobre] = useState<string | null>(null);

  const medir = useCallback(() => {
    const r = raiz.current;
    const c = centro.current;
    if (!r || !c) return;
    const base = r.getBoundingClientRect();
    const lado = base.width >= LARGURA_HORIZONTAL;
    setHorizontal(lado);
    setTamanho({ l: base.width, a: base.height });
    const caixa = (el: Element) => {
      const b = el.getBoundingClientRect();
      return { x: b.left - base.left, y: b.top - base.top, l: b.width, a: b.height };
    };
    const ce = caixa(c);
    const lista: Fio[] = [];

    if (lado) {
      // Lado a lado: cada vizinho liga direto ao centro; as pontas se espalham pela borda do cartão central.
      const ligar = (itens: LigacaoVista[], tipoLado: "c" | "s") => {
        itens.forEach((l, i) => {
          const el = cartoes.current.get(chaveDe(l, tipoLado));
          if (!el) return;
          const v = caixa(el);
          const yc = ce.y + (ce.a * (i + 1)) / (itens.length + 1);
          const p = tipoLado === "c" ? { x: v.x + v.l, y: v.y + v.a / 2 } : { x: ce.x + ce.l, y: yc };
          const q = tipoLado === "c" ? { x: ce.x - 2, y: yc } : { x: v.x - 2, y: v.y + v.a / 2 };
          const meio = (q.x - p.x) / 2;
          lista.push({
            chave: chaveDe(l, tipoLado),
            d: `M${p.x},${p.y} C${p.x + meio},${p.y} ${q.x - meio},${q.y} ${q.x},${q.y}`,
            cor: COR_TIPO[l.tipo],
            seta: l.tipo,
            etiqueta: { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, texto: TIPOS_LIGACAO[l.tipo] },
            dono: chaveDe(l, tipoLado),
          });
        });
      };
      ligar(chegando, "c");
      ligar(saindo, "s");
    } else {
      // Empilhado: um trilho à esquerda desce dos vizinhos de cima até o centro e do centro até os de baixo.
      const ramos = (itens: LigacaoVista[], tipoLado: "c" | "s") =>
        itens.flatMap((l) => {
          const el = cartoes.current.get(chaveDe(l, tipoLado));
          return el ? [{ l, v: caixa(el) }] : [];
        });
      const cima = ramos(chegando, "c");
      const baixo = ramos(saindo, "s");
      const entrada = ce.y + 22;
      const saida = ce.y + ce.a - 22;
      if (cima.length) {
        const primeiro = cima[0]!.v;
        const topo = primeiro.y + primeiro.a / 2;
        lista.push({ chave: "tronco-c", d: `M${TRILHO},${topo + 12} L${TRILHO},${entrada - 12}`, cor: "", seta: null, tronco: true });
        lista.push({
          chave: "entra",
          d: `M${TRILHO},${entrada - 12} C${TRILHO},${entrada} ${TRILHO},${entrada} ${ce.x - 2},${entrada}`,
          cor: "",
          seta: "neutra",
          tronco: true,
        });
        for (const { l, v } of cima) {
          const y = v.y + v.a / 2;
          lista.push({
            chave: chaveDe(l, "c"),
            d: `M${v.x},${y} C${TRILHO},${y} ${TRILHO},${y} ${TRILHO},${y + 12}`,
            cor: COR_TIPO[l.tipo],
            seta: null,
            dono: chaveDe(l, "c"),
          });
        }
      }
      if (baixo.length) {
        const ultimo = baixo[baixo.length - 1]!.v;
        const fundo = ultimo.y + ultimo.a / 2;
        lista.push({
          chave: "sai",
          d: `M${ce.x},${saida} C${TRILHO},${saida} ${TRILHO},${saida} ${TRILHO},${saida + 12}`,
          cor: "",
          seta: null,
          tronco: true,
        });
        lista.push({ chave: "tronco-s", d: `M${TRILHO},${saida + 12} L${TRILHO},${fundo - 12}`, cor: "", seta: null, tronco: true });
        for (const { l, v } of baixo) {
          const y = v.y + v.a / 2;
          lista.push({
            chave: chaveDe(l, "s"),
            d: `M${TRILHO},${y - 12} C${TRILHO},${y} ${TRILHO},${y} ${v.x - 2},${y}`,
            cor: COR_TIPO[l.tipo],
            seta: l.tipo,
            dono: chaveDe(l, "s"),
          });
        }
      }
    }
    setFios(lista);
  }, [chegando, saindo]);

  useLayoutEffect(() => {
    medir();
    const r = raiz.current;
    if (!r) return;
    const obs = new ResizeObserver(() => medir());
    obs.observe(r);
    return () => obs.disconnect();
  }, [medir, no.id]);

  const poder = no.poder ? PODERES[no.poder] : null;

  const cartao = (l: LigacaoVista, tipoLado: "c" | "s") => {
    const outro = NO_POR_ID.get(l.outro);
    if (!outro) return null;
    const chave = chaveDe(l, tipoLado);
    return (
      <button
        key={chave}
        type="button"
        ref={(el) => {
          if (el) cartoes.current.set(chave, el);
          else cartoes.current.delete(chave);
        }}
        className={sobre && sobre !== chave ? "diagrama-cartao apagado" : "diagrama-cartao"}
        style={{ ["--no" as string]: corDoNo(outro), ["--tipo" as string]: COR_TIPO[l.tipo] }}
        onClick={() => aoEscolher(l.outro)}
        onMouseEnter={() => setSobre(chave)}
        onMouseLeave={() => setSobre(null)}
        onFocus={() => setSobre(chave)}
        onBlur={() => setSobre(null)}
      >
        <span className="diagrama-avatar" aria-hidden="true">
          {sigla(outro)}
        </span>
        <span className="diagrama-texto">
          <span className="diagrama-tipo">{TIPOS_LIGACAO[l.tipo]}</span>
          <strong>{outro.rotulo}</strong>
          {l.frase.toLowerCase() !== TIPOS_LIGACAO[l.tipo].toLowerCase() && <span className="diagrama-frase">{l.frase}</span>}
        </span>
      </button>
    );
  };

  return (
    <div ref={raiz} className={horizontal ? "diagrama horizontal" : "diagrama vertical"}>
      <svg className="diagrama-fios" width={tamanho.l} height={tamanho.a} aria-hidden="true">
        <defs>
          {(Object.keys(COR_TIPO) as TipoLigacao[]).map((t) => (
            <marker key={t} id={`diagrama-seta-${t}`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
              <path d="M0,0 L10,5 L0,10 z" style={{ fill: COR_TIPO[t] }} />
            </marker>
          ))}
          <marker id="diagrama-seta-neutra" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
            <path d="M0,0 L10,5 L0,10 z" className="diagrama-seta-neutra" />
          </marker>
        </defs>
        {fios.map((f) => (
          <path
            key={f.chave}
            d={f.d}
            className={[
              "diagrama-fio",
              f.tronco && "tronco",
              sobre && f.dono && f.dono !== sobre && "apagado",
              sobre && f.dono === sobre && "aceso",
            ]
              .filter(Boolean)
              .join(" ")}
            style={f.cor ? { stroke: f.cor } : undefined}
            markerEnd={f.seta ? `url(#diagrama-seta-${f.seta})` : undefined}
          />
        ))}
        {fios.map((f) => {
          if (!f.etiqueta) return null;
          const largura = Math.round(f.etiqueta.texto.length * 6.8 + 22);
          return (
            <g
              key={`e-${f.chave}`}
              className={sobre && f.dono !== sobre ? "diagrama-etiqueta apagado" : "diagrama-etiqueta"}
              transform={`translate(${f.etiqueta.x} ${f.etiqueta.y})`}
            >
              <rect x={-largura / 2} y={-12} width={largura} height={24} rx={12} style={{ stroke: f.cor }} />
              <text y={4} textAnchor="middle">
                {f.etiqueta.texto}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="diagrama-coluna recebe">
        <h3>Quem age sobre {artigo(no)}</h3>
        {chegando.length ? chegando.map((l) => cartao(l, "c")) : <p className="muted small">Nenhum cargo age diretamente sobre este.</p>}
      </div>

      <div className="diagrama-centro" ref={centro} style={{ ["--no" as string]: corDoNo(no) }}>
        <span className="diagrama-avatar grande" aria-hidden="true">
          {sigla(no)}
        </span>
        <span className="diagrama-texto">
          {poder && <span className="diagrama-poder">{poder.nome}</span>}
          <strong>{no.rotulo}</strong>
          <span className="diagrama-conta">
            {chegando.length + saindo.length} {chegando.length + saindo.length === 1 ? "ligação" : "ligações"}
          </span>
        </span>
      </div>

      <div className="diagrama-coluna age">
        <h3>Sobre quem {no.id === "voce" ? "você age" : "age"}</h3>
        {saindo.length ? saindo.map((l) => cartao(l, "s")) : <p className="muted small">Não age diretamente sobre outro cargo.</p>}
      </div>
    </div>
  );
}

function artigo(no: NoTeia) {
  return no.id === "voce" ? "você" : "este cargo";
}
