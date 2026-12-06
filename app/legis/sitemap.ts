import type { MetadataRoute } from "@/src/types/metadata";

import { PARTIDOS_PAGINA } from "@/lib/partido-dados";
import { slugPartido } from "@/lib/partido-slug";
import { absoluteUrl } from "@/lib/site";

/**
 * Servido em /legis/sitemap.xml. O robots.txt da newsletter (raiz do domínio)
 * deve apontar para ele.
 *
 * As fichas de proposição vêm direto das APIs da Câmara e do Senado e não são
 * listadas aqui: o Google chega a elas pelos links da lista e da home. Um sitemap
 * com todas as fichas precisa de um índice próprio (a coleta do kings-worker).
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const paginas = [
    "/legis",
    "/legis/proposicoes",
    "/legis/partidos",
    "/legis/representantes",
    "/legis/ranking",
    "/legis/agenda",
    "/legis/como-atualizamos",
  ];
  const fixas: MetadataRoute.Sitemap = paginas.map((path) => ({
    url: absoluteUrl(path),
    changeFrequency: "daily",
    priority: path === "/legis" ? 1 : 0.7,
  }));
  const partidos: MetadataRoute.Sitemap = PARTIDOS_PAGINA.map((p) => ({
    url: absoluteUrl(`/legis/partidos/${slugPartido(p.sigla)}`),
    changeFrequency: "weekly",
    priority: 0.6,
  }));
  return [...fixas, ...partidos];
}
