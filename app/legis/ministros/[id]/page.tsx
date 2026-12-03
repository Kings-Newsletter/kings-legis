import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";

import { AbasPerfil, type AbaPerfil } from "@/components/ranking/abas-perfil";
import {
  NOME_TRIBUNAL,
  buscarBiografia,
  buscarCurriculoStj,
  buscarMinistro,
  cargoMinistro,
  listarMinistros,
  type Ministro,
} from "@/lib/ministros";
import { absoluteUrl } from "@/lib/site";

export const revalidate = 86400;
export const maxDuration = 60;

type Props = { params: Promise<{ id: string }> };

const dataBr = (iso: string) => iso.split("-").reverse().join("/");

async function carregar(id: string) {
  const ministro = await buscarMinistro(decodeURIComponent(id)).catch(() => null);
  if (!ministro) return null;
  // Quem está no TSE vindo do STF ou do STJ tem um perfil só: o do tribunal de origem.
  if (ministro.perfilId) permanentRedirect(`/legis/ministros/${ministro.perfilId}`);
  return ministro;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const m = await carregar(id);
  if (!m) return { title: "Ministro não encontrado" };
  return {
    title: `${m.nome}: ${cargoMinistro(m)}`,
    description: `${cargoMinistro(m)} (${NOME_TRIBUNAL[m.tribunal]}): trajetória, funções atuais e fontes oficiais.`,
    alternates: { canonical: absoluteUrl(`/legis/ministros/${m.id}`) },
  };
}

function iniciais(nome: string) {
  const partes = nome.split(" ").filter((p) => p.length > 2);
  return `${partes[0]?.[0] ?? ""}${partes.at(-1)?.[0] ?? ""}`.toUpperCase();
}

export default async function PaginaMinistro({ params }: Props) {
  const { id } = await params;
  const m = await carregar(id);
  if (!m) notFound();

  const [bio, curriculo, { ministros }] = await Promise.all([
    // No STJ o artigo é procurado pelo nome completo (a lista não consulta a Wikipédia para todos).
    (m.wikipedia ?? (m.tribunal === "STJ" ? m.nome : null))
      ? buscarBiografia(m.wikipedia ?? m.nome).catch(() => null)
      : Promise.resolve(null),
    m.tribunal === "STJ" ? buscarCurriculoStj(m.id.replace(/^stj-/, "")).catch(() => null) : Promise.resolve(null),
    listarMinistros(),
  ]);

  const foto = m.foto || bio?.foto || "";
  const fatos = [
    ...(bio?.campos ?? []).filter((c) => ["Nascimento", "Naturalidade", "Formação", "Indicação", "Antecessor"].includes(c.rotulo)),
    ...(m.naturalidadeUf && !bio?.campos.some((c) => c.rotulo === "Naturalidade") ? [{ rotulo: "Naturalidade", valor: m.naturalidadeUf }] : []),
  ];
  // Funções atuais do currículo oficial do STJ dizem mais que qualquer resumo.
  const funcoesAtuais = curriculo?.secoes.find((s) => /funç(ões|ao) atua/i.test(s.titulo));

  const colegas = ministros.filter((x) => x.tribunal === m.tribunal && x.id !== m.id && !x.perfilId).slice(0, 40);

  const secaoBiografia = bio ? (
    <div className="rk-sobre">
      <article className="rk-texto">
        <h2 className="rk-titulo-secao">Quem é</h2>
        {bio.resumo.map((p, i) => (
          <p key={i}>{p}</p>
        ))}
        {bio.secoes.map((b, i) => (b.tipo === "h" ? <h3 key={i}>{b.texto}</h3> : <p key={i}>{b.texto}</p>))}
        <p className="muted small">
          Fonte:{" "}
          <a href={bio.url} target="_blank" rel="noopener noreferrer">
            Wikipédia, “{bio.titulo}” ↗
          </a>{" "}
          (CC BY-SA 4.0). Leia o artigo completo para referências e contexto.
        </p>
      </article>
      <aside className="rk-lateral">
        {bio.campos.length > 0 && (
          <section className="rk-cartao">
            <h2 className="rk-titulo-secao">Ficha</h2>
            <dl className="partido-ficha">
              {bio.campos.map((c) => (
                <div key={c.rotulo}>
                  <dt>{c.rotulo}</dt>
                  <dd>{c.valor}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}
        <CartaoTribunal m={m} />
      </aside>
    </div>
  ) : null;

  const secaoCurriculo = curriculo?.secoes.length ? (
    <div className="rk-sobre">
      <article className="rk-texto ministro-curriculo">
        {curriculo.secoes.map((s) => (
          <section key={s.titulo}>
            <h2 className="rk-titulo-secao">{s.titulo}</h2>
            {s.itens.length === 1 ? (
              <p>{s.itens[0]}</p>
            ) : (
              <ul>
                {s.itens.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            )}
          </section>
        ))}
        <p className="muted small">
          Fonte:{" "}
          <a href={m.urlOficial} target="_blank" rel="noopener noreferrer">
            currículo oficial no site do STJ ↗
          </a>
        </p>
      </article>
      <aside className="rk-lateral">
        <CartaoTribunal m={m} />
      </aside>
    </div>
  ) : null;

  const secaoColegas = (
    <section>
      <h2 className="rk-titulo-secao">Outros ministros do {m.tribunal}</h2>
      <ul className="representantes-lista">
        {colegas.map((c) => (
          <li key={c.id}>
            <Link className="pessoa" href={`/legis/ministros/${c.id}`}>
              {c.foto ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={c.foto} alt="" loading="lazy" width={72} height={72} />
              ) : (
                <span className="pessoa-sem-foto" aria-hidden="true">{iniciais(c.nome)}</span>
              )}
              <span className="pessoa-nome">{c.nome}</span>
              <span className="pessoa-cargo">
                {cargoMinistro(c)}
                {c.funcao ? ` · ${c.funcao}` : ""}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );

  const candidatas: (AbaPerfil | null)[] = [
    secaoBiografia ? { id: "biografia", rotulo: "Biografia", conteudo: secaoBiografia } : null,
    secaoCurriculo ? { id: "curriculo", rotulo: "Currículo oficial", conteudo: secaoCurriculo } : null,
    colegas.length ? { id: "tribunal", rotulo: `Composição do ${m.tribunal}`, conteudo: secaoColegas } : null,
  ];
  const abas = candidatas.filter((a): a is AbaPerfil => Boolean(a));

  return (
    <div className="container pagina pagina-politico rk-pagina">
      <nav className="politico-volta">
        <Link href="/legis/representantes">← Pessoas</Link>
      </nav>

      <header className="rk-hero politico-hero ministro-hero">
        <div className="rk-identidade">
          {foto ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="rk-foto" src={foto} alt={`Foto de ${m.nome}`} width={112} height={112} />
          ) : (
            <span className="rk-foto rk-foto-vazia" aria-hidden="true">{iniciais(m.nome)}</span>
          )}
          <div className="rk-identidade-texto">
            <span className="eyebrow">
              {cargoMinistro(m)}
              {m.funcao ? ` · ${m.funcao}` : ""}
            </span>
            <h1>{m.nome}</h1>
            <p className="muted small politico-nome-civil">{NOME_TRIBUNAL[m.tribunal]}</p>
            <div className="rk-etiquetas">
              <span className="rk-etiqueta">{m.tribunal}</span>
              {m.tse && m.tribunal !== "TSE" && (
                <span className="rk-etiqueta">
                  {m.feminino ? "Ministra" : "Ministro"} do TSE{m.tse.funcao ? ` · ${m.tse.funcao}` : ""}
                </span>
              )}
              <a className="rk-etiqueta" href={m.urlOficial} target="_blank" rel="noopener noreferrer">
                Página oficial ↗
              </a>
              {bio && (
                <a className="rk-etiqueta" href={bio.url} target="_blank" rel="noopener noreferrer">
                  Wikipédia ↗
                </a>
              )}
            </div>
            {(fatos.length > 0 || funcoesAtuais) && (
              <dl className="rk-contatos">
                {fatos.map((f) => (
                  <div key={f.rotulo}>
                    <dt>{f.rotulo}</dt>
                    <dd>{f.valor}</dd>
                  </div>
                ))}
                {m.tse && (
                  <div>
                    <dt>Mandato no TSE</dt>
                    <dd>
                      {dataBr(m.tse.inicio)} a {dataBr(m.tse.fim)} · {m.tse.bienio}
                    </dd>
                  </div>
                )}
              </dl>
            )}
          </div>
        </div>
        {funcoesAtuais && (
          <div className="ministro-funcoes">
            <h2 className="rk-titulo-secao">Funções atuais</h2>
            <ul>
              {funcoesAtuais.itens.slice(0, 6).map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
          </div>
        )}
      </header>

      {!bio && !curriculo?.secoes.length && abas.length > 0 && (
        <p className="notice">
          O {m.tribunal} ainda não publicou o currículo de {m.nome}, e não há artigo na Wikipédia. Acompanhe a{" "}
          <a href={m.urlOficial} target="_blank" rel="noopener noreferrer">
            página oficial ↗
          </a>
          .
        </p>
      )}
      {abas.length > 0 ? (
        <AbasPerfil abas={abas} rotulo="Seções do perfil do ministro" />
      ) : (
        <p className="notice">
          Não encontramos uma biografia pública para {m.nome} agora. Consulte a{" "}
          <a href={m.urlOficial} target="_blank" rel="noopener noreferrer">
            página oficial do {m.tribunal} ↗
          </a>
          .
        </p>
      )}

      <footer className="rk-fonte politico-fontes">
        <p>
          Fontes: <a href={m.urlOficial} target="_blank" rel="noopener noreferrer">{NOME_TRIBUNAL[m.tribunal]}</a>
          {m.tse && (
            <>
              {" · "}
              <a href="https://www.tse.jus.br/institucional/ministros" target="_blank" rel="noopener noreferrer">
                composição do TSE
              </a>
            </>
          )}
          {bio && (
            <>
              {" · "}
              <a href={bio.url} target="_blank" rel="noopener noreferrer">
                Wikipédia
              </a>
            </>
          )}
          . Só reproduzimos informações públicas sobre a vida profissional e a atuação no cargo.
        </p>
      </footer>
    </div>
  );
}

function CartaoTribunal({ m }: { m: Ministro }) {
  return (
    <section className="rk-cartao">
      <h2 className="rk-titulo-secao">No tribunal</h2>
      <dl className="partido-ficha">
        <div>
          <dt>Tribunal</dt>
          <dd>{NOME_TRIBUNAL[m.tribunal]}</dd>
        </div>
        {m.funcao && (
          <div>
            <dt>Função</dt>
            <dd>{m.funcao}</dd>
          </div>
        )}
        {m.tse && (
          <>
            <div>
              <dt>TSE</dt>
              <dd>
                {m.tse.funcao ?? (m.feminino ? "Ministra efetiva" : "Ministro efetivo")} · vaga do {m.tse.origem === "Jurista" ? "jurista" : m.tse.origem}
              </dd>
            </div>
            <div>
              <dt>Mandato no TSE</dt>
              <dd>
                {dataBr(m.tse.inicio)} a {dataBr(m.tse.fim)} ({m.tse.bienio})
              </dd>
            </div>
          </>
        )}
      </dl>
    </section>
  );
}
