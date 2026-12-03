export function RepresentantesSkeleton() {
  return (
    <div
      className="representantes-conteudo representantes-skeleton"
      role="status"
      aria-live="polite"
      aria-busy="true"
      aria-label="Carregando representantes"
    >
      <span className="sr-only">Carregando representantes…</span>
      <section className="lugar-bloco" aria-hidden="true">
        <div className="representantes-filtros">
          {[0, 1, 2].map((item) => (
            <div className="representantes-skeleton-controle" key={item}>
              <span className="representantes-skeleton-forma skeleton-rotulo" />
              <span className="representantes-skeleton-forma skeleton-campo" />
            </div>
          ))}
        </div>
        <div className="diretorio-linha">
          <span className="representantes-skeleton-forma skeleton-titulo" />
          <span className="representantes-skeleton-forma skeleton-contagem" />
        </div>
        <ul className="representantes-lista">
          {Array.from({ length: 12 }, (_, item) => (
            <li key={item}>
              <div className="representantes-skeleton-pessoa">
                <span className="representantes-skeleton-forma skeleton-avatar" />
                <span className="representantes-skeleton-forma skeleton-nome" />
                <span className="representantes-skeleton-forma skeleton-cargo" />
                <span className="representantes-skeleton-forma skeleton-partido" />
              </div>
            </li>
          ))}
        </ul>
      </section>
      <section className="lugar-bloco" aria-hidden="true">
        <span className="representantes-skeleton-forma skeleton-subtitulo" />
        <span className="representantes-skeleton-forma skeleton-descricao" />
        <ul className="tribunais-lista">
          {Array.from({ length: 6 }, (_, item) => (
            <li key={item}>
              <span className="representantes-skeleton-forma skeleton-tribunal" />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
