import type { Metadata } from "next";

import { RankingPoliticos } from "@/components/representantes/ranking-politicos";
import { absoluteUrl } from "@/lib/site";

export const metadata: Metadata = {
  title: "Ranking dos políticos",
  description:
    "Consulte o ranking publicado pelo Ranking dos Políticos, com filtros por cargo, estado, partido e período.",
  alternates: { canonical: absoluteUrl("/legis/ranking") },
};

export default function Ranking() {
  return (
    <div className="container pagina pagina-ranking">
      <span className="eyebrow">King&apos;s Legis</span>
      <h1>Ranking dos políticos</h1>
      <p className="lead">
        Consulte as notas publicadas pelo Ranking dos Políticos para deputados federais e senadores. As notas pertencem
        à entidade independente e não são calculadas pelo King&apos;s Legis.
      </p>
      <RankingPoliticos />
    </div>
  );
}
