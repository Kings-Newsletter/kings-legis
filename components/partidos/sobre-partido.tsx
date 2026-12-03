import type { FichaWikipedia } from "@/lib/partido-dados";

/** História, ficha e presidentes do partido (texto da Wikipédia, com crédito). */
export function SobrePartido({ wiki }: { wiki: FichaWikipedia }) {
  return (
    <div className="rk-sobre">
      <article className="rk-texto">
        <h2 className="rk-titulo-secao">Quem é</h2>
        {wiki.resumo.map((p, i) => (
          <p key={i}>{p}</p>
        ))}
        {wiki.historia.length > 0 && (
          <>
            <h2 className="rk-titulo-secao">História</h2>
            {wiki.historia.map((b, i) => (b.tipo === "h" ? <h3 key={i}>{b.texto}</h3> : <p key={i}>{b.texto}</p>))}
          </>
        )}
        <p className="muted small">
          Fonte:{" "}
          <a href={wiki.url} target="_blank" rel="noopener noreferrer">
            Wikipédia, “{wiki.titulo}” ↗
          </a>{" "}
          (CC BY-SA 4.0). Leia o artigo completo para referências e contexto.
        </p>
      </article>
      <aside className="rk-lateral">
        {wiki.campos.length > 0 && (
          <section className="rk-cartao">
            <h2 className="rk-titulo-secao">Ficha</h2>
            <dl className="partido-ficha">
              {wiki.campos.map((c) => (
                <div key={c.rotulo}>
                  <dt>{c.rotulo}</dt>
                  <dd>
                    {c.rotulo === "Site" && /^\S+\.\S+$/.test(c.valor) ? (
                      <a href={c.valor.startsWith("http") ? c.valor : `https://${c.valor}`} target="_blank" rel="noopener noreferrer">
                        {c.valor.replace(/^https?:\/\//, "")}
                      </a>
                    ) : (
                      c.valor
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        )}
        {wiki.presidentes.length > 0 && (
          <section className="rk-cartao">
            <h2 className="rk-titulo-secao">
              {wiki.tipoPresidentes === "republica" ? "Presidentes da República pelo partido" : "Presidentes do partido"}
            </h2>
            <p className="muted small">Na ordem em que aparecem no artigo da Wikipédia.</p>
            <ol className="partido-presidentes">
              {wiki.presidentes.map((nome) => (
                <li key={nome}>{nome}</li>
              ))}
            </ol>
          </section>
        )}
      </aside>
    </div>
  );
}
