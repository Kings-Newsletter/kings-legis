"use client";

import { useEffect, useState, type ReactNode } from "react";

export interface AbaPerfil {
  id: string;
  rotulo: string;
  conteudo: ReactNode;
}

/**
 * Abas no estilo do perfil do ranking, sincronizadas com o #hash. Todos os painéis ficam
 * no HTML (os inativos com `hidden`): buscadores e o Ctrl+F continuam achando o conteúdo,
 * e links antigos para âncoras internas (#gastos, #bens...) abrem a aba certa.
 */
export function AbasPerfil({ abas, rotulo = "Seções do perfil" }: { abas: AbaPerfil[]; rotulo?: string }) {
  const [aba, setAba] = useState(abas[0]?.id ?? "");

  useEffect(() => {
    const deHash = () => {
      const h = decodeURIComponent(window.location.hash.slice(1));
      if (!h) return;
      if (abas.some((a) => a.id === h)) {
        setAba(h);
        return;
      }
      const alvo = document.getElementById(h);
      const painel = alvo?.closest<HTMLElement>("[data-aba]");
      if (painel?.dataset.aba) {
        setAba(painel.dataset.aba);
        requestAnimationFrame(() => alvo?.scrollIntoView({ block: "start" }));
      }
    };
    deHash();
    window.addEventListener("hashchange", deHash);
    return () => window.removeEventListener("hashchange", deHash);
  }, [abas]);

  // As abas grudam logo abaixo do cabeçalho do site, cuja altura muda com a largura da tela.
  useEffect(() => {
    const cabecalho = document.querySelector<HTMLElement>(".site-header");
    if (!cabecalho) return;
    const medir = () =>
      document.documentElement.style.setProperty("--altura-cabecalho", `${cabecalho.getBoundingClientRect().height}px`);
    medir();
    const observador = new ResizeObserver(medir);
    observador.observe(cabecalho);
    return () => observador.disconnect();
  }, []);

  // Na faixa com rolagem do celular, a aba escolhida fica sempre à vista.
  useEffect(() => {
    document.getElementById(`aba-${aba}`)?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [aba]);

  function escolher(id: string) {
    setAba(id);
    window.history.replaceState(null, "", `#${id}`);
  }

  if (abas.length === 0) return null;

  return (
    <>
      <div className="rk-abas" role="tablist" aria-label={rotulo} style={{ ["--rk-n-abas" as string]: abas.length }}>
        {abas.map((a) => (
          <button
            key={a.id}
            id={`aba-${a.id}`}
            type="button"
            role="tab"
            aria-selected={aba === a.id}
            aria-controls={`painel-${a.id}`}
            className="rk-aba"
            onClick={() => escolher(a.id)}
          >
            {a.rotulo}
          </button>
        ))}
      </div>
      {abas.map((a) => (
        <div
          key={a.id}
          id={`painel-${a.id}`}
          role="tabpanel"
          aria-labelledby={`aba-${a.id}`}
          className="rk-painel"
          data-aba={a.id}
          hidden={aba !== a.id}
        >
          {a.conteudo}
        </div>
      ))}
    </>
  );
}
