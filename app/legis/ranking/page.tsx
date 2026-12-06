import type { Metadata } from "@/src/types/metadata";

import { RankingPoliticos } from "@/components/representantes/ranking-politicos";
import { absoluteUrl } from "@/lib/site";

export const metadata: Metadata = {
  title: "Avaliação externa: Ranking dos Políticos",
  description:
    "Consulte o ranking publicado pelo Ranking dos Políticos, com filtros por cargo, estado, partido e período.",
  alternates: { canonical: absoluteUrl("/legis/ranking") },
};

export default function Ranking() {
  return (
    <div className="container pagina pagina-ranking">
      <span className="eyebrow">Quem decide · Avaliação externa</span>
      <h1>Ranking dos Políticos</h1>
      <p className="lead">
        Consulte as notas publicadas pelo Ranking dos Políticos para deputados federais e senadores. As notas pertencem
        à entidade independente e não são calculadas pelo King&apos;s Legis.
      </p>
      <RankingPoliticos />
    </div>
  );
}
