/**
 * Quadro "Entenda a proposta" das páginas de matéria do Senado.
 *
 * O Senado publica, para parte dos projetos, uma explicação em linguagem simples
 * ("O que é", "O que diz o autor"…), gerada por IA e revisada pela equipe do
 * Senado. Ela não sai na API de dados abertos, só no HTML da página da matéria,
 * por isso é lida de lá.
 */

export interface SecaoExplicacao {
  titulo: string;
  texto: string;
}

export interface ExplicacaoSenado {
  secoes: SecaoExplicacao[];
  /** Nota do próprio Senado sobre como o texto foi feito. */
  nota: string | null;
}

export const urlMateriaSenado = (codigo: string) => `https://www25.senado.leg.br/web/atividade/materias/-/materia/${codigo}`;

/** Código da matéria a partir do link da página do Senado, ou null. */
export function codigoMateriaSenado(url: string | null | undefined): string | null {
  return url?.match(/senado\.leg\.br\/web\/atividade\/materias\/-\/materia\/(\d+)/)?.[1] ?? null;
}

const ENTIDADES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

function textoPuro(html: string) {
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&(#x?[0-9a-f]+|\w+);/gi, (inteira, nome: string) => {
      if (nome[0] === "#") {
        const n = nome[1]?.toLowerCase() === "x" ? parseInt(nome.slice(2), 16) : parseInt(nome.slice(1), 10);
        return Number.isFinite(n) ? String.fromCodePoint(n) : inteira;
      }
      return ENTIDADES[nome.toLowerCase()] ?? inteira;
    })
    .split("\n")
    .map((linha) => linha.replace(/[ \t]+/g, " ").trim())
    .filter(Boolean)
    .join("\n");
}

/** Lê o quadro do HTML da página da matéria. Null quando a página não tem o quadro. */
export function lerExplicacaoSenado(html: string): ExplicacaoSenado | null {
  const inicio = html.indexOf('id="conteudo-ia"');
  if (inicio < 0) return null;
  const fim = html.indexOf("sf-quadro-ia--nota-rodape--container-texto", inicio);
  const bloco = html.slice(inicio, fim > 0 ? fim + 600 : inicio + 20000);

  const secoes: SecaoExplicacao[] = [];
  const padrao =
    /sf-quadro-ia--titulo-texto">([\s\S]*?)<\/div>\s*<div class="sf-quadro-ia--texto">([\s\S]*?)<\/div>\s*<\/div>/g;
  for (const [, titulo, texto] of bloco.matchAll(padrao)) {
    const t = textoPuro(titulo ?? "");
    const x = textoPuro(texto ?? "");
    if (t && x) secoes.push({ titulo: t, texto: x });
  }
  if (!secoes.length) return null;

  const nota = bloco.match(/nota-rodape--container-texto">([\s\S]*?)<\/div>/)?.[1];
  return { secoes, nota: nota ? textoPuro(nota) || null : null };
}
