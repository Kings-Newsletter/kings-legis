import type { GrupoMunicipal, MunicipaisResponse } from "@/lib/municipais";
import { buscarMunicipais, FONTE_MUNICIPAL, UFS_MUNICIPAIS } from "@/lib/tse-municipal";

export const maxDuration = 300;

/**
 * Todos os prefeitos, vices (grupo=prefeitura) ou vereadores (grupo=vereadores)
 * eleitos em 2024 numa UF. "BR" junta o país inteiro.
 * Uso: /legis/api/municipais/MG?grupo=vereadores
 */
export async function GET(req: Request, { params }: { params: Promise<{ uf: string }> }) {
  const uf = (await params).uf.toUpperCase();
  const grupo = new URL(req.url).searchParams.get("grupo") as GrupoMunicipal | null;
  if (grupo !== "prefeitura" && grupo !== "vereadores") {
    return Response.json({ erro: "Informe grupo=prefeitura ou grupo=vereadores." }, { status: 400 });
  }
  if (!(UFS_MUNICIPAIS.includes(uf) || uf === "BR")) {
    return Response.json(
      { erro: "UF inválida. O DF não tem municípios." },
      { status: 400 },
    );
  }
  try {
    const corpo: MunicipaisResponse = {
      uf,
      grupo,
      eleicao: 2024,
      linhas: await buscarMunicipais(uf, grupo),
      fonte: FONTE_MUNICIPAL,
    };
    return Response.json(corpo, {
      headers: { "Cache-Control": "public, s-maxage=604800, stale-while-revalidate=2592000" },
    });
  } catch (erro) {
    console.error(`[municipais] Falha ao carregar ${grupo} de ${uf}.`, erro);
    return Response.json({ erro: "Não foi possível consultar o TSE agora.", detalhe: String(erro) }, { status: 502 });
  }
}
