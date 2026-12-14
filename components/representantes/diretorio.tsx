"use client";

import Link from "@/src/compat/link";
import { useDeferredValue, useEffect, useMemo, useState } from "react";

import { Escolha, type Opcao } from "@/components/filtros/escolha";
import type { Parlamentar } from "@/lib/parlamentares";
import { ESTADOS } from "@/lib/brasil";
import type { MunicipioIbge } from "@/lib/ibge";
import { combinarMandatos } from "@/lib/mandatos";
import { ehRespostaMunicipais, expandirMunicipal, type GrupoMunicipal } from "@/lib/municipais";
import {
  DIRETORIO_TRIBUNAIS_CNJ,
  RESOLUCAO_102_CNJ,
  TRIBUNAIS_ESTADUAIS,
} from "@/lib/justica";
import { lerCache, salvarCache } from "./cache";
import { RepresentantesSkeleton } from "./skeleton";
import { TribunalLink } from "./tribunal-link";

interface EleitosResponse {
  eleicao: number;
  inicioMandato: number;
  pessoas: Parlamentar[];
  fonte: string;
}

interface MunicipiosResponse {
  uf: string;
  municipios: MunicipioIbge[];
}

interface EleitosMunicipioResponse {
  uf: string;
  nome: string;
  eleicao: 2024;
  prefeitura: Parlamentar[];
  vereadores: Parlamentar[];
  aviso?: string;
}

const CACHE_PARLAMENTARES = "kings-legis:representantes:parlamentares:v1";
const CACHE_ELEITOS_2022 = "kings-legis:representantes:eleitos:2022:v2";
const CACHE_ELEITOS_2026 = "kings-legis:representantes:eleitos:2026:v2";
const CACHE_MUNICIPIOS = "kings-legis:representantes:municipios:v1";
const CACHE_MUNICIPIO = "kings-legis:representantes:municipio:v1";
const CACHE_MINISTROS = "kings-legis:representantes:ministros:v1";
const CACHE_PARLAMENTARES_MS = 6 * 60 * 60 * 1000;
const CACHE_ELEITOS_MS = 24 * 60 * 60 * 1000;
const CACHE_MUNICIPIOS_MS = 30 * 24 * 60 * 60 * 1000;
const CACHE_MUNICIPIO_MS = 7 * 24 * 60 * 60 * 1000;
const CACHE_MINISTROS_MS = 24 * 60 * 60 * 1000;

interface MinistroApi {
  id: string;
  nome: string;
  tribunal: "STF" | "STJ" | "TSE";
  feminino: boolean;
  funcao?: string;
  foto: string;
  urlOficial: string;
  perfilId?: string;
}

function ehListaMinistros(valor: unknown): valor is MinistroApi[] {
  return (
    Array.isArray(valor) &&
    valor.every(
      (m) => ehRegistro(m) && typeof m.id === "string" && typeof m.nome === "string" && typeof m.tribunal === "string" && typeof m.foto === "string",
    )
  );
}

/** Ministros dos tribunais superiores no formato dos cartões de pessoas. */
function ministroParaPessoa(m: MinistroApi): Parlamentar {
  return {
    id: `ministro-${m.id}`,
    nome: m.nome,
    partido: "",
    uf: "BR",
    cargo: `Ministro(a) do ${m.tribunal}`,
    foto: m.foto,
    url: m.urlOficial,
    perfil: `/legis/ministros/${m.perfilId ?? m.id}`,
    detalhe: `${m.feminino ? "Ministra" : "Ministro"} do ${m.tribunal}${m.funcao ? ` · ${m.funcao}` : ""}`,
  };
}

function iniciais(nome: string) {
  const partes = nome.split(" ").filter((p) => p.length > 2);
  return `${partes[0]?.[0] ?? ""}${partes.at(-1)?.[0] ?? ""}`.toUpperCase();
}

const CARGOS = [
  { valor: "todos", rotulo: "Todos os cargos" },
  { valor: "Presidente(a)", rotulo: "Presidente" },
  { valor: "Vice-presidente(a)", rotulo: "Vice-presidente" },
  { valor: "Ministro(a) do STF", rotulo: "Ministro do STF" },
  { valor: "Ministro(a) do STJ", rotulo: "Ministro do STJ" },
  { valor: "Ministro(a) do TSE", rotulo: "Ministro do TSE" },
  { valor: "Senador(a)", rotulo: "Senador" },
  { valor: "Deputado(a) federal", rotulo: "Deputado federal" },
  { valor: "Governador(a)", rotulo: "Governador" },
  { valor: "Vice-governador(a)", rotulo: "Vice-governador" },
  { valor: "Deputado(a) estadual", rotulo: "Deputado estadual" },
  { valor: "Deputado(a) distrital", rotulo: "Deputado distrital" },
  { valor: "Prefeito(a)", rotulo: "Prefeito" },
  { valor: "Vice-prefeito(a)", rotulo: "Vice-prefeito" },
  { valor: "Vereador(a)", rotulo: "Vereador" },
] as const;

/** Na lista geral, Presidência e tribunais superiores vêm antes; o resto segue em ordem alfabética. */
const DESTAQUE: Record<string, number> = {
  "Presidente(a)": 0,
  "Vice-presidente(a)": 1,
  "Ministro(a) do STF": 2,
  "Ministro(a) do STJ": 3,
  "Ministro(a) do TSE": 4,
};

/** Cartões exibidos por vez: há UFs com milhares de vereadores. */
const POR_PAGINA = 120;

const OPCOES_ESTADO: Opcao[] = [
  { valor: "todos", rotulo: "Todos os estados" },
  ...ESTADOS.map((estado) => ({ valor: estado.uf, rotulo: estado.nome, detalhe: estado.uf })),
];
const OPCOES_CARGO: Opcao[] = CARGOS.map(({ valor, rotulo }) => ({ valor, rotulo }));

const normalizar = (texto: string) => texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

function periodoMandato(pessoa: Parlamentar) {
  if (pessoa.anoEleicao === undefined) return "";
  if (pessoa.anoInicioMandato === undefined || pessoa.anoFimMandato === undefined) {
    return ` · eleito em ${pessoa.anoEleicao}`;
  }
  return ` · eleito em ${pessoa.anoEleicao}, mandato ${pessoa.anoInicioMandato}–${pessoa.anoFimMandato}`;
}

function ehRegistro(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === "object" && valor !== null;
}

function ehListaParlamentares(valor: unknown): valor is Parlamentar[] {
  return (
    Array.isArray(valor) &&
    valor.every(
      (pessoa) =>
        ehRegistro(pessoa) &&
        typeof pessoa.id === "string" &&
        typeof pessoa.nome === "string" &&
        typeof pessoa.partido === "string" &&
        typeof pessoa.uf === "string" &&
        typeof pessoa.cargo === "string" &&
        typeof pessoa.foto === "string" &&
        typeof pessoa.url === "string",
    )
  );
}

function ehRespostaParlamentares(valor: unknown): valor is { parlamentares: Parlamentar[] } {
  return ehRegistro(valor) && ehListaParlamentares(valor.parlamentares);
}

function ehRespostaEleitos(valor: unknown, ano: number): valor is EleitosResponse {
  return (
    ehRegistro(valor) &&
    valor.eleicao === ano &&
    typeof valor.inicioMandato === "number" &&
    ehListaParlamentares(valor.pessoas) &&
    typeof valor.fonte === "string"
  );
}

function ehListaMunicipios(valor: unknown): valor is MunicipioIbge[] {
  return (
    Array.isArray(valor) &&
    valor.every((municipio) => ehRegistro(municipio) && typeof municipio.id === "string" && typeof municipio.nome === "string")
  );
}

function ehRespostaMunicipios(valor: unknown): valor is MunicipiosResponse {
  return ehRegistro(valor) && typeof valor.uf === "string" && ehListaMunicipios(valor.municipios);
}

function ehRespostaEleitosMunicipio(valor: unknown): valor is EleitosMunicipioResponse {
  return (
    ehRegistro(valor) &&
    typeof valor.uf === "string" &&
    typeof valor.nome === "string" &&
    valor.eleicao === 2024 &&
    ehListaParlamentares(valor.prefeitura) &&
    ehListaParlamentares(valor.vereadores) &&
    (valor.aviso === undefined || typeof valor.aviso === "string")
  );
}

/** Um só Collator: com dezenas de milhares de nomes, localeCompare por par fica lento. */
const ORDEM_NOMES = new Intl.Collator("pt-BR");

let requisicaoParlamentares: Promise<Parlamentar[]> | null = null;
/** Listas municipais da sessão: grandes demais para o localStorage, a CDN guarda a resposta. */
const requisicoesMunicipais = new Map<string, Promise<Parlamentar[]>>();

function buscarListaMunicipal(uf: string, grupo: GrupoMunicipal, renovar: boolean) {
  const chave = `${uf}:${grupo}`;
  const emCache = requisicoesMunicipais.get(chave);
  if (emCache && !renovar) return emCache;
  const requisicao = fetch(`/legis/api/municipais/${uf}?grupo=${grupo}`, { cache: "no-store" }).then(async (res) => {
    if (!res.ok) throw new Error(`Eleitos municipais (${grupo}) de ${uf}: ${res.status}`);
    const dados: unknown = await res.json();
    if (!ehRespostaMunicipais(dados) || dados.uf !== uf || dados.grupo !== grupo) {
      throw new Error("Resposta inválida da API de eleitos municipais.");
    }
    return dados.linhas.map(expandirMunicipal);
  });
  requisicao.catch(() => requisicoesMunicipais.delete(chave));
  requisicoesMunicipais.set(chave, requisicao);
  return requisicao;
}
const requisicoesEleitos = new Map<number, Promise<EleitosResponse>>();

function buscarListaParlamentares() {
  if (!requisicaoParlamentares) {
    requisicaoParlamentares = fetch("/legis/api/parlamentares", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error(`Parlamentares: ${res.status}`);
        const dados: unknown = await res.json();
        if (!ehRespostaParlamentares(dados)) throw new Error("Resposta inválida da API de parlamentares.");
        return dados.parlamentares;
      })
      .finally(() => {
        requisicaoParlamentares = null;
      });
  }
  return requisicaoParlamentares;
}

function buscarListaEleitos(ano: 2022 | 2026) {
  const emCurso = requisicoesEleitos.get(ano);
  if (emCurso) return emCurso;
  const requisicao = fetch(`/legis/api/eleitos/${ano}`, { cache: "no-store" })
    .then(async (res) => {
      if (!res.ok) throw new Error(`Eleitos de ${ano}: ${res.status}`);
      const dados: unknown = await res.json();
      if (!ehRespostaEleitos(dados, ano)) throw new Error(`Resposta inválida da API de eleitos de ${ano}.`);
      return dados;
    })
    .finally(() => {
      requisicoesEleitos.delete(ano);
    });
  requisicoesEleitos.set(ano, requisicao);
  return requisicao;
}

function resultado<T>(promessa: Promise<T>) {
  return promessa.then(
    (dados) => ({ sucesso: true as const, dados }),
    (erro: unknown) => ({ sucesso: false as const, erro }),
  );
}

export type CargoFiltro = (typeof CARGOS)[number]["valor"];

interface PropsDiretorio {
  parlamentaresInicial: Parlamentar[];
  /** Cargo filtrado, quando controlado de fora (pela teia de "Quem decide"). */
  cargo?: CargoFiltro;
  aoMudarCargo?: (cargo: CargoFiltro) => void;
}

export function DiretorioRepresentantes({ parlamentaresInicial = [], cargo: cargoExterno, aoMudarCargo }: PropsDiretorio) {
  const [parlamentares, setParlamentares] = useState<Parlamentar[] | null>(parlamentaresInicial);
  const [eleitos2022, setEleitos2022] = useState<EleitosResponse | null>(null);
  const [eleitos2026, setEleitos2026] = useState<EleitosResponse | null>(null);
  const [falhaCongresso, setFalhaCongresso] = useState(false);
  const [falhaEleitos2022, setFalhaEleitos2022] = useState(false);
  const [falhaEleitos2026, setFalhaEleitos2026] = useState(false);
  const [carregando, setCarregando] = useState(parlamentaresInicial.length === 0);
  const [atualizando, setAtualizando] = useState(false);
  const [tentativa, setTentativa] = useState(0);
  const [busca, setBusca] = useState("");
  const [uf, setUf] = useState("");
  const [cargoInterno, setCargoInterno] = useState<CargoFiltro>("todos");
  const cargo = cargoExterno ?? cargoInterno;
  const setCargo = (valor: CargoFiltro) => {
    setCargoInterno(valor);
    aoMudarCargo?.(valor);
  };
  const [municipios, setMunicipios] = useState<MunicipioIbge[]>([]);
  const [municipio, setMunicipio] = useState("");
  const [carregandoMunicipios, setCarregandoMunicipios] = useState(false);
  const [falhaMunicipios, setFalhaMunicipios] = useState(false);
  const [eleitosMunicipio, setEleitosMunicipio] = useState<EleitosMunicipioResponse | null>(null);
  const [carregandoMunicipio, setCarregandoMunicipio] = useState(false);
  const [falhaMunicipio, setFalhaMunicipio] = useState(false);
  const [municipais, setMunicipais] = useState<Record<string, Parlamentar[]>>({});
  const [carregandoMunicipais, setCarregandoMunicipais] = useState(false);
  const [falhaMunicipais, setFalhaMunicipais] = useState(false);
  const [ministros, setMinistros] = useState<Parlamentar[]>([]);
  const [falhaMinistros, setFalhaMinistros] = useState(false);

  useEffect(() => {
    let ativo = true;
    setFalhaMinistros(false);
    const cache = lerCache(CACHE_MINISTROS, ehListaMinistros);
    if (cache) setMinistros(cache.dados.map(ministroParaPessoa));
    if (cache && tentativa === 0 && Date.now() - cache.salvoEm < CACHE_MINISTROS_MS) return () => {
      ativo = false;
    };
    void fetch("/legis/api/ministros", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error(`Ministros: ${res.status}`);
        const dados: unknown = await res.json();
        const lista = ehRegistro(dados) ? dados.ministros : null;
        if (!ehListaMinistros(lista)) throw new Error("Resposta inválida da API de ministros.");
        return lista;
      })
      .then((lista) => {
        if (!ativo) return;
        setMinistros(lista.map(ministroParaPessoa));
        salvarCache(CACHE_MINISTROS, lista);
      })
      .catch((erro: unknown) => {
        if (!ativo) return;
        console.error("[representantes] Falha ao carregar ministros dos tribunais superiores.", erro);
        setFalhaMinistros(true);
      });
    return () => {
      ativo = false;
    };
  }, [tentativa]);

  // Sem município escolhido, prefeituras e câmaras vêm da UF inteira ou do país todo.
  const semMunicipios = uf === "DF";
  const gruposMunicipais: GrupoMunicipal[] =
    municipio || semMunicipios
      ? []
      : cargo === "Vereador(a)"
        ? ["vereadores"]
        : cargo === "Prefeito(a)" || cargo === "Vice-prefeito(a)"
          ? ["prefeitura"]
          : cargo === "todos"
            ? ["prefeitura", "vereadores"]
            : [];
  const chavesMunicipais = gruposMunicipais.map((grupo) => `${uf || "BR"}:${grupo}`);
  const assinaturaMunicipal = chavesMunicipais.join(",");

  useEffect(() => {
    let ativo = true;
    setFalhaMunicipais(false);
    const chaves = assinaturaMunicipal ? assinaturaMunicipal.split(",") : [];
    if (chaves.length === 0) {
      setCarregandoMunicipais(false);
      return () => {
        ativo = false;
      };
    }
    setCarregandoMunicipais(true);
    // Prefeituras primeiro (lista menor); câmaras em seguida, sem bloquear a primeira.
    void chaves
      .reduce<Promise<void>>(
        (anterior, chave) =>
          anterior.then(async () => {
            const [sigla, grupo] = chave.split(":") as [string, GrupoMunicipal];
            try {
              const pessoas = await buscarListaMunicipal(sigla, grupo, tentativa > 0);
              if (ativo) setMunicipais((atual) => ({ ...atual, [chave]: pessoas }));
            } catch (erro) {
              if (!ativo) return;
              console.error(`[representantes] Falha ao carregar ${chave}.`, erro);
              setFalhaMunicipais(true);
            }
          }),
        Promise.resolve(),
      )
      .finally(() => {
        if (ativo) setCarregandoMunicipais(false);
      });
    return () => {
      ativo = false;
    };
  }, [assinaturaMunicipal, tentativa]);

  const [limite, setLimite] = useState(POR_PAGINA);
  useEffect(() => setLimite(POR_PAGINA), [uf, cargo, busca, municipio]);

  const listaMunicipal = useMemo(
    () => (assinaturaMunicipal ? assinaturaMunicipal.split(",") : []).flatMap((chave) => municipais[chave] ?? []),
    [assinaturaMunicipal, municipais],
  );
  const municipaisCarregados = new Set(chavesMunicipais.filter((chave) => municipais[chave]).map((c) => c.split(":")[1]));

  useEffect(() => {
    let ativo = true;
    setFalhaCongresso(false);
    setFalhaEleitos2022(false);
    setFalhaEleitos2026(false);
    const cacheCongresso = lerCache(CACHE_PARLAMENTARES, ehListaParlamentares);
    const cache2022 = lerCache(CACHE_ELEITOS_2022, (dados): dados is EleitosResponse => ehRespostaEleitos(dados, 2022));
    const cache2026 = lerCache(CACHE_ELEITOS_2026, (dados): dados is EleitosResponse => ehRespostaEleitos(dados, 2026));
    const agora = Date.now();
    const buscarCongresso =
      tentativa > 0 || !cacheCongresso || agora - cacheCongresso.salvoEm >= CACHE_PARLAMENTARES_MS;
    const buscar2022 = tentativa > 0 || !cache2022 || agora - cache2022.salvoEm >= CACHE_ELEITOS_MS;
    const buscar2026 = tentativa > 0 || !cache2026 || agora - cache2026.salvoEm >= CACHE_ELEITOS_MS;
    const temCache = Boolean(cacheCongresso || cache2022 || cache2026);

    setParlamentares((atual) => cacheCongresso?.dados ?? atual ?? []);
    setEleitos2022((atual) => cache2022?.dados ?? atual);
    setEleitos2026((atual) => cache2026?.dados ?? atual);
    setCarregando(!temCache);
    setAtualizando(temCache && (buscarCongresso || buscar2022 || buscar2026));

    const atualizar = async () => {
      const [congresso, resultado2022, resultado2026] = await Promise.all([
        buscarCongresso ? resultado(buscarListaParlamentares()) : Promise.resolve(null),
        buscar2022 ? resultado(buscarListaEleitos(2022)) : Promise.resolve(null),
        buscar2026 ? resultado(buscarListaEleitos(2026)) : Promise.resolve(null),
      ]);
      if (!ativo) return;

      if (congresso) {
        if (congresso.sucesso) {
          setParlamentares(congresso.dados);
          salvarCache(CACHE_PARLAMENTARES, congresso.dados);
        } else {
          console.error("[representantes] Falha ao atualizar Câmara e Senado.", congresso.erro);
          setParlamentares((atual) => atual ?? []);
          setFalhaCongresso(true);
        }
      }

      if (resultado2022) {
        if (resultado2022.sucesso) {
          setEleitos2022(resultado2022.dados);
          salvarCache(CACHE_ELEITOS_2022, resultado2022.dados);
        } else {
          console.error("[representantes] Falha ao carregar o snapshot eleitoral de 2022.", resultado2022.erro);
          setFalhaEleitos2022(true);
        }
      }

      if (resultado2026) {
        if (resultado2026.sucesso) {
          setEleitos2026(resultado2026.dados);
          salvarCache(CACHE_ELEITOS_2026, resultado2026.dados);
        } else {
          console.error("[representantes] Falha ao carregar o snapshot eleitoral de 2026.", resultado2026.erro);
          setFalhaEleitos2026(true);
        }
      }

      setCarregando(false);
      setAtualizando(false);
    };

    void atualizar();
    return () => {
      ativo = false;
    };
  }, [tentativa]);

  useEffect(() => {
    let ativo = true;
    setMunicipio("");
    setMunicipios([]);
    setEleitosMunicipio(null);
    setFalhaMunicipios(false);
    setFalhaMunicipio(false);

    if (!uf || uf === "DF") {
      setCarregandoMunicipios(false);
      return () => {
        ativo = false;
      };
    }

    const chave = `${CACHE_MUNICIPIOS}:${uf}`;
    const cache = lerCache(chave, ehListaMunicipios);
    const buscar = tentativa > 0 || !cache || Date.now() - cache.salvoEm >= CACHE_MUNICIPIOS_MS;
    setMunicipios(cache?.dados ?? []);
    setCarregandoMunicipios(!cache);
    if (!buscar) return () => {
      ativo = false;
    };

    void fetch(`/legis/api/ibge/municipios-lista/${uf}`, { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error(`IBGE municípios de ${uf}: ${res.status}`);
        const dados: unknown = await res.json();
        if (!ehRespostaMunicipios(dados) || dados.uf !== uf) throw new Error("Resposta inválida da API do IBGE.");
        return dados.municipios;
      })
      .then((dados) => {
        if (!ativo) return;
        setMunicipios(dados);
        salvarCache(chave, dados);
      })
      .catch((erro: unknown) => {
        if (!ativo) return;
        console.error(`[representantes] Falha ao carregar municípios de ${uf}.`, erro);
        setFalhaMunicipios(true);
      })
      .finally(() => {
        if (ativo) setCarregandoMunicipios(false);
      });

    return () => {
      ativo = false;
    };
  }, [uf, tentativa]);

  useEffect(() => {
    let ativo = true;
    setEleitosMunicipio(null);
    setFalhaMunicipio(false);
    if (!uf || !municipio) {
      setCarregandoMunicipio(false);
      return () => {
        ativo = false;
      };
    }

    const chave = `${CACHE_MUNICIPIO}:${uf}:${encodeURIComponent(municipio)}`;
    const validar = (dados: unknown): dados is EleitosMunicipioResponse =>
      ehRespostaEleitosMunicipio(dados) && dados.uf === uf && dados.nome === municipio;
    const cache = lerCache(chave, validar);
    const buscar = tentativa > 0 || !cache || Date.now() - cache.salvoEm >= CACHE_MUNICIPIO_MS;
    setEleitosMunicipio(cache?.dados ?? null);
    setCarregandoMunicipio(!cache);
    if (!buscar) return () => {
      ativo = false;
    };

    const url = `/legis/api/municipio/${uf}?nome=${encodeURIComponent(municipio)}`;
    void fetch(url, { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error(`TSE município ${municipio}/${uf}: ${res.status}`);
        const dados: unknown = await res.json();
        if (!validar(dados)) throw new Error("Resposta inválida da API eleitoral municipal.");
        return dados;
      })
      .then((dados) => {
        if (!ativo) return;
        setEleitosMunicipio(dados);
        salvarCache(chave, dados);
      })
      .catch((erro: unknown) => {
        if (!ativo) return;
        console.error(`[representantes] Falha ao carregar eleitos de ${municipio}/${uf}.`, erro);
        setFalhaMunicipio(true);
      })
      .finally(() => {
        if (ativo) setCarregandoMunicipio(false);
      });

    return () => {
      ativo = false;
    };
  }, [uf, municipio, tentativa]);

  const pessoasBase = useMemo(() => {
    const cargosAtuais = new Set([
      "Presidente(a)",
      "Vice-presidente(a)",
      "Governador(a)",
      "Vice-governador(a)",
      "Deputado(a) estadual",
      "Deputado(a) distrital",
    ]);
    const estaduaisAtuais = (eleitos2022?.pessoas ?? []).filter((pessoa) => cargosAtuais.has(pessoa.cargo));
    const municipais = [
      ...(eleitosMunicipio?.prefeitura ?? []),
      ...(eleitosMunicipio?.vereadores ?? []),
      ...listaMunicipal,
    ];
    return [
      ...combinarMandatos([...(parlamentares ?? []), ...estaduaisAtuais, ...municipais], eleitos2026?.pessoas ?? []),
      ...ministros,
    ];
  }, [parlamentares, eleitos2022, eleitos2026, eleitosMunicipio, listaMunicipal, ministros]);

  // Ordena e normaliza uma vez; a busca só filtra (são dezenas de milhares de nomes).
  const indice = useMemo(
    () =>
      pessoasBase
        .map((pessoa) => ({ pessoa, nome: normalizar(pessoa.nome) }))
        .sort(
          (a, b) =>
            (DESTAQUE[a.pessoa.cargo] ?? 9) - (DESTAQUE[b.pessoa.cargo] ?? 9) ||
            ORDEM_NOMES.compare(a.pessoa.nome, b.pessoa.nome) ||
            ORDEM_NOMES.compare(a.pessoa.uf, b.pessoa.uf),
        ),
    [pessoasBase],
  );
  const buscaAdiada = useDeferredValue(busca);

  const pessoas = useMemo(() => {
    const termo = normalizar(buscaAdiada.trim());
    const lista: Parlamentar[] = [];
    for (const { pessoa, nome } of indice) {
      if (uf && pessoa.uf !== uf) continue;
      if (cargo !== "todos" && pessoa.cargo !== cargo) continue;
      if (termo && !nome.includes(termo)) continue;
      lista.push(pessoa);
    }
    return lista;
  }, [indice, uf, cargo, buscaAdiada]);

  if (carregando) return <RepresentantesSkeleton />;

  const temRepresentantes = Boolean(parlamentares?.length || eleitos2022?.pessoas.length || eleitos2026?.pessoas.length);

  if (falhaCongresso && falhaEleitos2022 && falhaEleitos2026 && !temRepresentantes) {
    return (
      <div className="notice" role="alert">
        <p>Não foi possível carregar os representantes agora.</p>
        <button type="button" className="btn btn-primario" onClick={() => setTentativa((n) => n + 1)}>
          Tentar novamente
        </button>
      </div>
    );
  }

  const tribunalAtual = TRIBUNAIS_ESTADUAIS.find((tribunal) => tribunal.uf === uf);
  const cargosEstaduais = new Set([
    "Presidente(a)",
    "Vice-presidente(a)",
    "Governador(a)",
    "Vice-governador(a)",
    "Deputado(a) estadual",
    "Deputado(a) distrital",
  ]);
  const dadosAtuais = [
    ...(parlamentares ?? []),
    ...(eleitos2022?.pessoas ?? []).filter((pessoa) => cargosEstaduais.has(pessoa.cargo)),
  ].filter((pessoa) => !uf || pessoa.uf === uf);
  const dadosFuturos = (eleitos2026?.pessoas ?? []).filter((pessoa) => !uf || pessoa.uf === uf);
  const quantidade = (lista: Parlamentar[], nomeCargo: string) =>
    lista.filter((pessoa) => pessoa.cargo === nomeCargo).length;
  const opcoesMunicipio: Opcao[] = [
    { valor: "todos", rotulo: "Selecione um município" },
    ...municipios.map((local) => ({ valor: local.nome, rotulo: local.nome })),
  ];

  return (
    <div className="representantes-conteudo">
      {atualizando && (
        <p className="representantes-atualizando" role="status">
          Atualizando dados em segundo plano…
        </p>
      )}
      <section className="lugar-bloco" aria-labelledby="representantes-lista-titulo">
        {(falhaCongresso || falhaEleitos2022 || falhaEleitos2026) && (
          <div className="notice" role="status">
            <p>
              {falhaCongresso && "Câmara e Senado não responderam. "}
              {falhaEleitos2022 && "Não foi possível carregar o snapshot eleitoral de 2022. "}
              {falhaEleitos2026 && "Não foi possível carregar os eleitos de 2026. "}
              Os últimos dados salvos continuam disponíveis quando há cache.
            </p>
            <button
              type="button"
              className="btn btn-primario"
              disabled={atualizando}
              onClick={() => setTentativa((n) => n + 1)}
            >
              {atualizando ? "Atualizando…" : "Tentar novamente"}
            </button>
          </div>
        )}
        <div className="representantes-filtros">
          <label>
            <span>Buscar por nome</span>
            <input
              type="search"
              value={busca}
              onChange={(event) => setBusca(event.target.value)}
              placeholder="Digite o nome"
              autoComplete="off"
              aria-label="Buscar pessoas por nome"
            />
          </label>
          <Escolha
            nome="estado"
            rotulo="Estado"
            opcoes={OPCOES_ESTADO}
            valor={uf || "todos"}
            aoEscolher={(valor) => setUf(valor === "todos" ? "" : valor)}
          />
          <Escolha
            nome="cargo"
            rotulo="Cargo"
            opcoes={OPCOES_CARGO}
            valor={cargo}
            aoEscolher={(valor) => {
              const opcao = CARGOS.find((item) => item.valor === valor);
              if (opcao) setCargo(opcao.valor);
            }}
          />
          {uf && uf !== "DF" && (
            <Escolha
              nome="municipio"
              rotulo="Município (mandatos 2025–2028)"
              opcoes={opcoesMunicipio}
              valor={municipio || "todos"}
              aoEscolher={(valor) => setMunicipio(valor === "todos" ? "" : valor)}
            />
          )}
        </div>

        {carregandoMunicipios && <p className="muted" role="status">Carregando municípios do IBGE…</p>}
        {falhaMunicipios && (
          <div className="notice" role="status">
            <p>Não foi possível carregar os municípios desta UF.</p>
            <button type="button" className="btn btn-primario" disabled={atualizando} onClick={() => setTentativa((n) => n + 1)}>
              Tentar novamente
            </button>
          </div>
        )}

        <div className="representantes-resumo">
          <details className="representantes-sanfona">
            <summary className="diretorio-linha">
              <h3 id="representantes-contagem-atual">Mandatos em exercício durante 2026</h3>
              <span className="muted small">Eleições federais e estaduais de 2022</span>
              <span className="representantes-sanfona-icone" aria-hidden="true" />
            </summary>
            <ul className="representantes-contagem">
              {[
                ...(uf
                  ? []
                  : ([
                      ["Presidente", quantidade(dadosAtuais, "Presidente(a)")],
                      ["Vice-presidente", quantidade(dadosAtuais, "Vice-presidente(a)")],
                    ] as const)),
                ["Deputados federais", quantidade(dadosAtuais, "Deputado(a) federal")],
                ["Senadores", quantidade(dadosAtuais, "Senador(a)")],
                ["Governadores", quantidade(dadosAtuais, "Governador(a)")],
                ["Vice-governadores", quantidade(dadosAtuais, "Vice-governador(a)")],
                ["Deputados estaduais", quantidade(dadosAtuais, "Deputado(a) estadual")],
                ["Deputados distritais", quantidade(dadosAtuais, "Deputado(a) distrital")],
                ...(uf || ministros.length === 0
                  ? []
                  : ([
                      ["Ministros do STF", quantidade(ministros, "Ministro(a) do STF")],
                      ["Ministros do STJ", quantidade(ministros, "Ministro(a) do STJ")],
                      ["Ministros do TSE", quantidade(ministros, "Ministro(a) do TSE")],
                    ] as const)),
              ].map(([rotulo, total]) => (
                <li key={rotulo}>
                  <strong>{total}</strong>
                  <span>{rotulo}</span>
                </li>
              ))}
              {!municipio && listaMunicipal.length > 0 && (
                <>
                  {municipaisCarregados.has("prefeitura") && (
                    <>
                      <li><strong>{quantidade(listaMunicipal, "Prefeito(a)").toLocaleString("pt-BR")}</strong><span>Prefeitos ({uf || "Brasil"}, 2024)</span></li>
                      <li><strong>{quantidade(listaMunicipal, "Vice-prefeito(a)").toLocaleString("pt-BR")}</strong><span>Vice-prefeitos ({uf || "Brasil"}, 2024)</span></li>
                    </>
                  )}
                  {municipaisCarregados.has("vereadores") && (
                    <li><strong>{quantidade(listaMunicipal, "Vereador(a)").toLocaleString("pt-BR")}</strong><span>Vereadores ({uf || "Brasil"}, 2024)</span></li>
                  )}
                </>
              )}
              {municipio && (
                <>
                  <li><strong>{quantidade(eleitosMunicipio?.prefeitura ?? [], "Prefeito(a)")}</strong><span>Prefeitos</span></li>
                  <li><strong>{quantidade(eleitosMunicipio?.prefeitura ?? [], "Vice-prefeito(a)")}</strong><span>Vice-prefeitos</span></li>
                  <li><strong>{eleitosMunicipio?.vereadores.length ?? 0}</strong><span>Vereadores</span></li>
                </>
              )}
            </ul>
          </details>
          <details className="representantes-sanfona">
            <summary className="diretorio-linha">
              <h3 id="representantes-contagem-futura">Eleitos em 2026</h3>
              <span className="muted small">Mandatos começam em 2027</span>
              <span className="representantes-sanfona-icone" aria-hidden="true" />
            </summary>
            <ul className="representantes-contagem">
              {[
                ...(uf
                  ? []
                  : ([
                      ["Presidente", quantidade(dadosFuturos, "Presidente(a)")],
                      ["Vice-presidente", quantidade(dadosFuturos, "Vice-presidente(a)")],
                    ] as const)),
                ["Deputados federais", quantidade(dadosFuturos, "Deputado(a) federal")],
                ["Senadores", quantidade(dadosFuturos, "Senador(a)")],
                ["Governadores", quantidade(dadosFuturos, "Governador(a)")],
                ["Vice-governadores", quantidade(dadosFuturos, "Vice-governador(a)")],
                ["Deputados estaduais", quantidade(dadosFuturos, "Deputado(a) estadual")],
                ["Deputados distritais", quantidade(dadosFuturos, "Deputado(a) distrital")],
              ].map(([rotulo, total]) => (
                <li key={rotulo}>
                  <strong>{total}</strong>
                  <span>{rotulo}</span>
                </li>
              ))}
            </ul>
          </details>
        </div>
        <p className="muted small">
          Os resultados eleitorais são registros de eleitos, não um cadastro de substituições posteriores. Prefeitos, vices e
          vereadores eleitos em 2024 entram na lista logo depois dos demais. Os mandatos municipais vão até 2028.
          {eleitos2026 && <> Fonte 2026: <a href={eleitos2026.fonte} target="_blank" rel="noopener noreferrer">TSE</a>.</>}
        </p>

        {semMunicipios && (cargo === "Prefeito(a)" || cargo === "Vice-prefeito(a)" || cargo === "Vereador(a)") && (
          <p className="muted" role="status">O Distrito Federal não tem municípios, prefeitos nem vereadores.</p>
        )}
        {carregandoMunicipais && (
          <p className="muted" role="status">
            Carregando{" "}
            {gruposMunicipais.filter((g) => !municipaisCarregados.has(g)).map((g) => (g === "vereadores" ? "vereadores" : "prefeitos e vices")).join(" e ") || "eleitos municipais"}{" "}
            de {uf || "todo o Brasil"}…{!uf && " (a primeira consulta pode levar alguns minutos)"}
          </p>
        )}
        {falhaMunicipais && (
          <div className="notice" role="status">
            <p>Não foi possível carregar os eleitos municipais de 2024. Os demais dados continuam disponíveis.</p>
            <button type="button" className="btn btn-primario" onClick={() => setTentativa((n) => n + 1)}>
              Tentar novamente
            </button>
          </div>
        )}
        {municipio && carregandoMunicipio && <p className="muted" role="status">Carregando representantes de {municipio}…</p>}
        {municipio && falhaMunicipio && (
          <div className="notice" role="alert">
            <p>Não foi possível carregar os resultados municipais de {municipio}. Os demais dados continuam disponíveis.</p>
            <button type="button" className="btn btn-primario" onClick={() => setTentativa((n) => n + 1)}>
              Tentar novamente
            </button>
          </div>
        )}
        {eleitosMunicipio?.aviso && <p className="muted" role="status">{eleitosMunicipio.aviso}</p>}
        {falhaMinistros && (
          <p className="muted" role="status">
            Os sites do STF e do STJ não responderam agora; os ministros dos tribunais superiores voltam a aparecer na próxima
            consulta.
          </p>
        )}
        {uf && cargo.startsWith("Ministro") && (
          <p className="muted" role="status">Ministros dos tribunais superiores têm atuação nacional: escolha “Todos os estados”.</p>
        )}

        <div className="diretorio-linha">
          <h2 id="representantes-lista-titulo">Pessoas e representantes</h2>
          <p className="diretorio-conta" aria-live="polite">
            <strong>{pessoas.length.toLocaleString("pt-BR")}</strong> {pessoas.length === 1 ? "pessoa" : "pessoas"}
          </p>
        </div>
        {pessoas.length === 0 ? (
          <p className="muted" role="status">Nenhuma pessoa encontrada com esses filtros.</p>
        ) : (
          <ul className="representantes-lista">
            {pessoas.slice(0, limite).map((p) => (
              <li key={p.id} data-cargo={p.cargo} data-uf={p.uf}>
                <Link className="pessoa" href={p.perfil ?? `/legis/politico/${encodeURIComponent(p.id)}`}>
                  {p.foto ? (
                    <img src={p.foto} alt="" loading="lazy" width={72} height={72} />
                  ) : (
                    <span className="pessoa-sem-foto" aria-hidden="true">
                      {iniciais(p.nome)}
                    </span>
                  )}
                  <span className="pessoa-nome">{p.nome}</span>
                  <span className="pessoa-cargo">
                    {p.detalhe ?? (
                      <>
                        {p.cargo} · {p.municipio ? `${p.municipio}/${p.uf}` : p.uf === "BR" ? "Brasil" : p.uf}
                        {periodoMandato(p)}
                      </>
                    )}
                  </span>
                  {p.partido && <span className="pessoa-partido">{p.partido}</span>}
                  <span className="representantes-fonte">Abrir perfil e fontes oficiais</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {pessoas.length > limite && (
          <p className="representantes-mais">
            <button type="button" className="btn" data-representantes-mais onClick={() => setLimite((n) => n + POR_PAGINA * 2)}>
              Mostrar mais ({(pessoas.length - limite).toLocaleString("pt-BR")} restantes)
            </button>
          </p>
        )}
      </section>

      <section className="lugar-bloco" aria-labelledby="tribunais-estaduais-titulo">
        <h2 id="tribunais-estaduais-titulo">Tribunais de Justiça estaduais</h2>
        <p className="muted">
          Consulte os dados de pessoal e as informações públicas diretamente nos portais oficiais dos tribunais e do CNJ.
        </p>
        {tribunalAtual ? (
          <TribunalLink tribunal={tribunalAtual} />
        ) : (
          <ul className="tribunais-lista">
            {TRIBUNAIS_ESTADUAIS.map((tribunal) => (
              <li key={tribunal.uf}>
                <TribunalLink tribunal={tribunal} />
              </li>
            ))}
          </ul>
        )}
        <p className="muted small">
          <a href={RESOLUCAO_102_CNJ} target="_blank" rel="noopener noreferrer">
            Resolução CNJ 102: publicação dos dados de pessoal
          </a>
          {" · "}
          <a href={DIRETORIO_TRIBUNAIS_CNJ} target="_blank" rel="noopener noreferrer">
            Diretório nacional de tribunais do CNJ
          </a>
        </p>
      </section>
    </div>
  );
}
