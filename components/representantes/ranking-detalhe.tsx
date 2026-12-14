import type { ItemRankingOficial } from "@/lib/ranking";

const NUM = new Intl.NumberFormat("pt-BR");

interface Props {
  item: ItemRankingOficial;
  atualizadoEm: string;
}

function variacaoRanking(valor: number | null | undefined) {
  if (valor == null) return "Não informada";
  if (valor === 0) return "Sem mudança";
  const quantidade = Math.abs(valor);
  const direcao = valor > 0 ? "↑ Avançou" : "↓ Recuou";
  return `${direcao} ${NUM.format(quantidade)} ${quantidade === 1 ? "posição" : "posições"}`;
}

function notaRanking(valor: number) {
  return valor.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function dataBr(iso: string) {
  return iso.slice(0, 10).split("-").reverse().join("/");
}

export function RankingDetalhe({ item, atualizadoEm }: Props) {
  const composicao = item.composicao_pontuacao;
  const nota = composicao?.pontuacao ?? composicao?.total;
  const posicoes = [
    { rotulo: "Geral", posicao: composicao?.ranking_geral, variacao: composicao?.ranking_geral_variacao },
    { rotulo: "Na Câmara ou no Senado", posicao: composicao?.ranking_casa, variacao: composicao?.ranking_casa_variacao },
    { rotulo: "No partido", posicao: composicao?.ranking_partido, variacao: composicao?.ranking_partido_variacao },
    { rotulo: "No estado", posicao: composicao?.ranking_estado, variacao: composicao?.ranking_estado_variacao },
    {
      rotulo: "Na Câmara ou no Senado e no estado",
      posicao: composicao?.ranking_casa_estado,
      variacao: composicao?.ranking_casa_estado_variacao,
    },
  ].filter(
    (posicao): posicao is { rotulo: string; posicao: number; variacao: number | null | undefined } =>
      typeof posicao.posicao === "number",
  );
  const componentes = [
    { rotulo: "Votações (V)", valor: composicao?.nota_base?.votacoes },
    { rotulo: "Gastos (G)", valor: composicao?.nota_base?.gastos },
    { rotulo: "Presença (PRE)", valor: composicao?.nota_base?.presenca },
    { rotulo: "Privilégios (PRI)", valor: composicao?.nota_base?.privilegios },
    { rotulo: "Processos (PRO)", valor: composicao?.bonus_penalidades?.processos },
    { rotulo: "Produção Legislativa (PL)", valor: composicao?.bonus_penalidades?.producao_legislativa },
    { rotulo: "Articulação Legislativa (AL)", valor: composicao?.bonus_penalidades?.articulacao_legislativa },
  ].filter(
    (componente): componente is { rotulo: string; valor: number } => typeof componente.valor === "number",
  );

  return (
    <section className="politico-secao" aria-labelledby="ranking-detalhe-titulo">
      <h2 id="ranking-detalhe-titulo">Ranking dos Políticos · 2026</h2>
      <p className="muted">
        Classificação e pontuação publicadas pelo Ranking dos Políticos; o King&apos;s Legis não calcula nem altera as notas.
      </p>
      <p className="muted small">
        Registro oficial: {item.nome} · {item.cargo} · {item.partido} · {item.uf} · {item.situacao}
        {item.nome_eleitoral && ` · nome eleitoral: ${item.nome_eleitoral}`}
        {item.nome_civil && ` · nome civil: ${item.nome_civil}`}
      </p>

      <div className="politico-numeros">
        <div className="politico-numero">
          <p>Nota oficial</p>
          <p className="politico-numero-valor">
            {item.pontuavel && nota !== undefined ? notaRanking(nota) : "Sem nota atribuída"}
          </p>
          <p className="muted small">{item.pontuavel ? "Pontuação publicada para 2026" : "A fonte não atribuiu pontuação"}</p>
        </div>
      </div>

      {posicoes.length > 0 && (
        <>
          <h3>Posições e variações publicadas</h3>
          <div className="tabela-rolagem" tabIndex={0} role="region" aria-label="Tabela com rolagem horizontal">
            <table className="tabela">
              <thead>
                <tr>
                  <th>Classificação</th>
                  <th className="num">Posição</th>
                  <th>Variação</th>
                </tr>
              </thead>
              <tbody>
                {posicoes.map((posicao) => (
                  <tr key={posicao.rotulo}>
                    <th scope="row">{posicao.rotulo}</th>
                    <td className="num">{NUM.format(posicao.posicao)}</td>
                    <td>{variacaoRanking(posicao.variacao)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {componentes.length > 0 && (
        <>
          <h3>Composição oficial da pontuação</h3>
          <div className="tabela-rolagem" tabIndex={0} role="region" aria-label="Tabela com rolagem horizontal">
            <table className="tabela">
              <thead>
                <tr>
                  <th>Critério</th>
                  <th className="num">Nota</th>
                </tr>
              </thead>
              <tbody>
                {componentes.map((componente) => (
                  <tr key={componente.rotulo}>
                    <th scope="row">{componente.rotulo}</th>
                    <td className="num">{notaRanking(componente.valor)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <p className="muted small">Última atualização informada pela fonte: {dataBr(atualizadoEm)}.</p>
      <p className="muted small">
        <a
          href={`https://ranking.org.br/perfil/${encodeURIComponent(item.slug)}?ano=2026`}
          target="_blank"
          rel="noopener noreferrer"
        >
          Perfil completo no Ranking dos Políticos ↗
        </a>
        {" · "}
        <a href="https://ranking.org.br/criterios-e-metodologia" target="_blank" rel="noopener noreferrer">
          Critérios e metodologia ↗
        </a>
      </p>
    </section>
  );
}
