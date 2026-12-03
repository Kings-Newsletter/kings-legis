import { buscarDeputadosEstaduais, UFS } from "@/lib/deputados-estaduais";

/**
 * Lista original de deputados estaduais/distritais eleitos em 2022, para o
 * mandato vigente em 2026.
 * O snapshot do TSE é cacheado no servidor e a CDN o retém por 7 dias.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ uf: string }> }) {
  const { uf: bruto } = await params;
  const uf = bruto.toUpperCase();
  if (!UFS.includes(uf)) {
    return Response.json({ erro: "UF inválida." }, { status: 404 });
  }
  try {
    const deputados = await buscarDeputadosEstaduais(uf);
    return Response.json(
      { uf, eleicao: 2022, deputados },
      { headers: { "Cache-Control": "public, s-maxage=604800, stale-while-revalidate=2592000" } },
    );
  } catch (erro) {
    return Response.json({ erro: "Não foi possível consultar o TSE agora.", detalhe: String(erro) }, { status: 502 });
  }
}
