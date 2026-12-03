import type { Metadata } from "next";
import Link from "next/link";

import { Agenda } from "@/components/home/agenda";
import { MapaLazy } from "@/components/home/mapa-lazy";
import { ResumoCongresso } from "@/components/home/resumo-congresso";
import { ItemProposicao } from "@/components/proposicoes/item-proposicao";
import { buscarComposicao } from "@/lib/composicao";
import { hojeBrasilia, proximasSessoes } from "@/lib/legis/agenda";
import { avancosDaSemana } from "@/lib/legis/proposicoes";
import { absoluteUrl } from "@/lib/site";

/** "Avançaram esta semana" vem direto da Câmara e do Senado; a página é refeita a cada 5 minutos. */
export const revalidate = 300;

export const metadata: Metadata = {
  title: "O que o Congresso decidiu, em linguagem clara",
  description:
    "Proposições, votações e composição do Congresso, com a fonte oficial em cada item.",
  alternates: { canonical: absoluteUrl("/legis") },
};

const etapas = ["Apresentada", "Comissões", "Plenário · 1ª Casa", "2ª Casa", "Sanção", "Lei"];


export default async function LegisHome() {
  const hoje = hojeBrasilia();
  const [avancos, composicao, agendaCamara, agendaSenado] = await Promise.all([
    avancosDaSemana(5),
    buscarComposicao(),
    proximasSessoes("camara"),
    proximasSessoes("senado"),
  ]);
  // Destaques do DOU na ordem de importância (emendas, leis, MPs, decretos...).
  const destaquesDou = edicao
    ? CATEGORIAS_DOU.flatMap((c) => edicao.atos.filter((a) => a.categoria === c.id))
    : [];
  const numeros = [
    { valor: String(composicao.camara.total), rotulo: "deputados federais em exercício" },
    { valor: String(composicao.senado.total), rotulo: "senadores em exercício" },
    { valor: "27", rotulo: "unidades da federação" },
    {
      valor: String(composicao.camara.grupos.filter((g) => g.sigla !== "S/Partido").length),
      rotulo: "partidos com deputados",
    },
  ];

  return (
    <div className="container home">
      <section className="hero">
        <div className="hero-texto">
          <p className="eyebrow">King&apos;s Legis</p>
          <h1>O que o Congresso decidiu, em linguagem clara</h1>
          <p className="lead">
            Proposições, votações e a composição da Câmara e do Senado, com a fonte oficial em cada
            item.
          </p>
          <form className="busca" action="/legis/proposicoes">
            <label className="busca-campo">
              <span className="sr-only">Buscar</span>
              <input type="search" name="q" placeholder="Número do projeto, tema ou parlamentar" />
            </label>
            <button type="submit" className="btn btn-primario">
              Buscar
            </button>
          </form>
        </div>
        <ResumoCongresso />
      </section>

      <section aria-label="O Congresso em números" className="numeros">
        {numeros.map((n) => (
          <div key={n.rotulo} className="numero">
            <p className="numero-valor">{n.valor}</p>
            <p className="numero-rotulo">{n.rotulo}</p>
          </div>
        ))}
      </section>

      <section className="duas-colunas">
        <Agenda camara={agendaCamara} senado={agendaSenado} />
        <section className="card" aria-labelledby="avancos-titulo">
          <div className="card-head">
            <h2 id="avancos-titulo">Avançaram esta semana</h2>
            <Link href="/legis/proposicoes">Ver todas</Link>
          </div>
          {avancos.itens.length > 0 ? (
            <ul className="proposicoes avancos">
              {avancos.itens.map((item) => (
                <ItemProposicao key={item._id} item={item} compacto />
              ))}
            </ul>
          ) : (
            <>
              <p className="muted">
                Cada proposição mostra em que etapa está, do protocolo até virar lei:
              </p>
              <div className="etapas" aria-hidden="true">
                {etapas.map((e, i) => (
                  <span key={e} className={i < 2 ? "etapa feita" : i === 2 ? "etapa atual" : "etapa"} />
                ))}
              </div>
              <div className="etapas-nomes">
                {etapas.map((e) => (
                  <span key={e}>{e}</span>
                ))}
              </div>
              <div className="vazio">
                <p className="muted">
                  {avancos.erro
                    ? "A Câmara e o Senado não responderam agora. Tente de novo em alguns minutos."
                    : "Nenhuma proposição mudou de etapa nos últimos 7 dias."}
                </p>
              </div>
            </>
          )}
        </section>
      </section>

      <MapaLazy />


    </div>
  );
}
