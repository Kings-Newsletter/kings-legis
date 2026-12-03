import type { Metadata } from "next";
import Link from "next/link";

import { DiretorioRepresentantes } from "@/components/representantes/diretorio";
import { absoluteUrl } from "@/lib/site";

export const metadata: Metadata = {
  title: "Quem decide: representantes e eleitos",
  description:
    "Consulte representantes em exercício, eleitos em 2026, cargos municipais e fontes oficiais dos tribunais.",
  alternates: { canonical: absoluteUrl("/legis/representantes") },
};

export default function Representantes() {
  return (
    <div className="container pagina pagina-representantes">
      <span className="eyebrow">Quem decide</span>
      <h1>Representantes e eleitos</h1>
      <p className="lead">
        Consulte os representantes em exercício e as pessoas eleitas em 2026 para os próximos mandatos, por estado e
        cargo. Os resultados de 2024 seguem como referência para os mandatos municipais vigentes.
      </p>
      <p className="muted small">
        Procura uma avaliação de desempenho? Veja a{" "}
        <Link href="/legis/ranking">nota publicada pelo Ranking dos Políticos</Link>, entidade independente.
      </p>
      <DiretorioRepresentantes />
    </div>
  );
}
