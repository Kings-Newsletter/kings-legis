"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "@/src/compat/navigation";

import { CarregandoLogo } from "@/components/carregando-logo";

interface NavegacaoPendente {
  iniciadaEm: number;
  timeoutFallback: number;
  timeoutMinimo?: number;
}

const DURACAO_MINIMA_MS = 450;
const TIMEOUT_FALLBACK_MS = 15_000;

export function GlobalNavigationLoading() {
  const pathname = usePathname();
  const [carregando, setCarregando] = useState(false);
  const rotaAtual = useRef(pathname);
  const navegacao = useRef<NavegacaoPendente | null>(null);

  useEffect(() => {
    if (rotaAtual.current === pathname) return;
    rotaAtual.current = pathname;

    const pendente = navegacao.current;
    if (!pendente) return;

    window.clearTimeout(pendente.timeoutFallback);
    pendente.timeoutMinimo = window.setTimeout(() => {
      if (navegacao.current !== pendente) return;
      navegacao.current = null;
      setCarregando(false);
    }, Math.max(0, DURACAO_MINIMA_MS - (Date.now() - pendente.iniciadaEm)));
  }, [pathname]);

  useEffect(() => {
    const iniciar = () => {
      const anterior = navegacao.current;
      if (anterior) {
        window.clearTimeout(anterior.timeoutFallback);
        if (anterior.timeoutMinimo) window.clearTimeout(anterior.timeoutMinimo);
      }

      const pendente: NavegacaoPendente = {
        iniciadaEm: Date.now(),
        timeoutFallback: window.setTimeout(() => {
          if (navegacao.current !== pendente) return;
          navegacao.current = null;
          setCarregando(false);
        }, TIMEOUT_FALLBACK_MS),
      };
      navegacao.current = pendente;
      setCarregando(true);
    };

    const aoClicar = (evento: MouseEvent) => {
      if (
        evento.button !== 0 ||
        evento.metaKey ||
        evento.ctrlKey ||
        evento.shiftKey ||
        evento.altKey ||
        !(evento.target instanceof Element)
      ) {
        return;
      }

      const link = evento.target.closest("a[href]");
      if (!(link instanceof HTMLAnchorElement) || link.hasAttribute("download")) return;
      if (link.target && link.target !== "_self") return;

      const destino = new URL(link.href);
      if (destino.origin !== window.location.origin || destino.pathname === rotaAtual.current) return;
      iniciar();
    };

    const aoVoltar = () => {
      if (window.location.pathname !== rotaAtual.current) iniciar();
    };

    document.addEventListener("click", aoClicar);
    window.addEventListener("popstate", aoVoltar);
    return () => {
      document.removeEventListener("click", aoClicar);
      window.removeEventListener("popstate", aoVoltar);
      const pendente = navegacao.current;
      if (pendente) {
        window.clearTimeout(pendente.timeoutFallback);
        if (pendente.timeoutMinimo) window.clearTimeout(pendente.timeoutMinimo);
      }
    };
  }, []);

  if (!carregando) return null;

  return (
    <div className="carregando-global" aria-busy="true">
      <CarregandoLogo rotulo="Carregando página" tamanho={120} />
    </div>
  );
}
