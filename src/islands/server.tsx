import { createElement, useContext, type ComponentType } from "react";
import { renderToString } from "react-dom/server";

import { useComposicao } from "@/components/composicao-contexto";
import { ColetorDeIlhas, DentroDaIlha, RaizDaIlha, prefixoDaIlha, serializarProps, type IlhaColetada } from "./shared";

const avisados = new Set<string>();

/**
 * Envolve um componente "use client" importado por código de servidor. Na página sai só um
 * marcador <kl-island>; o HTML de dentro é gerado depois por renderizarIlhas, fora da árvore
 * principal, para que os ids do useId batam com a hidratação.
 */
export function criarIlha<P extends Record<string, unknown>>(modulo: string, nome: string, Componente: ComponentType<P>) {
  if (typeof Componente !== "function") return Componente;

  function Ilha(props: P) {
    const dentro = useContext(DentroDaIlha);
    const coletor = useContext(ColetorDeIlhas);
    const composicao = useComposicao();
    if (dentro || !coletor) return createElement(Componente, props);

    let json: string;
    try {
      json = serializarProps(props);
    } catch (erro) {
      const chave = `${modulo}#${nome}`;
      if (!avisados.has(chave)) {
        avisados.add(chave);
        console.warn(`[ilhas] ${chave} fica sem interatividade: ${(erro as Error).message}.`);
      }
      return createElement(Componente, props);
    }

    const indice = coletor.push({ componente: Componente, props, composicao }) - 1;
    return createElement("kl-island", {
      "data-c": `${modulo}#${nome}`,
      "data-p": json,
      "data-k": JSON.stringify(composicao),
      "data-x": prefixoDaIlha(indice),
      "data-s": indice,
    });
  }
  Ilha.displayName = `Ilha(${nome})`;
  return Ilha as unknown as ComponentType<P>;
}

/** Preenche cada <kl-island data-s="N"></kl-island> do HTML com o HTML da ilha N. */
export function renderizarIlhas(html: string, ilhas: IlhaColetada[]) {
  return html.replace(/(<kl-island\b[^>]*?\bdata-s="(\d+)"[^>]*>)<\/kl-island>/g, (inteiro, abertura: string, indice: string) => {
    const ilha = ilhas[Number(indice)];
    if (!ilha) return inteiro;
    const interno = renderToString(
      createElement(RaizDaIlha, { composicao: ilha.composicao }, createElement(ilha.componente, ilha.props)),
      { identifierPrefix: prefixoDaIlha(Number(indice)) },
    );
    return `${abertura}${interno}</kl-island>`;
  });
}
