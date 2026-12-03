import { buscarWikipedia, partidoDoSlug } from "@/lib/partido-dados";

/**
 * Ficha e história do partido na Wikipédia. A página do partido usa esta rota no navegador
 * quando a Wikipédia não respondeu na hora de gerar a página (limite de requisições).
 */
export async function GET(_req: Request, { params }: { params: Promise<{ sigla: string }> }) {
  const partido = partidoDoSlug((await params).sigla);
  if (!partido) return Response.json({ erro: "Partido não encontrado." }, { status: 404 });
  try {
    const ficha = await buscarWikipedia(partido);
    if (!ficha) return Response.json({ erro: "Artigo não encontrado na Wikipédia." }, { status: 404 });
    return Response.json(ficha, {
      headers: { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800" },
    });
  } catch (erro) {
    console.error("[partido] Wikipédia indisponível", partido.sigla, erro);
    return Response.json({ erro: "A Wikipédia não respondeu agora." }, { status: 502 });
  }
}
