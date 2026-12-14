import type { Request, Response } from "express";

import { lerExplicacaoSenado, urlMateriaSenado, type ExplicacaoSenado } from "../lib/explicacao-senado";
import { arquivoDe, gravarDisco, lerDisco, vencido, type EntradaDisco } from "./compat/cache-disco";

/**
 * GET /api/senado/explicacao/:codigo — quadro "Entenda a proposta" de uma matéria
 * do Senado, lido da página dela e guardado em .cache/explicacao-senado.
 * Com explicação, vale 30 dias; sem (o Senado ainda não publicou), tenta de novo
 * no dia seguinte. Depois de vencer, sai do disco enquanto uma cópia nova é buscada.
 */

const UM_DIA = 24 * 60 * 60 * 1000;
const TRINTA_DIAS = 30 * UM_DIA;

type Valor = ExplicacaoSenado | null;

const emAndamento = new Map<string, Promise<EntradaDisco<Valor> | null>>();

function baixar(codigo: string, arquivo: string) {
  let pedido = emAndamento.get(codigo);
  if (pedido) return pedido;
  pedido = fetch(urlMateriaSenado(codigo), {
    headers: { Accept: "text/html", "User-Agent": "Mozilla/5.0 (compatible; KingsLegis/1.0)" },
    signal: AbortSignal.timeout(20000),
  })
    .then(async (r) => {
      // Falha da fonte não vira "sem explicação": não grava nada e tenta na próxima vez.
      if (!r.ok) return null;
      const valor = lerExplicacaoSenado(await r.text());
      const entrada: EntradaDisco<Valor> = {
        salvoEm: Date.now(),
        validoAte: Date.now() + (valor ? TRINTA_DIAS : UM_DIA),
        valor,
      };
      await gravarDisco(arquivo, entrada);
      return entrada;
    })
    .catch(() => null)
    .finally(() => emAndamento.delete(codigo));
  emAndamento.set(codigo, pedido);
  return pedido;
}

export async function servirExplicacaoSenado(req: Request, res: Response) {
  const codigo = String(req.params.codigo ?? "");
  if (!/^\d{1,9}$/.test(codigo)) return res.sendStatus(404);
  const arquivo = arquivoDe("explicacao-senado", codigo);
  let entrada = lerDisco<Valor>(arquivo);
  if (entrada && vencido(entrada)) void baixar(codigo, arquivo);
  if (!entrada) entrada = await baixar(codigo, arquivo);
  if (!entrada) {
    res.setHeader("Cache-Control", "no-store");
    return res.status(502).json({ explicacao: null, erro: "O Senado não respondeu." });
  }
  res.setHeader("Cache-Control", "public, max-age=3600");
  return res.json({ explicacao: entrada.valor });
}
