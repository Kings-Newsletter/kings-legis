import { arquivoDe, cabeEmJson, gravarDisco, lerDisco, vencido, type EntradaDisco } from "./cache-disco";
import { MemoriaLimitada, tamanhoEmJson } from "./memoria-limitada";

/**
 * Substituto do unstable_cache do Next.js, com o resultado guardado em disco (JSON).
 *
 * - Dado novo em memória ou no disco: devolvido na hora.
 * - Dado vencido: devolvido na hora, e a função roda de novo em segundo plano; o arquivo
 *   só é trocado quando ela termina sem erro.
 * - Sem dado nenhum: a função roda e quem chamou espera (só na primeira vez).
 *
 * `revalidate` (segundos; false = nunca vence) pode ser uma função do resultado, para
 * um dado incompleto vencer antes de um completo.
 */

/** Até cerca de 24 MB de dados (medidos em JSON) em memória; o resto é lido do disco. */
const memoria = new MemoriaLimitada<EntradaDisco<unknown>>(24 * 1024 * 1024, tamanhoEmJson);
const emAndamento = new Map<string, Promise<unknown>>();

type Validade = number | false;

export function unstable_cache<T extends (...args: any[]) => any>(fn: T, ...options: unknown[]): T {
  const keyParts = options.find(Array.isArray) as unknown[] | undefined;
  const config = options.find((value) => typeof value === "object" && value !== null && "revalidate" in value) as { revalidate?: Validade | ((valor: any) => Validade) } | undefined;
  const ttlDe = (valor: unknown) => {
    const validade = typeof config?.revalidate === "function" ? config.revalidate(valor) : config?.revalidate;
    return validade === false ? Number.POSITIVE_INFINITY : Math.max(1, validade ?? 300) * 1000;
  };

  const atualizar = (chave: string, args: unknown[]) => {
    const andamento = emAndamento.get(chave);
    if (andamento) return andamento;
    const promessa = Promise.resolve()
      .then(() => fn(...args))
      .then((valor: unknown) => {
        const ttl = ttlDe(valor);
        const entrada: EntradaDisco<unknown> = {
          salvoEm: Date.now(),
          validoAte: Number.isFinite(ttl) ? Date.now() + ttl : null,
          valor,
        };
        memoria.set(chave, entrada);
        if (cabeEmJson(valor)) void gravarDisco(arquivoDe("dados", chave), entrada);
        return valor;
      })
      .finally(() => emAndamento.delete(chave));
    emAndamento.set(chave, promessa);
    return promessa;
  };

  return ((...args: unknown[]) => {
    const chave = JSON.stringify([keyParts ?? [], args]);
    let entrada = memoria.get(chave);
    if (!entrada) {
      const doDisco = lerDisco<unknown>(arquivoDe("dados", chave));
      if (doDisco) {
        entrada = doDisco;
        memoria.set(chave, doDisco);
      }
    }
    if (entrada) {
      if (vencido(entrada)) {
        atualizar(chave, args).catch((erro: unknown) => {
          console.error(`[cache] Atualização em segundo plano falhou (${String(keyParts?.[0] ?? "?")}); mantido o dado salvo.`, erro);
        });
      }
      return Promise.resolve(entrada.valor);
    }
    return atualizar(chave, args);
  }) as T;
}
