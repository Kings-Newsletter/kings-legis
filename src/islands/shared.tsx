import { createContext, type ComponentType, type ReactNode } from "react";

import { ComposicaoProvider } from "@/components/composicao-contexto";
import type { Composicao } from "@/lib/bancadas";

/**
 * Ilhas: componentes "use client" importados por componentes de servidor viram ilhas.
 * O servidor gera o HTML de cada ilha num React à parte e o navegador hidrata só essas
 * partes da página, com as mesmas props e o mesmo prefixo de ids.
 */

/** Verdadeiro dentro de uma ilha: componentes de cliente aninhados renderizam direto. */
export const DentroDaIlha = createContext(false);

export interface IlhaColetada {
  componente: ComponentType<any>;
  props: Record<string, unknown>;
  composicao: Composicao;
}

/** Recebe as ilhas encontradas durante a renderização da página (uma lista por requisição). */
export const ColetorDeIlhas = createContext<IlhaColetada[] | null>(null);

/** Raiz comum ao HTML do servidor e à hidratação: as árvores precisam ser idênticas. */
export function RaizDaIlha({ composicao, children }: { composicao: Composicao; children?: ReactNode }) {
  return (
    <DentroDaIlha.Provider value={true}>
      <ComposicaoProvider valor={composicao}>{children}</ComposicaoProvider>
    </DentroDaIlha.Provider>
  );
}

const MARCA_DATA = "$kl:data";

/** JSON que preserva datas e recusa o que não atravessa a fronteira (funções, elementos React). */
export function serializarProps(props: Record<string, unknown>): string {
  return JSON.stringify(props, function substituir(this: Record<string, unknown>, chave: string, valor: unknown) {
    const original = this[chave];
    if (original instanceof Date) return { [MARCA_DATA]: original.toISOString() };
    if (typeof original === "function" || typeof original === "symbol") {
      throw new Error(`a prop "${chave}" não pode ser enviada ao navegador (${typeof original})`);
    }
    if (typeof original === "object" && original !== null && "$$typeof" in original) {
      throw new Error(`a prop "${chave}" é um elemento React`);
    }
    if (original instanceof Map || original instanceof Set) {
      throw new Error(`a prop "${chave}" é um ${original.constructor.name}`);
    }
    return valor;
  });
}

export function desserializarProps(json: string): Record<string, unknown> {
  return JSON.parse(json, (_chave, valor: unknown) => {
    if (typeof valor === "object" && valor !== null && MARCA_DATA in valor) {
      return new Date((valor as Record<string, string>)[MARCA_DATA]!);
    }
    return valor;
  });
}

export function prefixoDaIlha(indice: number) {
  return `i${indice}-`;
}
