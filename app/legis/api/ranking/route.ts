import { ESTADOS } from "@/lib/brasil";
import { consultarRankingOficial, VALIDADE_RANKING } from "@/lib/ranking";
import type { ComposicaoAno } from "@/lib/ranking-perfil";

const BASE_CATALOGO = "https://api.ranking.org.br/api/v1";
/** Cache no navegador e na Cloudflare; o do servidor segue validadeDoRanking. */
const CACHE_SEGUNDOS = 60 * 60 * 24;
const ANOS = new Set(["2023", "2024", "2025", "2026"]);
const CARGOS: Record<string, string> = {
  deputados: "1",
  senadores: "2",
};

type Recorte = "geral" | "casa" | "partido" | "estado" | "casa_estado";

interface OpcaoCatalogo {
  id: number;
  nome: string;
  sigla: string;
}

function registro(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === "object" && valor !== null;
}

function numeroOuIndefinido(valor: unknown) {
  return typeof valor === "number" && Number.isFinite(valor) ? valor : undefined;
}

/** Critérios do ano filtrado (ou do último com nota), no formato usado pelo perfil. */
function composicaoDoAno(composicao: unknown, ano: string): ComposicaoAno | undefined {
  if (!registro(composicao)) return undefined;
  // Com um ano filtrado, a API traz os critérios na raiz; no acumulado, uma lista por ano.
  const escolhido = Array.isArray(composicao.anos)
    ? (() => {
        const anos = composicao.anos.filter(registro).filter((a) => typeof a.pontuacao === "number");
        return (ano === "acumulado" ? undefined : anos.find((a) => String(a.ano) === ano)) ?? anos.at(-1);
      })()
    : registro(composicao.nota_base)
      ? { ...composicao, ano: Number(ano) }
      : undefined;
  if (!escolhido || typeof escolhido.ano !== "number" || !Number.isFinite(escolhido.ano)) return undefined;
  const base = registro(escolhido.nota_base) ? escolhido.nota_base : {};
  const bonus = registro(escolhido.bonus_penalidades) ? escolhido.bonus_penalidades : {};
  const n = (v: unknown) => numeroOuIndefinido(v) ?? null;
  return {
    ano: escolhido.ano,
    pontuacao: n(escolhido.pontuacao),
    votacoes: n(base.votacoes),
    gastos: n(base.gastos),
    presenca: n(base.presenca),
    privilegios: n(base.privilegios),
    processos: n(bonus.processos),
    producaoLegislativa: n(bonus.producao_legislativa),
    articulacaoLegislativa: n(bonus.articulacao_legislativa),
  };
}

function ehCatalogo(valor: unknown): valor is OpcaoCatalogo[] {
  return (
    Array.isArray(valor) &&
    valor.every(
      (item) =>
        registro(item) &&
        typeof item.id === "number" &&
        typeof item.nome === "string" &&
        typeof item.sigla === "string",
    )
  );
}

async function buscarCatalogo(tipo: "ufs" | "partidos") {
  const resposta = await fetch(`${BASE_CATALOGO}/${tipo}`, {
    headers: { Accept: "application/json" },
    cacheTtl: VALIDADE_RANKING,
  });
  if (!resposta.ok) throw new Error(`Catálogo ${tipo} respondeu ${resposta.status}.`);
  const json: unknown = await resposta.json();
  if (!registro(json) || !ehCatalogo(json.data)) throw new Error(`Resposta inválida do catálogo ${tipo}.`);
  return json.data;
}

export async function GET(req: Request) {
  const parametros = new URL(req.url).searchParams;
  const pagina = Number(parametros.get("pagina") ?? "1");
  const cargo = parametros.get("cargo") ?? "todos";
  const uf = parametros.get("uf") ?? "todos";
  const partido = parametros.get("partido") ?? "todos";
  const ano = parametros.get("ano") ?? "acumulado";
  const busca = parametros.get("busca")?.trim() ?? "";

  if (!Number.isInteger(pagina) || pagina < 1 || pagina > 500) {
    return Response.json({ erro: "Página inválida." }, { status: 400 });
  }
  if (cargo !== "todos" && !CARGOS[cargo]) {
    return Response.json({ erro: "Cargo inválido." }, { status: 400 });
  }
  if (uf !== "todos" && !ESTADOS.some((estado) => estado.uf === uf)) {
    return Response.json({ erro: "UF inválida." }, { status: 400 });
  }
  if (partido !== "todos" && !/^\d{1,5}$/.test(partido)) {
    return Response.json({ erro: "Partido inválido." }, { status: 400 });
  }
  if (ano !== "acumulado" && !ANOS.has(ano)) {
    return Response.json({ erro: "Ano inválido." }, { status: 400 });
  }
  if (busca.length > 100) return Response.json({ erro: "Busca muito longa." }, { status: 400 });

  try {
    const [ufs, partidos] = await Promise.all([buscarCatalogo("ufs"), buscarCatalogo("partidos")]);
    const ufSelecionada = ufs.find((item) => item.sigla === uf);
    if (uf !== "todos" && !ufSelecionada) throw new Error(`UF ${uf} não encontrada no catálogo do Ranking.`);
    if (partido !== "todos" && !partidos.some((item) => String(item.id) === partido)) {
      return Response.json({ erro: "Partido não encontrado no catálogo do Ranking." }, { status: 400 });
    }

    // A posição exibida é a do recorte filtrado (na Casa, no estado...), como no site oficial.
    const recorte: Recorte =
      cargo !== "todos" && uf !== "todos"
        ? "casa_estado"
        : cargo !== "todos"
          ? "casa"
          : uf !== "todos"
            ? "estado"
            : partido !== "todos"
              ? "partido"
              : "geral";

    const json = await consultarRankingOficial({
      pagina,
      porPagina: 24,
      ano: ano === "acumulado" ? undefined : ano,
      busca: busca || undefined,
      cargoId: CARGOS[cargo],
      estadoId: ufSelecionada?.id,
      partidoId: partido === "todos" ? undefined : partido,
    });

    return Response.json(
      {
        items: json.items.map((item) => {
          const composicao = item.composicao_pontuacao;
          return {
            id: item.id,
            nome: item.nome,
            cargo: item.cargo,
            partido: item.partido,
            situacao: item.situacao,
            uf: item.uf,
            slug: item.slug,
            foto: item.url_foto,
            pontuavel: item.pontuavel,
            pontuacao: composicao?.pontuacao ?? composicao?.total,
            posicao: numeroOuIndefinido(composicao?.[`ranking_${recorte}`]),
            variacao: numeroOuIndefinido(composicao?.[`ranking_${recorte}_variacao`]),
            criterios: item.pontuavel ? composicaoDoAno(composicao, ano) : undefined,
          };
        }),
        pagina,
        recorte,
        totalPaginas: json.totalPages,
        totalItens: json.totalItems,
        ultimaAtualizacaoFonte: json.lastSync,
        ufs: ufs.map(({ id, nome, sigla }) => ({ id, nome, sigla })),
        partidos: partidos.map(({ id, nome, sigla }) => ({ id, nome, sigla })),
        consultadoEm: new Date().toISOString(),
        fonte: "https://ranking.org.br/ranking/politicos/todos/acumulado/1",
        metodologia: "https://ranking.org.br/criterios-e-metodologia",
      },
      { headers: { "Cache-Control": `public, s-maxage=${CACHE_SEGUNDOS}, stale-while-revalidate=86400` } },
    );
  } catch (erro) {
    console.error("[ranking] Falha ao consultar os dados do Ranking dos Políticos.", erro);
    return Response.json({ erro: "Não foi possível carregar o ranking oficial agora." }, { status: 502 });
  }
}
