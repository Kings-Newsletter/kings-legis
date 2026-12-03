import { Unzip, UnzipInflate } from "fflate";

/**
 * Extrai um único arquivo de um ZIP em fluxo, sem materializar o ZIP inteiro
 * descompactado na memória.
 */
export async function* extrairArquivoZip(
  origem: AsyncIterable<Uint8Array>,
  nomeArquivo: string,
): AsyncGenerator<Uint8Array> {
  const pendentes: Uint8Array[] = [];
  let indice = 0;
  let encontrado = false;
  let concluido = false;
  let falha: Error | null = null;

  const unzip = new Unzip((arquivo) => {
    if (arquivo.name !== nomeArquivo) return;
    encontrado = true;

    arquivo.ondata = (erro, dados, final) => {
      if (erro) {
        falha = erro instanceof Error ? erro : new Error(String(erro));
        return;
      }
      if (dados?.byteLength) pendentes.push(dados);
      if (final) concluido = true;
    };

    arquivo.start();
  });

  unzip.register(UnzipInflate);

  const liberarPendentes = async function* () {
    while (indice < pendentes.length) {
      yield pendentes[indice++]!;
    }
    pendentes.length = 0;
    indice = 0;
  };

  for await (const bloco of origem) {
    unzip.push(bloco, false);
    yield* liberarPendentes();
    if (falha) throw falha;
    if (concluido) return;
  }

  unzip.push(new Uint8Array(0), true);
  yield* liberarPendentes();

  if (falha) throw falha;
  if (!encontrado) throw new Error(`O arquivo ${nomeArquivo} não existe no pacote do TSE.`);
  if (!concluido) throw new Error(`O arquivo ${nomeArquivo} terminou sem concluir a descompactação.`);
}

/** Lê o corpo HTTP em blocos e cancela a transferência se a extração terminar antes. */
export async function* lerCorpoResposta(
  resposta: Response,
): AsyncGenerator<Uint8Array> {
  if (!resposta.body) throw new Error("O TSE retornou uma resposta sem corpo para o arquivo ZIP.");

  const leitor = resposta.body.getReader();
  let terminou = false;

  try {
    while (true) {
      const { done, value } = await leitor.read();
      if (done) {
        terminou = true;
        return;
      }
      if (value?.byteLength) yield value;
    }
  } finally {
    if (!terminou) await leitor.cancel().catch(() => undefined);
    leitor.releaseLock();
  }
}
