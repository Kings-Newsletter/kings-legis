import { listarMinistros } from "@/lib/ministros";

export const maxDuration = 60;

export async function GET() {
  try {
    const lista = await listarMinistros();
    return Response.json(lista, {
      headers: { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800" },
    });
  } catch (erro) {
    console.error("[ministros] Falha ao montar a lista de ministros.", erro);
    return Response.json({ erro: "Não foi possível consultar os tribunais superiores agora." }, { status: 502 });
  }
}
