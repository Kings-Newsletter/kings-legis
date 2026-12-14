import Link from "@/src/compat/link";

import { ementaCurta, ultimaVotacaoCamara } from "@/lib/legis/ultima-votacao";

const CADEIRAS_CAMARA = 513;

function quando(iso: string) {
  const data = new Date(`${iso}-03:00`);
  const dia = (d: Date) => d.toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });
  const hoje = new Date();
  const ontem = new Date(hoje.getTime() - 24 * 60 * 60 * 1000);
  if (dia(data) === dia(hoje)) return "hoje";
  if (dia(data) === dia(ontem)) return "ontem";
  return `em ${data.toLocaleDateString("pt-BR", { day: "numeric", month: "long", timeZone: "America/Sao_Paulo" })}`;
}

/**
 * Abertura da página inicial: a votação mais recente do plenário da Câmara, como o
 * painel eletrônico que aparece na TV. Sem votação disponível, mostra a frase do site.
 */
export async function PlacarVotacao() {
  const v = await ultimaVotacaoCamara().catch(() => null);

  if (!v) {
    return (
      <section className="plenario-abertura plenario-sem-placar" aria-labelledby="abertura-titulo">
        <div className="plenario-texto">
          <h1 id="abertura-titulo">A decisão acontece em Brasília. O efeito chega até você.</h1>
          <p className="plenario-intro">
            Veja o que a Câmara e o Senado estão votando, quem decide e o que pode mudar no seu trabalho, no seu
            bolso e nos serviços que você usa.
          </p>
          <div className="plenario-acoes">
            <Link href="/legis/proposicoes" className="botao-primario">Ver o que está em votação</Link>
            <Link href="/legis/representantes" className="botao-secundario">Conhecer quem decide</Link>
          </div>
        </div>
      </section>
    );
  }

  const ausentes = Math.max(0, CADEIRAS_CAMARA - v.total);
  const linhas = [
    { rotulo: "Sim", n: v.sim, classe: "placar-sim" },
    { rotulo: "Não", n: v.nao, classe: "placar-nao" },
    ...(v.abstencao ? [{ rotulo: "Abstenção", n: v.abstencao, classe: "placar-abs" }] : []),
  ];

  return (
    <section className="plenario-abertura" aria-labelledby="abertura-titulo">
      <div className="plenario-texto">
        <p className="plenario-casa">
          <span className="casa-marca casa-camara">Câmara</span>
          {v.aprovada ? "aprovou" : "votou"} {quando(v.data)}
        </p>
        <h1 id="abertura-titulo">{ementaCurta(v.proposicao.ementa)}</h1>
        <p className="plenario-intro">
          <Link href={v.proposicao.href}>{v.proposicao.sigla}</Link>. {v.descricao}
        </p>
        <div className="plenario-acoes">
          <Link href={v.proposicao.href} className="botao-primario">Entender o que muda</Link>
          <Link href="/legis/proposicoes" className="botao-secundario">Ver outras votações</Link>
        </div>
      </div>

      <figure className="placar" aria-labelledby="placar-legenda">
        <figcaption id="placar-legenda" className="placar-resultado">
          {v.aprovada ? "Aprovado" : "Resultado da votação"}
          <span>{v.total} votos</span>
        </figcaption>
        <dl className="placar-linhas">
          {linhas.map((l, i) => (
            <div key={l.rotulo} className={`placar-linha ${l.classe}`}>
              <dt>{l.rotulo}</dt>
              <dd>
                <span className="placar-numero">{l.n}</span>
                <span className="placar-trilho" aria-hidden="true">
                  <span
                    className="placar-barra"
                    style={{ width: `${(l.n / CADEIRAS_CAMARA) * 100}%`, animationDelay: `${i * 120}ms` }}
                  />
                </span>
              </dd>
            </div>
          ))}
        </dl>
        <p className="placar-nota">
          A barra inteira são as {CADEIRAS_CAMARA} cadeiras da Câmara. {ausentes} deputados não registraram voto.
        </p>
        <p className="carimbo">
          Fonte:{" "}
          <a href="https://dadosabertos.camara.leg.br/" target="_blank" rel="noopener noreferrer">
            Dados Abertos da Câmara
          </a>
        </p>
      </figure>
    </section>
  );
}
