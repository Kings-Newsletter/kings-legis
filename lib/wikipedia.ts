import "server-only";

import { absoluteUrl } from "./site";

const API_WIKIPEDIA = "https://pt.wikipedia.org/w/api.php";
/** A política da Wikimedia pede um User-Agent que identifique o site. */
const AGENTE = `KingsLegis/1.0 (+${absoluteUrl("/legis")})`;

export async function wikipedia(params: Record<string, string>) {
  const url = `${API_WIKIPEDIA}?${new URLSearchParams({ format: "json", formatversion: "2", redirects: "1", maxlag: "5", ...params })}`;
  // A API limita rajadas: tenta de novo com espera crescente antes de desistir.
  for (let tentativa = 0; ; tentativa++) {
    const resposta = await fetch(url, { headers: { "User-Agent": AGENTE, "Api-User-Agent": AGENTE }, signal: AbortSignal.timeout(15000) });
    const texto = await resposta.text();
    const limitado = resposta.status === 429 || resposta.status === 503 || /too many requests/i.test(texto.slice(0, 200));
    if (limitado && tentativa < 3) {
      await new Promise((r) => setTimeout(r, 1500 * 2 ** tentativa));
      continue;
    }
    if (!resposta.ok || limitado) throw new Error(`Wikipédia respondeu ${resposta.status}.`);
    return JSON.parse(texto) as { query?: { pages?: Record<string, unknown>[] } };
  }
}

/** Trecho entre chaves balanceadas a partir de `inicio` (que aponta para "{{"). */
export function blocoTemplate(texto: string, inicio: number) {
  let nivel = 0;
  for (let i = inicio; i < texto.length - 1; i++) {
    if (texto[i] === "{" && texto[i + 1] === "{") {
      nivel++;
      i++;
    } else if (texto[i] === "}" && texto[i + 1] === "}") {
      nivel--;
      i++;
      if (nivel === 0) return texto.slice(inicio, i + 1);
    }
  }
  return texto.slice(inicio);
}

/** Separa "a|b=c|..." no nível de topo (ignora "|" dentro de {{ }} e [[ ]]). */
export function separarCampos(corpo: string) {
  const partes: string[] = [];
  let nivel = 0;
  let atual = "";
  for (let i = 0; i < corpo.length; i++) {
    const dois = corpo.slice(i, i + 2);
    if (dois === "{{" || dois === "[[") {
      nivel++;
      atual += dois;
      i++;
    } else if (dois === "}}" || dois === "]]") {
      nivel--;
      atual += dois;
      i++;
    } else if (corpo[i] === "|" && nivel === 0) {
      partes.push(atual);
      atual = "";
    } else atual += corpo[i];
  }
  partes.push(atual);
  return partes;
}

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

/** Wikitexto de um campo da infobox para texto simples. */
export function limparWiki(valor: string): string {
  let v = valor
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<ref[^>]*\/>/gi, "")
    .replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, "")
    .replace(/<br\s*\/?>/gi, ", ")
    .replace(/<[^>]+>/g, "");
  // Datas: {{dtlink|dd|mm|aaaa|...}}, {{dni|...}} etc.
  v = v.replace(/\{\{\s*(?:dtlink|dni|data de início|start date)[^}]*?\|\s*(?:lang=\w+\|\s*)?(\d{1,2})\|(\d{1,2})\|(\d{4})[^}]*\}\}/gi, (_, d, m, a) => `${Number(d)} de ${MESES[Number(m) - 1] ?? m} de ${a}`);
  // Números: {{formatnum:1665482}}, {{fmtn|...}}.
  v = v.replace(/\{\{\s*(?:formatnum|fmtn|formatar número)\s*[:|]\s*([\d.,]+)[^}]*\}\}/gi, (_, n: string) =>
    /^\d+$/.test(n) ? Number(n).toLocaleString("pt-BR") : n,
  );
  // Listas: {{ubl|a|b}}, {{lista minimizável|título|a|b}}, {{plainlist|* a * b}}
  for (let n = 0; n < 4; n++) {
    v = v.replace(/\{\{\s*(?:ubl|unbulleted list|lista minimizável|lista colapsável|collapsible list|hlist|flatlist|plainlist)\s*\|([^{}]*)\}\}/gi, (_, corpo: string) =>
      corpo
        .split("|")
        .map((x) => x.replace(/^\s*(?:class|title|titulo|título|style)\s*=.*$/i, "").replace(/^\s*\*\s*/gm, "").trim())
        .filter(Boolean)
        .join(", "),
    );
    v = v.replace(/\{\{[^{}]*\}\}/g, "");
  }
  v = v
    .replace(/\[\[(?:[^\]|]*\|)?([^\]]+)\]\]/g, "$1")
    .replace(/\[https?:\/\/\S+\s+([^\]]+)\]/g, "$1")
    .replace(/\[(https?:\/\/[^\s\]]+)\]/g, "$1")
    .replace(/'{2,}/g, "")
    .replace(/^\s*\*\s*/gm, "")
    .replace(/\s*\n\s*/g, ", ")
    .replace(/\s+/g, " ")
    .replace(/(,\s*)+/g, ", ")
    .replace(/^[,\s]+|[,\s]+$/g, "");
  // Rótulos internos de listas ("Facções:", "Histórico:") e parâmetros de estilo não são valores.
  return v
    .split(", ")
    .map((item) => item.replace(/^\*+\s*/, "").trim())
    .filter((item) => item && !/:\s*$/.test(item) && !/^(?:class|style|title)\s*=/i.test(item) && !/^(?:Histórico|Atualmente|Facções)$/i.test(item))
    .filter((item, i, todos) => todos.indexOf(item) === i)
    .join(", ");
}

