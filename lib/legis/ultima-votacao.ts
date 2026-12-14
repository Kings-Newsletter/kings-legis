import "server-only";

import { CACHE, getJson, qs } from "./fontes/http";

/**
 * A votação nominal mais recente do plenário da Câmara, com o placar.
 *
 * A lista de votações traz o placar no texto da descrição
 * ("… Sim: 361; Não: 122; Abstenção: 2; Total: 485."); o detalhe traz a proposição.
 * Só entram votações sobre projetos acompanhados (PL, PEC, PLP, MPV…), não requerimentos.
 */

const API = "https://dadosabertos.camara.leg.br/api/v2";
const TIPOS = new Set(["PL", "PLP", "PEC", "MPV", "PDL", "PLV", "PLN"]);

export interface UltimaVotacao {
  id: string;
  data: string;
  aprovada: boolean;
  sim: number;
  nao: number;
  abstencao: number;
  total: number;
  /** O que foi votado, como a Câmara escreve (ex.: "Aprovado o Substitutivo ao Projeto de Lei nº 6.155…"). */
  descricao: string;
  proposicao: { id: number; sigla: string; ementa: string; href: string };
}

interface Resumo {
  id: string;
  uri: string;
  dataHoraRegistro: string;
  siglaOrgao?: string;
  descricao?: string;
  aprovacao?: number | null;
}

interface Detalhe {
  proposicoesAfetadas?: { id: number; siglaTipo: string; numero: number; ano: number; ementa: string }[];
}

const numero = (texto: string, rotulo: string) => {
  const m = texto.match(new RegExp(`${rotulo}:?\\s*(\\d+)`, "i"));
  return m ? Number(m[1]) : 0;
};

export async function ultimaVotacaoCamara(): Promise<UltimaVotacao | null> {
  const fim = new Date();
  const inicio = new Date(fim.getTime() - 45 * 24 * 60 * 60 * 1000);
  const dia = (d: Date) => d.toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
  const { dados } = await getJson<{ dados: Resumo[] }>(
    `${API}/votacoes?${qs({ dataInicio: dia(inicio), dataFim: dia(fim), ordem: "DESC", ordenarPor: "dataHoraRegistro", itens: 200 })}`,
    CACHE.lista,
  );
  const nominais = dados.dados.filter((v) => v.siglaOrgao === "PLEN" && /Sim:?\s*\d/i.test(v.descricao ?? ""));

  for (const v of nominais.slice(0, 12)) {
    const { dados: det } = await getJson<{ dados: Detalhe }>(v.uri, CACHE.detalhe).catch(() => ({ dados: { dados: {} as Detalhe } }));
    const p = det.dados.proposicoesAfetadas?.find((x) => TIPOS.has(x.siglaTipo));
    if (!p) continue;
    const texto = v.descricao ?? "";
    const sim = numero(texto, "Sim");
    const nao = numero(texto, "Não");
    const abstencao = numero(texto, "Abstenç(?:ão|ões)");
    return {
      id: v.id,
      data: v.dataHoraRegistro,
      aprovada: v.aprovacao === 1 || /^aprovad/i.test(texto),
      sim,
      nao,
      abstencao,
      total: numero(texto, "Total") || sim + nao + abstencao,
      descricao: texto.replace(/\s*Sim:?\s*\d.*$/i, "").trim(),
      proposicao: {
        id: p.id,
        sigla: `${p.siglaTipo} ${p.numero}/${p.ano}`,
        ementa: p.ementa,
        href: `/legis/proposicoes/camara-${p.id}`,
      },
    };
  }
  return null;
}

/** Verbos de ementa trocados pelo equivalente do dia a dia. */
const VERBOS: [RegExp, string][] = [
  [/^Institui/i, "Cria"],
  [/^Dispõe sobre (os?|as?)\s/i, "Trata d$1 "],
  [/^Dispõe sobre/i, "Trata de"],
  [/^Altera/i, "Muda"],
  [/^Acrescenta/i, "Inclui"],
  [/^Revoga/i, "Acaba com"],
  [/^Estabelece/i, "Define"],
];

/**
 * A ementa em uma frase curta, para título: verbo do dia a dia, até a primeira vírgula
 * e no máximo ~`limite` caracteres. Se a ementa dá um nome curto entre parênteses
 * (ex.: "CIDE-Digital"), ele entra no fim.
 */
export function ementaCurta(ementa: string, limite = 90) {
  const nome = ementa.match(/\(([A-ZÀ-Ú][\wÀ-ú-]{2,})\)/)?.[1];
  // Vírgulas dentro de listas de artigos ("arts. 37, 40 e 201") não encerram a frase.
  const partes = ementa.split(/[;:]|,(?!\s*(?:\d|e\s+\d))/).map((p) => p.trim());
  let texto = partes[0]!;
  // "Altera os arts. 37, 40 e 201 da Constituição" vira "Altera a Constituição"; os números
  // não dizem nada no título, o que diz é a finalidade, que vem logo depois ("para …").
  const semArtigos = texto.replace(/\s+(?:o|os)\s+arts?\.\s*[\dºo°\-A-Z\s,e]*?\s+(d[aoe]s?)\s+/, (_t, de: string) => ` ${de.replace(/^d/, "")} `);
  if (semArtigos !== texto) {
    texto = semArtigos;
    const finalidade = partes.slice(1, 4).find((p) => /^para\s/i.test(p));
    if (finalidade) texto = `${texto} ${finalidade}`.replace(/\.$/, "");
  }
  for (const [de, para] of VERBOS) texto = texto.replace(de, para);
  if (texto.length > limite) texto = `${texto.slice(0, limite).replace(/\s+\S*$/, "").replace(/\s+(de|da|do|das|dos|e|a|o|por|para|em|no|na)$/i, "")}…`;
  return nome && !texto.includes(nome) ? `${texto} (${nome})` : texto;
}
