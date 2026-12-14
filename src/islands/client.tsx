import { createElement, type ComponentType } from "react";
import { hydrateRoot } from "react-dom/client";

import { modulosDeIlhas } from "../generated-islands";
import { RaizDaIlha, desserializarProps } from "./shared";

/** Hidrata cada <kl-island> da página com o componente e as props que o servidor usou. */
function hidratar(elemento: HTMLElement) {
  const { c: referencia = "", p: props = "{}", k: composicao = "null", x: prefixo = "" } = elemento.dataset;
  const [modulo = "", nome = ""] = referencia.split("#");
  const carregar = modulosDeIlhas[modulo];
  if (!carregar) {
    console.error(`[ilhas] módulo desconhecido: ${modulo}`);
    return;
  }
  carregar()
    .then((exportado) => {
      const Componente = (exportado as Record<string, ComponentType<any>>)[nome];
      if (!Componente) throw new Error(`${referencia} não foi exportado.`);
      hydrateRoot(
        elemento,
        createElement(RaizDaIlha, { composicao: JSON.parse(composicao) }, createElement(Componente, desserializarProps(props))),
        { identifierPrefix: prefixo },
      );
    })
    .catch((erro: unknown) => console.error(`[ilhas] falha ao hidratar ${referencia}`, erro));
}

document.querySelectorAll<HTMLElement>("kl-island").forEach(hidratar);
