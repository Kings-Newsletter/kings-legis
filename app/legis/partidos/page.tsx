import type { Metadata } from "@/src/types/metadata";

import { PaginaPartidos } from "@/components/partidos/pagina-partidos";
import { buscarParlamentaresComData } from "@/lib/parlamentares";
import { ESTADOS } from "@/lib/brasil";
import { absoluteUrl } from "@/lib/site";

export const metadata: Metadata = {
  title: "Partidos no Congresso",
  description:
    "Como a Câmara e o Senado se dividem entre os partidos, com cada deputado e senador na sua cadeira e a bancada de cada partido por estado.",
  alternates: { canonical: absoluteUrl("/legis/partidos") },
};

export default async function Partidos({ searchParams }: { searchParams?: Promise<Record<string, string | string[] | undefined>> }) {
  const parametros = searchParams ? await searchParams : {};
  const ufParametro = typeof parametros.uf === "string" ? parametros.uf.toUpperCase() : "";
  const ufInicial = ESTADOS.some((estado) => estado.uf === ufParametro) ? ufParametro : "";
  const dados = await buscarParlamentaresComData().catch(() => ({ parlamentares: [], consultadoEm: new Date() }));
  return (
    <div className="container pagina pagina-partidos">
      <span className="eyebrow">King&apos;s Legis</span>
      <h1>Partidos no Congresso</h1>
      <p className="lead">
        Como a Câmara e o Senado se dividem entre os partidos hoje, da esquerda para a direita. Cada bolinha é a cadeira
        de um deputado ou senador: passe o mouse para ver quem está nela, toque em esquerda, centro, direita ou num
        partido para ver só aquelas cadeiras, ou escolha um estado.
      </p>
      <PaginaPartidos pessoasIniciais={dados.parlamentares} ufInicial={ufInicial} />
    </div>
  );
}
