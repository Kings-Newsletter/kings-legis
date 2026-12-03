"use client";

import { useEffect, useState } from "react";

import type { FichaWikipedia } from "@/lib/partido-dados";

import { SobrePartido } from "./sobre-partido";

/** Usado quando a Wikipédia não respondeu ao gerar a página: tenta de novo no navegador. */
export function SobrePartidoCliente({ slug, sigla, urlArtigo }: { slug: string; sigla: string; urlArtigo: string }) {
  const [wiki, setWiki] = useState<FichaWikipedia | null>(null);
  const [falhou, setFalhou] = useState(false);

  useEffect(() => {
    let ativo = true;
    fetch(`/legis/api/partidos/${slug}/wikipedia`)
      .then(async (res) => {
        if (!res.ok) throw new Error(String(res.status));
        const dados = (await res.json()) as FichaWikipedia;
        if (ativo) setWiki(dados);
      })
      .catch(() => {
        if (ativo) setFalhou(true);
      });
    return () => {
      ativo = false;
    };
  }, [slug]);

  if (wiki) return <SobrePartido wiki={wiki} />;
  if (falhou) {
    return (
      <p className="muted">
        Não foi possível carregar a história do {sigla} agora. Consulte o{" "}
        <a href={urlArtigo} target="_blank" rel="noopener noreferrer">
          artigo na Wikipédia ↗
        </a>
        .
      </p>
    );
  }
  return (
    <p className="muted" role="status">
      Carregando história e direção do {sigla}…
    </p>
  );
}
