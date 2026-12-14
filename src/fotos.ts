import type { Request, Response } from "express";
import { arquivoDe, gravarDisco, lerDisco, vencido, type EntradaDisco } from "./compat/cache-disco";

/**
 * GET /fotos/:codigo — foto oficial servida pelo próprio site.
 * Baixada da fonte na primeira vez e guardada em .cache/fotos; depois sai do disco.
 * Passados 30 dias, continua saindo do disco enquanto uma cópia nova é buscada.
 */

const TRINTA_DIAS = 30 * 24 * 60 * 60 * 1000;
const HOSTS = /(^|\.)(leg\.br|jus\.br|gov\.br|wikimedia\.org|wikipedia\.org|rankingdospoliticos\.org\.br)$/i;

interface Foto {
  tipo: string;
  corpo: string;
}

const emAndamento = new Map<string, Promise<EntradaDisco<Foto> | null>>();

function decodificar(codigo: string): URL | null {
  try {
    const url = new URL(Buffer.from(codigo, "base64url").toString("utf8"));
    return url.protocol === "https:" && HOSTS.test(url.hostname) ? url : null;
  } catch {
    return null;
  }
}

function baixar(url: URL, arquivo: string) {
  const chave = url.href;
  let pedido = emAndamento.get(chave);
  if (pedido) return pedido;
  pedido = fetch(url, { headers: { Accept: "image/*" }, signal: AbortSignal.timeout(20000) })
    .then(async (r) => {
      const tipo = r.headers.get("content-type") ?? "";
      if (!r.ok || !tipo.startsWith("image/")) return null;
      const entrada: EntradaDisco<Foto> = {
        salvoEm: Date.now(),
        validoAte: Date.now() + TRINTA_DIAS,
        valor: { tipo, corpo: Buffer.from(await r.arrayBuffer()).toString("base64") },
      };
      await gravarDisco(arquivo, entrada);
      return entrada;
    })
    .catch(() => null)
    .finally(() => emAndamento.delete(chave));
  emAndamento.set(chave, pedido);
  return pedido;
}

export async function servirFoto(req: Request, res: Response) {
  const url = decodificar(String(req.params.codigo ?? ""));
  if (!url) return res.sendStatus(404);
  const arquivo = arquivoDe("fotos", url.href);
  let entrada = lerDisco<Foto>(arquivo);
  if (entrada && vencido(entrada)) void baixar(url, arquivo);
  if (!entrada) entrada = await baixar(url, arquivo);
  if (!entrada) {
    // Sem foto na fonte: o navegador tenta de novo só depois de um tempo.
    res.setHeader("Cache-Control", "public, max-age=3600");
    return res.sendStatus(404);
  }
  res.setHeader("Content-Type", entrada.valor.tipo);
  res.setHeader("Cache-Control", "public, max-age=604800, stale-while-revalidate=2592000");
  return res.send(Buffer.from(entrada.valor.corpo, "base64"));
}
