"use client";

import { useEffect, useRef, useState } from "react";

import { codigoMateriaSenado, type ExplicacaoSenado } from "@/lib/explicacao-senado";
import type { ExplicacaoProjeto } from "@/lib/explicar-projeto";

export interface ProjetoExplicado {
  titulo: string;
  ementa: string;
  data: string | null;
  url: string | null;
  exp: ExplicacaoProjeto;
}

/** Lista de projetos; tocar num deles abre uma folha inferior com o projeto explicado. */
export function ProjetosExplicados({ itens }: { itens: ProjetoExplicado[] }) {
  const [aberto, setAberto] = useState<number | null>(null);
  const origem = useRef<HTMLButtonElement | null>(null);

  return (
    <>
      <ul className="projetos-lista projetos-explicados">
        {itens.map((pr, i) => (
          <li key={`${pr.titulo}-${pr.data}-${i}`}>
            <button
              type="button"
              className="projeto-botao"
              aria-haspopup="dialog"
              onClick={(e) => {
                origem.current = e.currentTarget;
                setAberto(i);
              }}
            >
              <span className="projeto-topo">
                <strong className="projeto-sigla">{pr.titulo}</strong>
                <span className="projeto-tipo">{pr.exp.tipo}</span>
                {pr.data && <span className="projeto-data">{pr.data}</span>}
              </span>
              <span className="projeto-ementa">{pr.exp.resumo}</span>
              <span className="projeto-chamada">
                {pr.exp.tema && <span className="projeto-tema">{pr.exp.tema}</span>}
                Entenda o projeto
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M9 6l6 6-6 6" />
                </svg>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {aberto !== null && itens[aberto] && (
        <FolhaProjeto
          projeto={itens[aberto]}
          aoFechar={() => {
            setAberto(null);
            requestAnimationFrame(() => origem.current?.focus());
          }}
        />
      )}
    </>
  );
}

const PERGUNTAS: { chave: keyof ExplicacaoProjeto; titulo: string }[] = [
  { chave: "paraQueServe", titulo: "Para que serve" },
  { chave: "oQuePropoe", titulo: "O que propõe" },
  { chave: "oQueMuda", titulo: "O que muda" },
  { chave: "paraQuem", titulo: "Para quem muda" },
];

const CONTEXTO: { chave: keyof ExplicacaoProjeto; titulo: string }[] = [
  { chave: "onde", titulo: "Onde acontece" },
  { chave: "como", titulo: "Como acontece" },
  { chave: "porque", titulo: "Por que acontece" },
  { chave: "diaADia", titulo: "No seu dia a dia" },
];

/** Respostas já buscadas nesta visita, por código da matéria. */
const jaBuscadas = new Map<string, ExplicacaoSenado | null>();

type EstadoSenado = { fase: "sem-codigo" } | { fase: "buscando" } | { fase: "pronto"; explicacao: ExplicacaoSenado | null };

/** Busca o quadro "Entenda a proposta" do Senado para projetos que têm página lá. */
function useExplicacaoSenado(url: string | null): EstadoSenado {
  const codigo = codigoMateriaSenado(url);
  const [estado, setEstado] = useState<EstadoSenado>(() => {
    if (!codigo) return { fase: "sem-codigo" };
    return jaBuscadas.has(codigo) ? { fase: "pronto", explicacao: jaBuscadas.get(codigo)! } : { fase: "buscando" };
  });

  useEffect(() => {
    if (!codigo || jaBuscadas.has(codigo)) return;
    const controle = new AbortController();
    fetch(`/api/senado/explicacao/${codigo}`, { signal: controle.signal })
      .then((r) => (r.ok ? r.json() : { explicacao: null }))
      .then((d: { explicacao: ExplicacaoSenado | null }) => {
        if (d.explicacao !== undefined) jaBuscadas.set(codigo, d.explicacao);
        setEstado({ fase: "pronto", explicacao: d.explicacao ?? null });
      })
      .catch(() => {
        if (!controle.signal.aborted) setEstado({ fase: "pronto", explicacao: null });
      });
    return () => controle.abort();
  }, [codigo]);

  return estado;
}

/** Linhas que começam com "-" viram lista; o resto, parágrafos. */
function TextoSenado({ texto }: { texto: string }) {
  const blocos: (string | string[])[] = [];
  for (const linha of texto.split("\n")) {
    const item = linha.match(/^[-–•]\s*(.+)/)?.[1];
    const ultimo = blocos[blocos.length - 1];
    if (item) Array.isArray(ultimo) ? ultimo.push(item) : blocos.push([item]);
    else blocos.push(linha);
  }
  return (
    <>
      {blocos.map((b, i) =>
        Array.isArray(b) ? (
          <ul key={i}>
            {b.map((item, j) => (
              <li key={j}>{item}</li>
            ))}
          </ul>
        ) : (
          <p key={i}>{b}</p>
        ),
      )}
    </>
  );
}

function FolhaProjeto({ projeto, aoFechar }: { projeto: ProjetoExplicado; aoFechar: () => void }) {
  const folha = useRef<HTMLDivElement>(null);
  const [saindo, setSaindo] = useState(false);
  const arraste = useRef<{ y: number; dy: number } | null>(null);
  const { exp } = projeto;
  const senado = useExplicacaoSenado(projeto.url);
  const temSenado = senado.fase === "pronto" && senado.explicacao !== null;

  function fechar() {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return aoFechar();
    setSaindo(true);
    window.setTimeout(aoFechar, 220);
  }

  useEffect(() => {
    const rolagem = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    folha.current?.focus();
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") fechar();
      if (e.key === "Tab" && folha.current) {
        const focaveis = folha.current.querySelectorAll<HTMLElement>("a[href], button");
        const primeiro = focaveis[0];
        const ultimo = focaveis[focaveis.length - 1];
        if (e.shiftKey && document.activeElement === primeiro) {
          e.preventDefault();
          ultimo?.focus();
        } else if (!e.shiftKey && document.activeElement === ultimo) {
          e.preventDefault();
          primeiro?.focus();
        }
      }
    };
    document.addEventListener("keydown", tecla);
    return () => {
      document.body.style.overflow = rolagem;
      document.removeEventListener("keydown", tecla);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Arrastar a alça para baixo fecha a folha.
  function inicio(e: React.PointerEvent) {
    arraste.current = { y: e.clientY, dy: 0 };
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  }
  function mover(e: React.PointerEvent) {
    if (!arraste.current || !folha.current) return;
    arraste.current.dy = Math.max(0, e.clientY - arraste.current.y);
    folha.current.style.transform = `translateY(${arraste.current.dy}px)`;
  }
  function fim() {
    if (!arraste.current || !folha.current) return;
    const { dy } = arraste.current;
    arraste.current = null;
    folha.current.style.transform = "";
    if (dy > 90) fechar();
  }

  return (
    <div className={`folha-fundo${saindo ? " saindo" : ""}`} onClick={fechar}>
      <div
        ref={folha}
        className="folha"
        role="dialog"
        aria-modal="true"
        aria-labelledby="folha-titulo"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="folha-alca" onPointerDown={inicio} onPointerMove={mover} onPointerUp={fim} onPointerCancel={fim} aria-hidden="true">
          <span />
        </div>
        <header className="folha-cabeca">
          <p className="folha-etiquetas">
            <span>{exp.tipo}</span>
            {exp.tema && <span>{exp.tema}</span>}
            {projeto.data && <span>{projeto.data}</span>}
          </p>
          <h2 id="folha-titulo">{projeto.titulo}</h2>
          <button type="button" className="folha-fechar" onClick={fechar} aria-label="Fechar">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </header>

        <div className="folha-corpo">
          <p className="folha-resumo">{exp.resumo}</p>

          {senado.fase === "buscando" && (
            <p className="folha-senado-carregando" role="status">
              Buscando a explicação publicada pelo Senado
            </p>
          )}
          {senado.fase === "pronto" && senado.explicacao && (
            <section className="folha-senado" aria-labelledby="folha-senado-titulo">
              <h3 id="folha-senado-titulo" className="folha-subtitulo">
                Entenda a proposta, pelo Senado
              </h3>
              <dl>
                {senado.explicacao.secoes.map((s) => (
                  <div key={s.titulo}>
                    <dt>{s.titulo}</dt>
                    <dd>
                      <TextoSenado texto={s.texto} />
                    </dd>
                  </div>
                ))}
              </dl>
              {senado.explicacao.nota && <p className="folha-senado-nota">{senado.explicacao.nota}</p>}
            </section>
          )}

          {temSenado && <h3 className="folha-subtitulo">Em poucas palavras</h3>}
          <dl className="folha-perguntas">
            {PERGUNTAS.map((p) => (
              <div key={p.chave}>
                <dt>{p.titulo}</dt>
                <dd>{exp[p.chave] as string}</dd>
              </div>
            ))}
          </dl>

          <h3 className="folha-subtitulo">O contexto</h3>
          <dl className="folha-contexto">
            {CONTEXTO.map((p) => (
              <div key={p.chave} className={p.chave === "diaADia" ? "destaque" : undefined}>
                <dt>{p.titulo}</dt>
                <dd>{exp[p.chave] as string}</dd>
              </div>
            ))}
          </dl>

          <details className="folha-original">
            <summary>
              <svg className="folha-original-icone" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
                <path d="M14 3v5h5M9 13h6M9 17h4" />
              </svg>
              <span className="folha-original-rotulo">
                <strong>Texto oficial da ementa</strong>
                <small>Como está escrito no documento</small>
              </span>
              <svg className="folha-original-seta" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M6 9l6 6 6-6" />
              </svg>
            </summary>
            <blockquote>{projeto.ementa}</blockquote>
          </details>

          <p className="folha-aviso">
            {temSenado
              ? "As respostas em poucas palavras e o contexto são automáticos, feitos a partir do tipo do documento e da ementa oficial. "
              : "Explicação automática, feita a partir do tipo do documento e da ementa oficial. "}
            Para os detalhes, vale ler o texto completo.
          </p>
          {projeto.url && (
            <a className="btn btn-primario folha-link" href={projeto.url} target="_blank" rel="noopener noreferrer">
              Ver texto e andamento oficial
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
