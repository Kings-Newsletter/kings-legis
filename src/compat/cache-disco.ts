import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Cache em disco (JSON) para os dados das fontes oficiais.
 *
 * Cada entrada guarda quando foi salva e até quando vale. A leitura é sempre do
 * arquivo; quando ele vence, quem chamou recebe o dado salvo na hora e uma busca
 * nova roda em segundo plano, que só troca o arquivo se der certo. Assim o site
 * não fica esperando a Câmara, o Senado ou o TSE responder, nem perde os dados
 * num reinício ou deploy.
 *
 * Pasta: KINGS_CACHE_DIR, ou ".cache" na raiz do projeto.
 */

/** Sobe a partir deste arquivo até achar o package.json (no build ele fica em dist/server/chunks). */
function raizDoProjeto() {
  let atual = path.dirname(fileURLToPath(import.meta.url));
  for (let i = 0; i < 6; i++) {
    if (existsSync(path.join(atual, "package.json"))) return atual;
    atual = path.dirname(atual);
  }
  return process.cwd();
}
const raiz = raizDoProjeto();
export const PASTA_CACHE = path.resolve(process.env.KINGS_CACHE_DIR || path.join(raiz, ".cache"));

export interface EntradaDisco<T> {
  /** Quando o dado foi buscado na fonte (ms). */
  salvoEm: number;
  /** Até quando o dado é considerado novo (ms). Infinity vira null no JSON. */
  validoAte: number | null;
  valor: T;
}

const criadas = new Set<string>();
function pasta(nome: string) {
  const caminho = path.join(PASTA_CACHE, nome);
  if (!criadas.has(caminho)) {
    mkdirSync(caminho, { recursive: true });
    criadas.add(caminho);
  }
  return caminho;
}

export function arquivoDe(grupo: string, chave: string, extensao = "json") {
  const hash = createHash("sha1").update(chave).digest("hex");
  return path.join(pasta(path.join(grupo, hash.slice(0, 2))), `${hash}.${extensao}`);
}

/** Date vira {"$data": iso} para voltar como Date na leitura. */
function substituir(this: Record<string, unknown>, chave: string, valor: unknown) {
  const original = this[chave];
  return original instanceof Date ? { $data: original.toISOString() } : valor;
}

function reviver(_chave: string, valor: unknown) {
  if (valor && typeof valor === "object" && !Array.isArray(valor)) {
    const objeto = valor as Record<string, unknown>;
    if (typeof objeto.$data === "string" && Object.keys(objeto).length === 1) return new Date(objeto.$data);
  }
  return valor;
}

/** Só grava valores que voltam iguais do JSON (sem Map, Set, funções ou classes). */
export function cabeEmJson(valor: unknown, profundidade = 0): boolean {
  if (profundidade > 40) return false;
  if (valor === null || valor === undefined) return true;
  const tipo = typeof valor;
  if (tipo === "string" || tipo === "number" || tipo === "boolean") return true;
  if (tipo !== "object") return false;
  if (valor instanceof Date) return true;
  if (Array.isArray(valor)) return valor.every((item) => cabeEmJson(item, profundidade + 1));
  const prototipo = Object.getPrototypeOf(valor);
  if (prototipo !== Object.prototype && prototipo !== null) return false;
  return Object.values(valor as Record<string, unknown>).every((item) => cabeEmJson(item, profundidade + 1));
}

export function lerDisco<T>(arquivo: string): EntradaDisco<T> | null {
  try {
    return JSON.parse(readFileSync(arquivo, "utf8"), reviver) as EntradaDisco<T>;
  } catch {
    return null;
  }
}

/** Grava num arquivo temporário e renomeia: quem lê nunca pega um JSON pela metade. */
export async function gravarDisco<T>(arquivo: string, entrada: EntradaDisco<T>) {
  try {
    const temporario = `${arquivo}.${process.pid}.${Date.now()}.tmp`;
    await writeFile(temporario, JSON.stringify(entrada, substituir), "utf8");
    await rename(temporario, arquivo);
  } catch (erro) {
    console.error("[cache] Não foi possível gravar o cache em disco.", erro);
  }
}

export const vencido = (entrada: EntradaDisco<unknown>) => entrada.validoAte !== null && entrada.validoAte <= Date.now();
