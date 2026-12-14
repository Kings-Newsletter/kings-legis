import type { Metadata } from "@/src/types/metadata";

import { RankingPoliticos, type RespostaRanking } from "@/components/representantes/ranking-politicos";
import { GET as getRanking } from "@/app/legis/api/ranking/route";
import { absoluteUrl } from "@/lib/site";

export const metadata: Metadata = {
  title: "Avaliação externa: Ranking dos Políticos",
  description:
    "Consulte o ranking publicado pelo Ranking dos Políticos, com filtros por cargo, estado, partido e período.",
  alternates: { canonical: absoluteUrl("/legis/ranking") },
};

export default async function Ranking({ searchParams }: { searchParams?: Promise<Record<string, string | string[] | undefined>> }) {
  const consulta = searchParams ? await searchParams : {};
  const valor = (nome: string, padrao: string) => typeof consulta[nome] === "string" ? consulta[nome] as string : padrao;
  const filtrosIniciais = {
    cargo: valor("cargo", "todos"),
    uf: valor("uf", "todos"),
    partido: valor("partido", "todos"),
    ano: valor("ano", "2026"),
    busca: valor("busca", ""),
  };
  const pagina = valor("pagina", "1");
  const parametros = new URLSearchParams({ ...filtrosIniciais, pagina });
  let respostaInicial: RespostaRanking | null = null;
  try {
    const resposta = await getRanking(new Request(`http://localhost/legis/api/ranking?${parametros}`));
    respostaInicial = resposta.ok ? await resposta.json() as RespostaRanking : null;
  } catch (erro) {
    console.error("[ranking] Não foi possível renderizar os dados iniciais.", erro);
  }
  return (
    <div className="container pagina pagina-ranking">
      <span className="eyebrow">Quem decide · Avaliação externa</span>
      <h1>Ranking dos Políticos</h1>
      <p className="lead">
        Consulte as notas publicadas pelo Ranking dos Políticos para deputados federais e senadores. As notas pertencem
        à entidade independente e não são calculadas pelo King&apos;s Legis.
      </p>
      <RankingPoliticos respostaInicial={respostaInicial} filtrosIniciais={filtrosIniciais} />
    </div>
  );
}
