import Link from "@/src/compat/link";

import { PlacarVotacao } from "@/components/home/placar-votacao";

const perguntas = [
  { numero: "01", titulo: "Quem decide?", texto: "Conheça as instituições, os cargos e os limites de cada autoridade.", href: "/legis/representantes", acao: "Entender quem decide" },
  { numero: "02", titulo: "Como decide?", texto: "Acompanhe as etapas, os votos, os vetos e os mecanismos de fiscalização.", href: "/legis/proposicoes", acao: "Acompanhar o processo" },
  { numero: "03", titulo: "O que está em jogo?", texto: "Veja projetos e pautas com contexto, responsáveis e fontes oficiais.", href: "/legis/proposicoes", acao: "Explorar decisões" },
  { numero: "04", titulo: "O que muda na sua vida?", texto: "Entenda quem pode ser afetado, quando e por quais caminhos.", href: "/legis/proposicoes", acao: "Ver impactos" },
];

export function HomeEditorial() {
  return (
    <>
      <PlacarVotacao />

      <section className="legis-questions" aria-labelledby="legis-questions-title">
        <div className="legis-section-heading">
          <h2 id="legis-questions-title">Quatro perguntas para entender qualquer decisão</h2>
        </div>
        <div className="legis-question-list">
          {perguntas.map((item) => (
            <article className="legis-question" key={item.numero}>
              <div className="legis-question-copy">
                <h3>{item.titulo}</h3>
                <p>{item.texto}</p>
              </div>
              <Link href={item.href} aria-label={item.acao}>{item.acao}</Link>
            </article>
          ))}
        </div>
      </section>

      <section className="legis-impact-callout" aria-label="Da decisão ao cotidiano">
        <div>
          <h2>Não basta saber que uma decisão foi tomada. É preciso entender o que ela muda.</h2>
          <p>Vamos conectar propostas, responsáveis, etapas e possíveis consequências para o cotidiano, distinguindo o que já é fato do que ainda é projeção.</p>
        </div>
        <Link href="/legis/proposicoes">Acompanhar decisões</Link>
      </section>
    </>
  );
}
