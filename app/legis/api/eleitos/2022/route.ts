import { buscarEleitos2022 } from "@/lib/tse-snapshot";

export async function GET() {
  try {
    const pessoas = await buscarEleitos2022();
    return Response.json(
      {
        eleicao: 2022,
        inicioMandato: 2023,
        pessoas,
        fonte: "https://dadosabertos.tse.jus.br/dataset/candidatos-2022",
      },
      { headers: { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=2592000" } },
    );
  } catch (erro) {
    console.error("[eleitos-2022] Falha ao carregar o snapshot do TSE.", erro);
    return Response.json(
      { erro: "Não foi possível consultar os eleitos de 2022 no TSE.", detalhe: String(erro) },
      { status: 502 },
    );
  }
}
