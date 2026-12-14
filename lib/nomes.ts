/**
 * Comparação de nomes de pessoas entre fontes (Câmara, Senado, TSE, SAPL, folhas de pagamento).
 * Cada fonte grafa de um jeito: acento, caixa, "de/da/dos", letra dobrada, Z × S, um erro de
 * digitação. Primeiro tenta o igual; depois um parecido o bastante e sem empate, para não
 * trocar uma pessoa por um homônimo.
 */

const LIGACOES = new Set(["DE", "DA", "DO", "DAS", "DOS", "D", "E"]);

/** Sem acento, caixa ou pontuação. */
export function chaveNome(texto: string) {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, " ")
    .trim();
}

/** Mais solta: sem preposições, letras dobradas e grafias antigas igualadas (TH → T, Z → S, Y → I, PH → F). */
export function chaveSolta(texto: string) {
  return chaveNome(texto)
    .split(" ")
    .filter((p) => p && !LIGACOES.has(p))
    .join(" ")
    .replace(/PH/g, "F")
    .replace(/TH/g, "T")
    .replace(/Y/g, "I")
    .replace(/Z/g, "S")
    .replace(/W/g, "V")
    .replace(/([A-Z])\1+/g, "$1");
}

/** Distância de edição (Levenshtein). */
export function distancia(a: string, b: string) {
  const linha = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let anterior = linha[0]!;
    linha[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const guardado = linha[j]!;
      linha[j] = Math.min(linha[j]! + 1, linha[j - 1]! + 1, anterior + (a[i - 1] === b[j - 1] ? 0 : 1));
      anterior = guardado;
    }
  }
  return linha[b.length]!;
}

/**
 * Quão diferente é um nome do outro, de 0 (igual) para cima; `Infinity` quando não deve
 * casar. Aceita: uma letra trocada por palavra (até duas no nome), espaço a mais e nome abreviado
 * em que todas as palavras do mais curto (pelo menos duas) aparecem no mais longo, na ordem.
 */
export function diferencaNome(a: string, b: string): number {
  const x = chaveSolta(a);
  const y = chaveSolta(b);
  if (!x || !y) return Infinity;
  if (x === y) return 0;
  const px = x.split(" ");
  const py = y.split(" ");
  // Mesmas palavras com no máximo uma letra trocada em cada (só em palavras de 4+ letras),
  // até duas no nome todo quando ele é longo.
  if (px.length === py.length) {
    const limite = Math.min(x.length, y.length) >= 18 ? 2 : 1;
    let total = 0;
    for (let i = 0; i < px.length && total <= limite; i++) {
      const d = px[i] === py[i] ? 0 : Math.min(px[i]!.length, py[i]!.length) >= 4 ? distancia(px[i]!, py[i]!) : Infinity;
      total += d > 1 ? Infinity : d;
    }
    if (total <= limite) return total;
  }
  // Espaço sobrando ou faltando ("DASILVA" × "DA SILVA").
  if (x.replace(/ /g, "") === y.replace(/ /g, "")) return 1;
  const [curto, longo] = x.split(" ").length <= y.split(" ").length ? [x.split(" "), y.split(" ")] : [y.split(" "), x.split(" ")];
  if (curto.length >= 2 && curto[0] === longo[0]) {
    let k = 0;
    for (const p of longo) if (k < curto.length && (p === curto[k] || distancia(p, curto[k]!) <= (p.length >= 6 ? 1 : 0))) k++;
    if (k === curto.length) return 3 + (longo.length - curto.length);
  }
  return Infinity;
}

/**
 * O item da lista cujo nome corresponde a `nome`: o igual, senão o mais parecido, desde que
 * seja único nessa distância (um empate entre dois candidatos não escolhe ninguém).
 */
export function acharPorNome<T>(lista: readonly T[], nome: string, nomeDe: (item: T) => string | readonly string[]): T | null {
  let melhor: T | null = null;
  let melhorD = Infinity;
  let empate = false;
  for (const item of lista) {
    const nomes = nomeDe(item);
    const d = Math.min(...(typeof nomes === "string" ? [nomes] : nomes).map((n) => diferencaNome(nome, n)));
    if (d < melhorD) {
      melhor = item;
      melhorD = d;
      empate = false;
    } else if (d === melhorD && d !== Infinity) {
      empate = true;
    }
  }
  if (melhorD === 0) return melhor;
  return melhorD === Infinity || empate ? null : melhor;
}
