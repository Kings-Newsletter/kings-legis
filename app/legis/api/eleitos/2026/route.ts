import { buscarEleitos2026 } from "@/lib/tse-snapshot";

export async function GET() {
  try {
    const pessoas = await buscarEleitos2026();
    return Response.json(
      {
        eleicao: 2026,
        inicioMandato: 2027,
        pessoas,
        fonte: "https://dadosabertos.tse.jus.br/dataset/candidatos-2026",
      },
      { headers: { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=2592000" } },
    );
  } catch (erro) {
    console.error("[eleitos-2026] Falha ao carregar o snapshot do TSE.", erro);
    return Response.json(
      { erro: "Não foi possível consultar os eleitos de 2026 no TSE.", detalhe: String(erro) },
      { status: 502 },
    );
  }
}
