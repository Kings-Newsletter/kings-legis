import { UFS } from "@/lib/tse";
import { buscarEleitos2022 } from "@/lib/tse-snapshot";

/**
 * Governador(a) e vice originalmente eleitos em 2022 para o mandato vigente
 * em 2026. A rota não inclui substituições posteriores.
 * O snapshot do TSE é cacheado no servidor e a CDN o retém por 7 dias.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ uf: string }> }) {
  const uf = (await params).uf.toUpperCase();
  if (!UFS.includes(uf)) return Response.json({ erro: "UF inválida." }, { status: 404 });
  try {
    const pessoas = (await buscarEleitos2022()).filter(
      (pessoa) =>
        pessoa.uf === uf && (pessoa.cargo === "Governador(a)" || pessoa.cargo === "Vice-governador(a)"),
    );
    return Response.json(
      { uf, eleicao: 2022, pessoas },
      { headers: { "Cache-Control": "public, s-maxage=604800, stale-while-revalidate=2592000" } },
    );
  } catch (erro) {
    return Response.json({ erro: "Não foi possível consultar o TSE agora.", detalhe: String(erro) }, { status: 502 });
  }
}
