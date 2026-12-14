import "server-only";

/**
 * Leis que uma proposição muda, tiradas da ementa ("Altera a Lei nº 8.080, de 19 de
 * setembro de 1990"). O nome popular e a ementa de cada lei vêm da API de legislação do
 * Senado; o link aponta para o LexML, que reúne o texto e as versões da norma.
 * A busca do LexML pede verificação anti-robô para acessos automáticos, por isso os
 * dados não vêm dela: o link abre normalmente no navegador de quem lê.
 */

export interface LeiCitada {
  /** "Lei nº 8.080/1990" */
  rotulo: string;
  /** "Lei Orgânica da Saúde", quando a norma tem apelido. */
  apelido: string | null;
  ementa: string | null;
  href: string;
}

type Tipo = "lei" | "lei.complementar" | "decreto.lei";

interface Referencia {
  tipo: Tipo;
  numero: string;
  data: string; // AAAA-MM-DD
}

const MESES: Record<string, string> = {
  janeiro: "01", fevereiro: "02", marco: "03", abril: "04", maio: "05", junho: "06",
  julho: "07", agosto: "08", setembro: "09", outubro: "10", novembro: "11", dezembro: "12",
};

const TIPO_SENADO: Record<Tipo, string> = { lei: "LEI", "lei.complementar": "LCP", "decreto.lei": "DEL" };
const NOME_TIPO: Record<Tipo, string> = { lei: "Lei", "lei.complementar": "Lei Complementar", "decreto.lei": "Decreto-Lei" };

const semAcento = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Encontra as leis citadas na ementa, na ordem em que aparecem e sem repetir. */
export function referenciasNaEmenta(ementa: string): { constituicao: boolean; leis: Referencia[] } {
  const texto = ementa.replace(/\s+/g, " ");
  const leis: Referencia[] = [];
  const vistos = new Set<string>();
  const inicio = /(Leis? Complementar(?:es)?|Decretos?-Leis?|Leis?)\s+n[ºo°.]*s?\s*/gi;
  const item = /([\d.]+),?\s+de\s+(\d{1,2})[ºo°]?\s+de\s+([A-Za-zçÇ]+)\s+de\s+(\d{4})(?:\s*\([^)]*\))?/y;
  const separador = /\s*(?:,\s*e|,|e)\s+/y;
  let m: RegExpExecArray | null;
  while ((m = inicio.exec(texto))) {
    const palavra = semAcento(m[1]!);
    const tipo: Tipo = palavra.startsWith("decreto") ? "decreto.lei" : palavra.includes("complementar") ? "lei.complementar" : "lei";
    let pos = inicio.lastIndex;
    for (;;) {
      item.lastIndex = pos;
      const i = item.exec(texto);
      if (!i) break;
      const mes = MESES[semAcento(i[3]!)];
      if (mes) {
        const ref = { tipo, numero: i[1]!.replace(/\./g, ""), data: `${i[4]}-${mes}-${i[2]!.padStart(2, "0")}` };
        const chave = `${ref.tipo}:${ref.numero}:${ref.data}`;
        if (!vistos.has(chave)) {
          vistos.add(chave);
          leis.push(ref);
        }
      }
      pos = item.lastIndex;
      separador.lastIndex = pos;
      if (!separador.exec(texto)) break;
      pos = separador.lastIndex;
    }
    inicio.lastIndex = Math.max(inicio.lastIndex, pos);
  }
  const constituicao = /Constitui[çc][ãa]o Federal|d[ao] Constitui[çc][ãa]o\b|Emenda Constitucional|Ato das Disposi[çc][õo]es Constitucionais/i.test(texto);
  return { constituicao, leis };
}

const lexml = (urn: string) => `https://www.lexml.gov.br/urn/${urn}`;

async function dadosNoSenado(ref: Referencia): Promise<{ apelido: string | null; ementa: string | null }> {
  const ano = ref.data.slice(0, 4);
  const url = `https://legis.senado.leg.br/dadosabertos/legislacao/lista?tipo=${TIPO_SENADO[ref.tipo]}&numero=${ref.numero}&ano=${ano}`;
  try {
    const r = await fetch(url, {
      headers: { Accept: "application/json" },
      cacheTtl: 60 * 60 * 24 * 30,
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) return { apelido: null, ementa: null };
    const j = (await r.json()) as { ListaDocumento?: { documentos?: { documento?: unknown } } };
    const docs = ([] as { norma?: string; ementa?: string; apelido?: string }[]).concat(
      (j.ListaDocumento?.documentos?.documento as never) ?? [],
    );
    const doc = docs.find((d) => d.norma?.endsWith(ref.data)) ?? docs[0];
    if (!doc) return { apelido: null, ementa: null };
    // "LEI-8080-1990-09-19 , Lei Orgânica da Saúde (1990)": fica só o nome, sem o código nem o ano.
    // Com vários apelidos ("…(CPDC) , Código de Defesa do Consumidor (CDC)"), o último é o mais usado.
    const apelido =
      doc.apelido
        ?.split(/\s+,\s+/)
        .slice(1)
        .at(-1)
        ?.replace(/\s*\(\d{4}\)/g, "")
        .trim() || null;
    return { apelido, ementa: doc.ementa?.trim() || null };
  } catch {
    return { apelido: null, ementa: null };
  }
}

export async function leisCitadas(ementa: string): Promise<LeiCitada[]> {
  const { constituicao, leis } = referenciasNaEmenta(ementa);
  const saida: LeiCitada[] = [];
  if (constituicao) {
    saida.push({
      rotulo: "Constituição Federal de 1988",
      apelido: null,
      ementa: null,
      href: lexml("urn:lex:br:federal:constituicao:1988-10-05;1988"),
    });
  }
  const dados = await Promise.all(leis.slice(0, 8).map(dadosNoSenado));
  leis.slice(0, 8).forEach((ref, i) => {
    const numero = Number(ref.numero).toLocaleString("pt-BR");
    saida.push({
      rotulo: `${NOME_TIPO[ref.tipo]} nº ${numero}/${ref.data.slice(0, 4)}`,
      apelido: dados[i]!.apelido,
      ementa: dados[i]!.ementa,
      href: lexml(`urn:lex:br:federal:${ref.tipo}:${ref.data};${ref.numero}`),
    });
  });
  return saida;
}
