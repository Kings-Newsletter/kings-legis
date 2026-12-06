import Link from "@/src/compat/link";

import { ResumoCongresso } from "@/components/home/resumo-congresso";

const perguntas = [
  { numero: "01", titulo: "Quem decide?", texto: "Conheça as instituições, os cargos e os limites de cada autoridade.", href: "/legis/representantes", acao: "Entender quem decide" },
  { numero: "02", titulo: "Como decide?", texto: "Acompanhe as etapas, os votos, os vetos e os mecanismos de fiscalização.", href: "/legis/proposicoes", acao: "Acompanhar o processo" },
  { numero: "03", titulo: "O que está em jogo?", texto: "Veja projetos e pautas com contexto, responsáveis e fontes oficiais.", href: "/legis/proposicoes", acao: "Explorar decisões" },
  { numero: "04", titulo: "O que muda na sua vida?", texto: "Entenda quem pode ser afetado, quando e por quais caminhos.", href: "/legis/proposicoes", acao: "Ver impactos" },
];

export function HomeEditorial() {
  return (
    <>
      <section className="legis-masthead" aria-labelledby="legis-masthead-title">
        <div className="legis-masthead-copy">
          <p className="legis-kicker"><span /> Política explicada, não apenas monitorada</p>
          <h1 id="legis-masthead-title">A decisão acontece em Brasília. <em>O efeito chega até você.</em></h1>
          <p className="legis-intro">
            Entenda quem tem o poder de decidir, como uma proposta vira regra e o que pode mudar
            no seu trabalho, no seu bolso e nos serviços que você usa.
          </p>
          <div className="legis-masthead-actions">
            <Link href="/legis/proposicoes" className="legis-action-primary">Entender o que está sendo decidido <span aria-hidden="true">↗</span></Link>
            <Link href="/legis/representantes" className="legis-action-secondary">Conhecer quem decide</Link>
          </div>
          <p className="legis-manifesto-note">Informação pública conectada à vida real. Com contexto, etapas e fontes.</p>
        </div>
        <div className="legis-masthead-aside">
          <div className="legis-aside-label"><span>01 / O sistema em contexto</span><span>Dados oficiais</span></div>
          <ResumoCongresso />
          <div className="legis-aside-foot">O número explica a estrutura. O contexto explica o que ela faz.</div>
        </div>
        <div className="legis-masthead-index" aria-hidden="true">LEGIS <span>·</span> ENTENDER PARA ACOMPANHAR</div>
      </section>

      <section className="legis-questions" aria-labelledby="legis-questions-title">
        <div className="legis-section-heading">
          <p className="legis-kicker">Um guia para entender o poder público</p>
          <h2 id="legis-questions-title">Quatro perguntas. Uma política que faz parte da sua vida.</h2>
        </div>
        <div className="legis-question-list">
          {perguntas.map((item) => (
            <article className="legis-question" key={item.numero}>
              <span className="legis-question-number">{item.numero}</span>
              <div className="legis-question-copy">
                <h3>{item.titulo}</h3>
                <p>{item.texto}</p>
              </div>
              <Link href={item.href} aria-label={item.acao}>{item.acao}<span aria-hidden="true"> ↗</span></Link>
            </article>
          ))}
        </div>
      </section>

      <section className="legis-impact-callout" aria-label="Da decisão ao cotidiano">
        <div className="legis-impact-mark" aria-hidden="true">↳</div>
        <div>
          <p className="legis-kicker">A pergunta que orienta o Legis</p>
          <h2>Não basta saber que uma decisão foi tomada. É preciso entender o que ela muda.</h2>
          <p>Vamos conectar propostas, responsáveis, etapas e possíveis consequências para o cotidiano, distinguindo o que já é fato do que ainda é projeção.</p>
        </div>
        <Link href="/legis/proposicoes">Acompanhar decisões <span aria-hidden="true">↗</span></Link>
      </section>
    </>
  );
}
