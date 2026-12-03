"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";

import { Escolha, type Opcao } from "@/components/filtros/escolha";
import { CriteriosNota } from "@/components/ranking/criterios-nota";
import type { ComposicaoAno } from "@/lib/ranking-perfil";
import { Variacao } from "@/components/ranking/perfil-ranking";

interface OpcaoRanking {
  id: number;
  nome: string;
  sigla: string;
}

interface PessoaRanking {
  id: number;
  nome: string;
  cargo: string;
  partido: string;
  situacao: string;
  uf: string;
  slug: string;
  foto: string | null;
  pontuavel: boolean;
  pontuacao?: number;
  posicao?: number;
  variacao?: number;
  criterios?: ComposicaoAno;
}

type Recorte = "geral" | "casa" | "partido" | "estado" | "casa_estado";

const ROTULO_RECORTE: Record<Recorte, string> = {
  geral: "Posição geral",
  casa: "Posição na Casa",
  partido: "Posição no partido",
  estado: "Posição no estado",
  casa_estado: "Posição na Casa, no estado",
};

interface RespostaRanking {
  items: PessoaRanking[];
  pagina: number;
  recorte?: Recorte;
  totalItens?: number;
  totalPaginas: number;
  ufs: OpcaoRanking[];
  partidos: OpcaoRanking[];
  consultadoEm: string;
  fonte: string;
  metodologia: string;
}

const MINUSCULAS = new Set(["de", "da", "do", "das", "dos", "e"]);

/** "SÃO PAULO" → "São Paulo", "RIO GRANDE DO SUL" → "Rio Grande do Sul". */
function nomeEstado(uf: string) {
  return uf
    .toLocaleLowerCase("pt-BR")
    .split(" ")
    .map((p, i) => (i > 0 && MINUSCULAS.has(p) ? p : p.charAt(0).toLocaleUpperCase("pt-BR") + p.slice(1)))
    .join(" ");
}

const CARGOS: Opcao[] = [
  { valor: "todos", rotulo: "Deputados e senadores" },
  { valor: "deputados", rotulo: "Deputados federais" },
  { valor: "senadores", rotulo: "Senadores" },
];

const ANOS: Opcao[] = [
  { valor: "acumulado", rotulo: "Acumulado" },
  { valor: "2026", rotulo: "2026" },
  { valor: "2025", rotulo: "2025" },
  { valor: "2024", rotulo: "2024" },
  { valor: "2023", rotulo: "2023" },
];

function ehResposta(valor: unknown): valor is RespostaRanking {
  if (typeof valor !== "object" || valor === null) return false;
  const dados = valor as Record<string, unknown>;
  return (
    Array.isArray(dados.items) &&
    dados.items.every(
      (item) =>
        typeof item === "object" &&
        item !== null &&
        "id" in item &&
        typeof item.id === "number" &&
        "nome" in item &&
        typeof item.nome === "string" &&
        "cargo" in item &&
        typeof item.cargo === "string" &&
        "partido" in item &&
        typeof item.partido === "string" &&
        "situacao" in item &&
        typeof item.situacao === "string" &&
        "uf" in item &&
        typeof item.uf === "string" &&
        "slug" in item &&
        typeof item.slug === "string" &&
        "foto" in item &&
        (typeof item.foto === "string" || item.foto === null) &&
        "pontuavel" in item &&
        typeof item.pontuavel === "boolean" &&
        (!("pontuacao" in item) || typeof item.pontuacao === "number") &&
        (!("posicao" in item) || typeof item.posicao === "number") &&
        (!("variacao" in item) || typeof item.variacao === "number"),
    ) &&
    typeof dados.pagina === "number" &&
    typeof dados.totalPaginas === "number" &&
    Array.isArray(dados.ufs) &&
    dados.ufs.every(
      (item) =>
        typeof item === "object" &&
        item !== null &&
        "id" in item &&
        typeof item.id === "number" &&
        "nome" in item &&
        typeof item.nome === "string" &&
        "sigla" in item &&
        typeof item.sigla === "string",
    ) &&
    Array.isArray(dados.partidos) &&
    dados.partidos.every(
      (item) =>
        typeof item === "object" &&
        item !== null &&
        "id" in item &&
        typeof item.id === "number" &&
        "nome" in item &&
        typeof item.nome === "string" &&
        "sigla" in item &&
        typeof item.sigla === "string",
    ) &&
    typeof dados.consultadoEm === "string" &&
    typeof dados.fonte === "string" &&
    typeof dados.metodologia === "string"
  );
}

export function RankingPoliticos() {
  const [cargo, setCargo] = useState("todos");
  const [uf, setUf] = useState("todos");
  const [partido, setPartido] = useState("todos");
  const [abertos, setAbertos] = useState<Set<number>>(() => new Set());
  // O ano corrente é o único período em que a entidade publica a variação de posições.
  const [ano, setAno] = useState("2026");
  const [busca, setBusca] = useState("");
  const [pagina, setPagina] = useState(1);
  const [tentativa, setTentativa] = useState(0);
  const [dados, setDados] = useState<RespostaRanking | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");

  useEffect(() => {
    let ativo = true;
    const parametros = new URLSearchParams({
      pagina: String(pagina),
      cargo,
      uf,
      partido,
      ano,
      busca: busca.trim(),
    });
    const atraso = window.setTimeout(() => {
      setCarregando(true);
      setErro("");
      void fetch(`/legis/api/ranking?${parametros}`, { cache: "no-store" })
        .then(async (res) => {
          if (!res.ok) {
            const resposta: unknown = await res.json();
            const mensagem =
              typeof resposta === "object" && resposta !== null && "erro" in resposta
                ? String(resposta.erro)
                : `A consulta ao ranking falhou (${res.status}).`;
            throw new Error(mensagem);
          }
          const resposta: unknown = await res.json();
          if (!ehResposta(resposta)) throw new Error("O serviço do ranking devolveu dados inválidos.");
          return resposta;
        })
        .then((resposta) => {
          if (ativo) setDados(resposta);
        })
        .catch((falha: unknown) => {
          if (!ativo) return;
          console.error("[ranking] Falha ao carregar os resultados.", falha);
          setErro(falha instanceof Error ? falha.message : "Não foi possível carregar o ranking.");
        })
        .finally(() => {
          if (ativo) setCarregando(false);
        });
    }, 250);
    return () => {
      ativo = false;
      window.clearTimeout(atraso);
    };
  }, [cargo, uf, partido, ano, busca, pagina, tentativa]);

  const opcoesUf = useMemo(
    () => [
      { valor: "todos", rotulo: "Todos os estados" },
      ...(dados?.ufs ?? []).map(({ sigla, nome }) => ({ valor: sigla, rotulo: nome })),
    ],
    [dados?.ufs],
  );
  const opcoesPartido = useMemo(
    () => [
      { valor: "todos", rotulo: "Todos os partidos" },
      ...(dados?.partidos ?? []).map(({ id, sigla, nome }) => ({
        valor: String(id),
        rotulo: `${sigla} · ${nome}`,
      })),
    ],
    [dados?.partidos],
  );

  function mudarFiltro(setter: (valor: string) => void, valor: string) {
    setter(valor);
    setPagina(1);
  }

  return (
    <div className="ranking-conteudo">
      <section className="lugar-bloco" aria-labelledby="ranking-filtros-titulo">
        <h2 id="ranking-filtros-titulo">Filtrar classificação</h2>
        <div className="ranking-filtros">
          <label>
            <span>Buscar parlamentar</span>
            <input
              type="search"
              value={busca}
              onChange={(event) => mudarFiltro(setBusca, event.target.value)}
              placeholder="Digite o nome"
              autoComplete="off"
            />
          </label>
          <Escolha
            nome="cargo"
            rotulo="Casa legislativa"
            opcoes={CARGOS}
            valor={cargo}
            aoEscolher={(valor) => mudarFiltro(setCargo, valor)}
          />
          <Escolha
            nome="uf"
            rotulo="Estado"
            opcoes={opcoesUf}
            valor={uf}
            aoEscolher={(valor) => mudarFiltro(setUf, valor)}
          />
          <Escolha
            nome="partido"
            rotulo="Partido"
            opcoes={opcoesPartido}
            valor={partido}
            aoEscolher={(valor) => mudarFiltro(setPartido, valor)}
          />
          <Escolha
            nome="ano"
            rotulo="Período da nota"
            opcoes={ANOS}
            valor={ano}
            aoEscolher={(valor) => mudarFiltro(setAno, valor)}
          />
        </div>
        <p className="muted small">
          A classificação e as notas são publicadas pelo Ranking dos Políticos. O King&apos;s Legis não calcula nem altera
          pontuações. O ranking cobre deputados federais e senadores; não atribui notas a cargos municipais, estaduais ou
          magistrados.
        </p>
        <p className="muted small">
          <a href="https://ranking.org.br/criterios-e-metodologia" target="_blank" rel="noopener noreferrer">
            Critérios e metodologia da entidade ↗
          </a>
          {" · "}
          <a href="https://ranking.org.br/ranking/politicos/todos/acumulado/1" target="_blank" rel="noopener noreferrer">
            Ranking original ↗
          </a>
          {dados && <> · Consulta em {new Date(dados.consultadoEm).toLocaleDateString("pt-BR")}</>}
        </p>
      </section>

      <section className="lugar-bloco" aria-labelledby="ranking-lista-titulo" aria-busy={carregando}>
        <div className="diretorio-linha">
          <h2 id="ranking-lista-titulo">Do melhor para o menor resultado</h2>
          {dados && (
            <p className="diretorio-conta" aria-live="polite">
              {dados.totalItens !== undefined && <><strong>{dados.totalItens.toLocaleString("pt-BR")}</strong> parlamentares · </>}
              página {dados.pagina} de {dados.totalPaginas}
            </p>
          )}
        </div>
        <p className="muted small rk-legenda">
          {ROTULO_RECORTE[dados?.recorte ?? "geral"]}
          {ano === "acumulado" ? (
            " no acumulado da legislatura. A variação de posições só é publicada nos períodos anuais."
          ) : (
            <>
              {" "}em {ano}. <Variacao valor={1} compacto /> subiu e <Variacao valor={-1} compacto /> caiu desde a apuração
              anterior.
            </>
          )}
        </p>

        {erro && (
          <div className="notice" role="alert">
            <p>{erro}</p>
            <button type="button" className="btn btn-primario" onClick={() => setTentativa((valor) => valor + 1)}>
              Tentar novamente
            </button>
          </div>
        )}
        {carregando && !dados && <p className="muted" role="status">Carregando notas oficiais…</p>}
        {!carregando && dados?.items.length === 0 && <p className="muted" role="status">Nenhum resultado para estes filtros.</p>}

        {dados && dados.items.length > 0 && (
          <ol className="ranking-lista" start={(dados.pagina - 1) * 24 + 1} data-carregando={carregando || undefined}>
            {dados.items.map((pessoa, indice) => {
              const posicao = pessoa.posicao ?? (dados.pagina - 1) * 24 + indice + 1;
              const pontuacao = pessoa.pontuavel ? pessoa.pontuacao : undefined;
              const aberto = abertos.has(pessoa.id);
              return (
                <li key={pessoa.id} className="ranking-item" data-aberto={aberto || undefined}>
                  <Link className="ranking-pessoa" href={`/legis/ranking/${pessoa.slug}`}>
                    <span className="ranking-posicao">
                      <strong aria-label={`Posição ${posicao}`}>{posicao}º</strong>
                      <Variacao valor={pessoa.variacao} compacto />
                    </span>
                    {pessoa.foto ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={pessoa.foto} alt="" loading="lazy" width={56} height={56} />
                    ) : (
                      <span className="ranking-avatar" aria-hidden="true">{pessoa.nome.slice(0, 1)}</span>
                    )}
                    <span className="ranking-detalhes">
                      <strong className="ranking-nome">{pessoa.nome}</strong>
                      <span>{pessoa.cargo} · {pessoa.partido} · {nomeEstado(pessoa.uf)}</span>
                    </span>
                    <span className="ranking-nota">
                      {pontuacao !== undefined ? (
                        <>
                          <strong>{pontuacao.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
                          <span className="ranking-nota-barra" aria-hidden="true">
                            <span style={{ width: `${Math.max(0, Math.min(100, pontuacao * 10))}%` }} />
                          </span>
                        </>
                      ) : (
                        <span>Sem nota</span>
                      )}
                    </span>
                  </Link>
                  {pessoa.criterios && (
                    <button
                      type="button"
                      className="ranking-mais"
                      aria-expanded={aberto}
                      aria-controls={`criterios-${pessoa.id}`}
                      aria-label={`${aberto ? "Ocultar" : "Mostrar"} critérios da nota de ${pessoa.nome}`}
                      onClick={() =>
                        setAbertos((atual) => {
                          const novo = new Set(atual);
                          if (novo.has(pessoa.id)) novo.delete(pessoa.id);
                          else novo.add(pessoa.id);
                          return novo;
                        })
                      }
                    >
                      <span aria-hidden="true">{aberto ? "−" : "+"}</span>
                    </button>
                  )}
                  {pessoa.criterios && aberto && (
                    <div id={`criterios-${pessoa.id}`} className="ranking-criterios">
                      <CriteriosNota composicao={pessoa.criterios} titulo={`Critérios da nota de ${pessoa.criterios.ano}`} />
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        )}

        {dados && dados.totalPaginas > 1 && (
          <nav className="ranking-paginacao" aria-label="Paginação do ranking">
            <button
              type="button"
              className="btn btn-secundario"
              disabled={carregando || pagina <= 1}
              onClick={() => setPagina((valor) => Math.max(1, valor - 1))}
            >
              Anterior
            </button>
            <button
              type="button"
              className="btn btn-secundario"
              disabled={carregando || pagina >= dados.totalPaginas}
              onClick={() => setPagina((valor) => Math.min(dados.totalPaginas, valor + 1))}
            >
              Próxima
            </button>
          </nav>
        )}
      </section>
    </div>
  );
}
