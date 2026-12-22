import Image from "@/src/compat/image";
import Link from "@/src/compat/link";

import { BarraInferior, NavegacaoTopo, PainelExplorar } from "@/components/layout/site-navigation";
import { formatarConsulta } from "@/lib/bancadas";
import { ementaCurta, ultimaVotacaoCamara } from "@/lib/legis/ultima-votacao";
import type { DestaqueMenu } from "@/components/layout/site-navigation";
import { buscarComposicao } from "@/lib/composicao";
import { site } from "@/lib/site";

/** Destaque do painel Explorar. Não segura a página: se a Câmara demorar, o menu sai sem ele. */
async function votacaoParaMenu(): Promise<DestaqueMenu | null> {
  const v = await Promise.race([
    ultimaVotacaoCamara().catch(() => null),
    new Promise<null>((resolve) => setTimeout(() => resolve(null), 1500)),
  ]);
  if (!v) return null;
  const data = new Date(`${v.data}-03:00`);
  return {
    href: v.proposicao.href,
    sigla: v.proposicao.sigla,
    titulo: ementaCurta(v.proposicao.ementa, 110),
    data: Number.isNaN(data.getTime())
      ? null
      : data.toLocaleDateString("pt-BR", { day: "numeric", month: "short", timeZone: "America/Sao_Paulo" }).replace(".", ""),
    aprovada: v.aprovada,
    sim: v.sim,
    nao: v.nao,
  };
}

export async function SiteHeader() {
  const [composicao, votacao] = await Promise.all([buscarComposicao(), votacaoParaMenu()]);
  return (
    <>
      <header className="site-header">
        <div className="container kn-navbar">
          <Link href="/legis" className="wordmark">
            <Image
              src={site.brandMark}
              alt=""
              width={624}
              height={261}
              sizes="48px"
              className="wordmark-logo"
              loading="eager"
            />
            <span>{site.name}</span>
          </Link>
          <NavegacaoTopo />
          <button type="button" className="tema-botao" data-tema-botao aria-label="Mudar para o tema escuro">
            <svg className="tema-lua" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" />
            </svg>
            <svg className="tema-sol" viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="1.75" />
              <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
            </svg>
          </button>
        </div>
        <PainelExplorar votacao={votacao} />
        <div className="faixa-atualizacao">
          <div className="container faixa-linha">
            <span>
              {composicao.origem === "api" ? (
                <>
                  Dados oficiais direto da Câmara e do Senado, consulta em{" "}
                  <strong>{formatarConsulta(composicao.consultadoEm)}</strong>
    </>
            ) : (
              <>
                Câmara e Senado fora do ar agora: mostrando a consulta de{" "}
                <strong>{formatarConsulta(composicao.consultadoEm)}</strong>
              </>
            )}
          </span>
          <Link href="/legis/como-atualizamos">Como atualizamos</Link>
        </div>
      </div>
    </header>
    <BarraInferior />
    </>
  );
}
