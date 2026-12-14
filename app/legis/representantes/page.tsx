import type { Metadata } from "@/src/types/metadata";
import Link from "@/src/compat/link";

import { QuemDecide } from "@/components/quem-decide/quem-decide";
import { buscarParlamentaresComData } from "@/lib/parlamentares";
import { absoluteUrl } from "@/lib/site";

export const metadata: Metadata = {
  title: "Quem decide: a teia do poder no Brasil",
  description:
    "Veja como presidente, Congresso, governadores, prefeitos e tribunais se ligam: quem elege, indica, fiscaliza e julga quem. Clique em um cargo para ver o que ele faz e quem o ocupa.",
  alternates: { canonical: absoluteUrl("/legis/representantes") },
};

export default async function Representantes() {
  const dados = await buscarParlamentaresComData().catch(() => ({ parlamentares: [], consultadoEm: new Date() }));
  return (
    <div className="container pagina pagina-representantes">
      <span className="eyebrow">Quem decide</span>
      <h1>A teia do poder</h1>
      <p className="lead">
        Cada fio liga quem elege, indica, fiscaliza ou julga quem. Clique em um cargo para entender o que ele faz, como
        faz e por que existe, e veja abaixo as pessoas que o ocupam hoje.
      </p>
      <QuemDecide parlamentaresInicial={dados.parlamentares} />
      <p className="muted small">
        Procura uma avaliação de desempenho? Veja a{" "}
        <Link href="/legis/ranking">nota publicada pelo Ranking dos Políticos</Link>, entidade independente.
      </p>
    </div>
  );
}
