export interface EntradaCache<T> {
  dados: T;
  salvoEm: number;
}

function registro(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === "object" && valor !== null;
}

function removerCache(chave: string) {
  try {
    window.localStorage.removeItem(chave);
  } catch (erro) {
    console.error(`[representantes-cache] Não foi possível remover ${chave}.`, erro);
  }
}

export function lerCache<T>(
  chave: string,
  validar: (dados: unknown) => dados is T,
): EntradaCache<T> | null {
  if (typeof window === "undefined") return null;

  let conteudo: string | null;
  try {
    conteudo = window.localStorage.getItem(chave);
  } catch (erro) {
    console.error(`[representantes-cache] Não foi possível ler ${chave}.`, erro);
    return null;
  }
  if (conteudo === null) return null;

  try {
    const valor: unknown = JSON.parse(conteudo);
    if (
      !registro(valor) ||
      typeof valor.salvoEm !== "number" ||
      !Number.isFinite(valor.salvoEm) ||
      !validar(valor.dados)
    ) {
      throw new Error("Formato de cache inválido.");
    }
    return { dados: valor.dados, salvoEm: valor.salvoEm };
  } catch (erro) {
    console.error(`[representantes-cache] Cache inválido em ${chave}; removendo entrada.`, erro);
    removerCache(chave);
    return null;
  }
}

export function salvarCache<T>(chave: string, dados: T) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(chave, JSON.stringify({ dados, salvoEm: Date.now() }));
  } catch (erro) {
    console.error(`[representantes-cache] Não foi possível salvar ${chave}.`, erro);
  }
}
