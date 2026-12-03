import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";

import { PerfilRankingConteudo } from "@/components/ranking/perfil-ranking";
import { buscarDetalheRankingOficial } from "@/lib/ranking";
import { buscarPerfilRanking } from "@/lib/ranking-perfil";
import { absoluteUrl } from "@/lib/site";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ cargoId?: string; uf?: string }>;
};

/**
 * O id é o slug oficial da entidade. Links antigos (slug do nome ou camara-/senado-<id>)
 * são resolvidos pela busca e redirecionados para o slug oficial.
 */
async function carregar({ params, searchParams }: Props) {
  const [{ id }, filtros] = await Promise.all([params, searchParams]);
  const perfil = await buscarPerfilRanking(id);
  if (perfil) return perfil;
  const antigo = await buscarDetalheRankingOficial(id, { cargoId: filtros.cargoId, uf: filtros.uf });
  if (antigo && antigo.item.slug !== id) permanentRedirect(`/legis/ranking/${antigo.item.slug}`);
  return null;
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const perfil = await carregar(props);
  if (!perfil) return { title: "Político não encontrado no ranking" };
  return {
    title: `${perfil.nome} | Ranking dos políticos`,
    description: `Nota, posições, atuação no mandato e histórico eleitoral de ${perfil.nome} (${perfil.cargo}, ${perfil.uf}) segundo o Ranking dos Políticos.`,
    alternates: { canonical: absoluteUrl(`/legis/ranking/${perfil.slug}`) },
  };
}

function notaFormatada(valor: number | null) {
  return valor == null ? "—" : valor.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export default async function PaginaPerfilRanking(props: Props) {
  const perfil = await carregar(props);
  if (!perfil) notFound();

  const geral = perfil.posicoes.find((p) => p.chave === "casa") ?? perfil.posicoes[0];
  const estado = perfil.posicoes.find((p) => p.chave === "casa_estado");
  const preenchimento = Math.max(0, Math.min(100, ((perfil.nota ?? 0) / 10) * 100));

  return (
    <div className="container pagina pagina-ranking rk-pagina">
      <nav className="politico-volta">
        <Link href="/legis/ranking">← Voltar ao ranking</Link>
      </nav>

      <header className="rk-hero">
        <div className="rk-identidade">
          {perfil.foto ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="rk-foto" src={perfil.foto} alt={`Foto de ${perfil.nome}`} width={112} height={112} />
          ) : (
            <span className="rk-foto rk-foto-vazia" aria-hidden="true">{perfil.nome.slice(0, 1)}</span>
          )}
          <div className="rk-identidade-texto">
            <span className="eyebrow">{perfil.cargo}</span>
            <h1>{perfil.nome}</h1>
            <div className="rk-etiquetas">
              <span className="rk-etiqueta">{perfil.uf}</span>
              <span className="rk-etiqueta" title={perfil.partidoNome}>{perfil.partidoSigla || perfil.partidoNome}</span>
              <span className="rk-etiqueta rk-etiqueta-status">
                <span aria-hidden="true">●</span> {perfil.situacao ? `Em ${perfil.situacao.toLocaleLowerCase("pt-BR")}` : "Situação não informada"}
              </span>
              {perfil.presidenteCasa && <span className="rk-etiqueta">Presidente da Casa</span>}
            </div>
            <dl className="rk-contatos">
              {perfil.nomeCivil && (
                <div><dt>Nome civil</dt><dd>{perfil.nomeCivil}</dd></div>
              )}
              {perfil.telefone && (
                <div><dt>Telefone</dt><dd><a href={`tel:+55${perfil.telefone.replace(/\D/g, "")}`}>{perfil.telefone}</a></dd></div>
              )}
              {perfil.email && (
                <div><dt>E-mail</dt><dd><a href={`mailto:${perfil.email}`}>{perfil.email}</a></dd></div>
              )}
              {perfil.redes.length > 0 && (
                <div>
                  <dt>Redes sociais</dt>
                  <dd className="rk-redes">
                    {perfil.redes.map((r) => (
                      <a key={r.url} href={r.url} target="_blank" rel="noopener noreferrer">{r.rede}</a>
                    ))}
                  </dd>
                </div>
              )}
            </dl>
          </div>
        </div>

        <div className="rk-placar">
          <div
            className="rk-anel"
            style={{ "--rk-preenchimento": `${preenchimento}%` } as React.CSSProperties}
            role="img"
            aria-label={perfil.pontuavel ? `Nota ${notaFormatada(perfil.nota)} de 10` : "Sem nota atribuída"}
          >
            <span>
              <strong>{perfil.pontuavel ? notaFormatada(perfil.nota) : "—"}</strong>
              <small>pontos</small>
            </span>
          </div>
          <div className="rk-placar-detalhes">
            {geral?.acumulado != null && (
              <p>
                <strong>{geral.acumulado}º</strong> {geral.chave === "casa" ? (perfil.cargo.toLowerCase().includes("senador") ? "do Senado" : "da Câmara") : "geral"}
                {geral.total != null && <span> de {geral.total}</span>}
              </p>
            )}
            {estado?.acumulado != null && (
              <p>
                <strong>{estado.acumulado}º</strong> {perfil.uf}
                {estado.total != null && <span> de {estado.total}</span>}
              </p>
            )}
            {perfil.notaAnoAtual != null && (
              <p className="rk-placar-ano">Nota em {perfil.anoAtual}: <strong>{notaFormatada(perfil.notaAnoAtual)}</strong></p>
            )}
          </div>
        </div>
      </header>

      <PerfilRankingConteudo perfil={perfil} />

      <footer className="rk-fonte">
        <p>
          Dados publicados pelo <a href={perfil.urlOficial} target="_blank" rel="noopener noreferrer">Ranking dos Políticos ↗</a>;
          o King&apos;s Legis não calcula nem altera notas e posições.
          {perfil.atualizadoEm && <> Última apuração informada: {perfil.atualizadoEm.split("-").reverse().join("/")}.</>}
          {" "}
          <a href="https://ranking.org.br/criterios-e-metodologia" target="_blank" rel="noopener noreferrer">Critérios e metodologia ↗</a>
        </p>
      </footer>
    </div>
  );
}
