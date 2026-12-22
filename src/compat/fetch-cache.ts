import { arquivoDe, gravarDisco, lerDisco, vencido, type EntradaDisco } from "./cache-disco";
import { MemoriaLimitada } from "./memoria-limitada";

/**
 * fetch com cache em disco para chamadas GET que passam `cacheTtl` (segundos).
 *
 * A resposta da fonte fica gravada em .cache/respostas como JSON. Enquanto vale, é
 * lida do disco; depois de vencer, continua sendo servida na hora e uma busca nova
 * roda em segundo plano, que só troca o arquivo se a fonte responder com sucesso.
 * Assim uma fonte lenta ou fora do ar não segura a página.
 */

type ExtendedRequestInit = RequestInit & { cacheTtl?: number | false };
interface RespostaSalva {
  status: number;
  statusText: string;
  headers: [string, string][];
  /** Corpo em base64 (funciona para JSON, HTML, CSV e binários). */
  corpo: string;
}

/** Até cerca de 32 MB de respostas em memória; o resto é lido do disco. */
const memoria = new MemoriaLimitada<EntradaDisco<RespostaSalva>>(32 * 1024 * 1024, (entrada) => entrada.valor.corpo.length);
const emAndamento = new Map<string, Promise<Response>>();

const montar = (r: RespostaSalva) =>
  new Response(r.status === 204 || r.status === 304 ? null : Buffer.from(r.corpo, "base64"), {
    status: r.status,
    statusText: r.statusText,
    headers: r.headers,
  });

export function installFetchCache() {
  const original = globalThis.fetch.bind(globalThis);
  globalThis.fetch = (async (input: RequestInfo | URL, init?: ExtendedRequestInit) => {
    const seconds = init?.cacheTtl;
    const { cacheTtl: _cacheTtl, ...nativeInit } = init ?? {};
    if (seconds === undefined || seconds === 0 || seconds === false || init?.cache === "no-store") {
      return original(input, nativeInit);
    }
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const method = init?.method ?? (input instanceof Request ? input.method : "GET");
    if (method !== "GET") return original(input, nativeInit);

    const chave = `${url}:${JSON.stringify(init?.headers ?? {})}`;
    const arquivo = arquivoDe("respostas", chave);
    const ttl = Number.isFinite(seconds) ? Math.max(1, seconds) * 1000 : Number.POSITIVE_INFINITY;

    let atual = memoria.get(chave) ?? null;
    if (!atual) {
      atual = lerDisco<RespostaSalva>(arquivo);
      if (atual) memoria.set(chave, atual);
    }

    const buscar = () => {
      let pedido = emAndamento.get(chave);
      if (pedido) return pedido;
      // A busca em segundo plano não pode ser cancelada pelo signal de quem a disparou.
      const { signal: _signal, ...semSinal } = nativeInit;
      pedido = original(input, atual ? { ...semSinal, signal: AbortSignal.timeout(60000) } : nativeInit)
        .then(async (resposta) => {
          if (!resposta.ok) return resposta;
          const corpo = Buffer.from(await resposta.arrayBuffer());
          const salva: RespostaSalva = {
            status: resposta.status,
            statusText: resposta.statusText,
            headers: [...resposta.headers].filter(([nome]) => !/^(content-encoding|content-length|transfer-encoding|connection|set-cookie)$/i.test(nome)),
            corpo: corpo.toString("base64"),
          };
          const entrada: EntradaDisco<RespostaSalva> = {
            salvoEm: Date.now(),
            validoAte: Number.isFinite(ttl) ? Date.now() + ttl : null,
            valor: salva,
          };
          memoria.set(chave, entrada);
          void gravarDisco(arquivo, entrada);
          return montar(salva);
        })
        .finally(() => emAndamento.delete(chave));
      emAndamento.set(chave, pedido);
      return pedido;
    };

    if (atual) {
      if (vencido(atual)) {
        buscar().catch(() => {
          /* fonte fora do ar: segue servindo o que está salvo */
        });
      }
      return montar(atual.valor);
    }
    return (await buscar()).clone();
  }) as typeof fetch;
}
