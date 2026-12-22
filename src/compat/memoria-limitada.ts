/**
 * Map com teto de tamanho: ao passar do limite, descarta primeiro o que foi usado há
 * mais tempo. O dado descartado continua no disco (.cache/) e volta na próxima leitura.
 * Sem esse teto, o cache em memória crescia a cada página nova visitada até o servidor
 * ser encerrado por falta de memória.
 */
export class MemoriaLimitada<T> {
  private itens = new Map<string, { valor: T; tamanho: number }>();
  private total = 0;

  constructor(
    private readonly limite: number,
    private readonly medir: (valor: T) => number,
  ) {}

  get(chave: string): T | undefined {
    const item = this.itens.get(chave);
    if (!item) return undefined;
    // Volta para o fim da fila: o Map guarda a ordem de inserção.
    this.itens.delete(chave);
    this.itens.set(chave, item);
    return item.valor;
  }

  set(chave: string, valor: T) {
    const anterior = this.itens.get(chave);
    if (anterior) {
      this.total -= anterior.tamanho;
      this.itens.delete(chave);
    }
    const tamanho = this.medir(valor);
    // Maior que o cache inteiro: fica só no disco.
    if (tamanho > this.limite) return;
    this.itens.set(chave, { valor, tamanho });
    this.total += tamanho;
    for (const [antiga, item] of this.itens) {
      if (this.total <= this.limite) break;
      this.itens.delete(antiga);
      this.total -= item.tamanho;
    }
  }
}

/** Tamanho aproximado, em caracteres do JSON. */
export function tamanhoEmJson(valor: unknown): number {
  try {
    return JSON.stringify(valor)?.length ?? 0;
  } catch {
    return 0;
  }
}
