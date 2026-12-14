"use client";

import { useEffect, useRef, useState } from "react";

export interface VotoResumo {
  data: string;
  texto: string;
  url: string | null;
  resultado: string | null;
}

export interface FatiaVoto {
  voto: string;
  n: number;
  legenda?: string;
  classe: string;
  /** Algumas votações recentes com esse voto, para o painel de detalhe. */
  exemplos: VotoResumo[];
}

export interface PresencaSessao {
  id: number;
  data: string;
  sessao: string;
  url: string;
}

interface Props {
  total: number;
  registrados: number;
  periodo: string;
  parcial: boolean;
  fatias: FatiaVoto[];
  presencas?: { ano: number; sessoesPublicadas: number; itens: PresencaSessao[] } | null;
}

const NUM = new Intl.NumberFormat("pt-BR");
const pct = (n: number, de: number) => (de ? `${((n / de) * 100).toFixed(1).replace(".", ",")}%` : "—");
const dataBr = (iso: string) => iso.slice(0, 10).split("-").reverse().join("/");

/** Anima só quando o bloco entra na tela; com movimento reduzido, aparece pronto. */
function useVisivel<T extends Element>() {
  const ref = useRef<T>(null);
  const [visivel, setVisivel] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) {
      setVisivel(true);
      return;
    }
    const obs = new IntersectionObserver(
      ([e]) => {
        if (e?.isIntersecting) {
          setVisivel(true);
          obs.disconnect();
        }
      },
      { threshold: 0.25 },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  return [ref, visivel] as const;
}

export function GraficoVotos({ total, registrados, periodo, parcial, fatias, presencas }: Props) {
  const [ref, visivel] = useVisivel<HTMLDivElement>();
  const somaFatias = fatias.reduce((s, f) => s + f.n, 0);
  const [escolhida, setEscolhida] = useState<string | null>(fatias[0]?.voto ?? null);
  const fatia = fatias.find((f) => f.voto === escolhida) ?? null;

  const taxa = total ? registrados / total : 0;
  const raio = 52;
  const volta = 2 * Math.PI * raio;

  return (
    <div ref={ref} className={`graf-votos${visivel ? " visivel" : ""}`}>
      <div className="graf-votos-topo">
        {!parcial && (
          <figure className="graf-anel" aria-label={`Registrou voto em ${pct(registrados, total)} das votações`}>
            <svg viewBox="0 0 128 128" aria-hidden="true">
              <circle className="graf-anel-fundo" cx="64" cy="64" r={raio} />
              <circle
                className="graf-anel-valor"
                cx="64"
                cy="64"
                r={raio}
                strokeDasharray={volta}
                strokeDashoffset={visivel ? volta * (1 - taxa) : volta}
              />
            </svg>
            <figcaption>
              <strong>{pct(registrados, total)}</strong>
              <span>presença nas votações</span>
            </figcaption>
          </figure>
        )}
        <dl className="graf-votos-numeros">
          {parcial ? (
            <div>
              <dt>Votos nominais registrados</dt>
              <dd>{NUM.format(total)}</dd>
            </div>
          ) : (
            <>
              <div>
                <dt>Registrou voto</dt>
                <dd>
                  {NUM.format(registrados)} <small>de {NUM.format(total)}</small>
                </dd>
              </div>
              <div>
                <dt>Sem voto registrado</dt>
                <dd>{NUM.format(total - registrados)}</dd>
              </div>
            </>
          )}
          <div>
            <dt>Período</dt>
            <dd className="graf-votos-periodo">{periodo}</dd>
          </div>
        </dl>
      </div>

      {somaFatias > 0 && (
        <div className="graf-votos-fatias">
          <h3>Como votou</h3>
          <p className="muted small">
            {parcial ? `${NUM.format(somaFatias)} registros mais recentes.` : `${NUM.format(somaFatias)} votações.`} Toque numa
            barra para ver os detalhes.
          </p>
          <div className="graf-barra" role="group" aria-label="Distribuição dos votos">
            {fatias.map((f, i) => (
              <button
                key={f.voto}
                type="button"
                className={`graf-barra-fatia ${f.classe}`}
                style={{ flexGrow: visivel ? f.n : 0, transitionDelay: `${i * 80}ms` }}
                aria-pressed={escolhida === f.voto}
                aria-label={`${f.voto}: ${f.n} (${pct(f.n, somaFatias)})`}
                onClick={() => setEscolhida(f.voto)}
              />
            ))}
          </div>
          <ul className="graf-legenda">
            {fatias.map((f) => (
              <li key={f.voto}>
                <button
                  type="button"
                  className={`graf-legenda-item ${f.classe}`}
                  aria-pressed={escolhida === f.voto}
                  onClick={() => setEscolhida(f.voto)}
                >
                  <i aria-hidden="true" />
                  <span>{f.voto}</span>
                  <strong>{pct(f.n, somaFatias)}</strong>
                </button>
              </li>
            ))}
          </ul>
          {fatia && (
            <div className={`graf-detalhe ${fatia.classe}`} aria-live="polite">
              <p className="graf-detalhe-titulo">
                <strong>{NUM.format(fatia.n)}</strong> {fatia.n === 1 ? "voto" : "votos"} “{fatia.voto}”
                <span> · {pct(fatia.n, somaFatias)}</span>
              </p>
              {fatia.legenda && fatia.legenda.toLowerCase() !== fatia.voto.toLowerCase() && (
                <p className="muted small">{fatia.legenda}</p>
              )}
              {fatia.exemplos.length > 0 && (
                <>
                  <p className="muted small">Mais recentes:</p>
                  <ul className="graf-detalhe-lista">
                    {fatia.exemplos.map((v, i) => (
                      <li key={i}>
                        <time>{dataBr(v.data)}</time>
                        <span>
                          {v.url ? (
                            <a href={v.url} target="_blank" rel="noopener noreferrer">
                              {v.texto}
                            </a>
                          ) : (
                            v.texto
                          )}
                          {v.resultado && <small> · {v.resultado}</small>}
                        </span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {presencas && <BlocosPresenca {...presencas} visivel={visivel} />}
    </div>
  );
}

function BlocosPresenca({
  ano,
  sessoesPublicadas,
  itens,
  visivel,
}: {
  ano: number;
  sessoesPublicadas: number;
  itens: PresencaSessao[];
  visivel: boolean;
}) {
  const ordenadas = [...itens].sort((a, b) => a.data.localeCompare(b.data));
  const vazias = Math.max(0, sessoesPublicadas - ordenadas.length);
  const [aberta, setAberta] = useState<number | "vazia" | null>(null);
  const sessao = typeof aberta === "number" ? ordenadas[aberta] : null;

  return (
    <div className="graf-presenca">
      <h3>Presença nas sessões de {ano}</h3>
      <p className="muted small">
        {NUM.format(ordenadas.length)} de {NUM.format(sessoesPublicadas)} sessões plenárias têm presença registrada (
        {pct(ordenadas.length, sessoesPublicadas)}). Cada bloco é uma sessão; toque para ver qual.
      </p>
      <div className="graf-blocos" role="group" aria-label={`Sessões plenárias de ${ano}`}>
        {ordenadas.map((s, i) => (
          <button
            key={s.id}
            type="button"
            className="graf-bloco presente"
            style={{ transitionDelay: visivel ? `${Math.min(i, 120) * 8}ms` : "0ms" }}
            aria-pressed={aberta === i}
            aria-label={`${dataBr(s.data)}: ${s.sessao}, presença registrada`}
            onClick={() => setAberta(i)}
          />
        ))}
        {Array.from({ length: vazias }, (_, i) => (
          <button
            key={`v${i}`}
            type="button"
            className="graf-bloco"
            aria-pressed={aberta === "vazia"}
            aria-label="Sessão sem presença associada no registro público"
            onClick={() => setAberta("vazia")}
          />
        ))}
      </div>
      <ul className="graf-legenda graf-legenda-quieta" aria-hidden="true">
        <li><i className="presente" /> Com presença registrada</li>
        <li><i /> Sem registro associado</li>
      </ul>
      {sessao && (
        <p className="graf-detalhe" aria-live="polite">
          <time>{dataBr(sessao.data)}</time>{" "}
          <a href={sessao.url} target="_blank" rel="noopener noreferrer">
            {sessao.sessao}
          </a>
        </p>
      )}
      {aberta === "vazia" && (
        <p className="graf-detalhe" aria-live="polite">
          O registro público não associa presença a esta sessão. Isso não comprova falta: a casa não publica a ausência
          individual.
        </p>
      )}
    </div>
  );
}
