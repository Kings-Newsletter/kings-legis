import { buscarMunicipiosIbge, CODIGO_UF } from "@/lib/ibge";

export async function GET(_req: Request, { params }: { params: Promise<{ uf: string }> }) {
  const uf = (await params).uf.toUpperCase();
  if (!CODIGO_UF[uf]) return Response.json({ erro: "UF inválida." }, { status: 404 });
  try {
    const municipios = await buscarMunicipiosIbge(uf);
    return Response.json(
      { uf, municipios },
      { headers: { "Cache-Control": "public, s-maxage=2592000, stale-while-revalidate=2592000" } },
    );
  } catch (erro) {
    console.error(`[ibge-municipios] Falha ao carregar municípios de ${uf}.`, erro);
    return Response.json(
      { erro: "Não foi possível consultar os municípios no IBGE.", detalhe: String(erro) },
      { status: 502 },
    );
  }
}
