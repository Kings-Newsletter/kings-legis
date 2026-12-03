import { buscarDeputadosEstaduaisEleitos2026, UFS } from "@/lib/deputados-estaduais";

/**
 * Deputados estaduais/distritais eleitos em 2026 em todas as UFs.
 * A lista é cacheada por uma semana, como as rotas individuais por UF.
 */
export async function GET() {
  try {
    const listas = await Promise.all(
      UFS.map(async (uf) => [uf, await buscarDeputadosEstaduaisEleitos2026(uf)] as const),
    );
    const deputadosPorUf = Object.fromEntries(listas);
    return Response.json(
      { eleicao: 2026, deputadosPorUf, falhas: [] },
      { headers: { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=2592000" } },
    );
  } catch (erro) {
    console.error("[deputados-estaduais] Falha ao carregar o snapshot do TSE.", erro);
    return Response.json(
      { erro: "Não foi possível consultar os eleitos estaduais de 2026 no TSE.", detalhe: String(erro) },
      { status: 502 },
    );
  }
}
