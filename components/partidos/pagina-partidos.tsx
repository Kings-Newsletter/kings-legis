"use client";

import Link from "@/src/compat/link";
import { useEffect, useMemo, useState } from "react";

import { ArcoPartidos } from "@/components/home/arco-partidos";
import { SeletorEstado } from "@/components/home/seletor-estado";
import { useComposicao } from "@/components/composicao-contexto";
import { COR_PARTIDO, formatarConsulta } from "@/lib/bancadas";
import { descricaoCampo } from "@/lib/ideologia";
import { ESTADOS } from "@/lib/brasil";
import type { Parlamentar } from "@/lib/parlamentares";
import { PARTIDOS } from "@/lib/partidos";

import { chaveSigla, slugPartido } from "@/lib/partido-slug";
import { LogoPartido } from "./logo-partido";

const PREPOSICAO_UF: Record<string, string> = {
  AC: "no", AM: "no", AP: "no", CE: "no", DF: "no", ES: "no", MA: "no", PA: "no", PI: "no",
  PR: "no", RJ: "no", RN: "no", RS: "no", TO: "no", BA: "na", PB: "na",
};

interface Bancada {
  sigla: string;
  cor: string;
  deputados: Parlamentar[];
  senadores: Parlamentar[];
}

/**
 * Página de partidos: o arco do Congresso (uma bolinha por pessoa, na cor do partido,
 * com a foto ao passar o mouse), filtro por estado e um cartão por partido.
 */
export function PaginaPartidos({ pessoasIniciais = [], ufInicial = "" }: { pessoasIniciais: Parlamentar[]; ufInicial?: string }) {
  const DATA_CONSULTA = formatarConsulta(useComposicao().consultadoEm);
  const [pessoas, setPessoas] = useState<Parlamentar[] | null>(pessoasIniciais);
  const [erro, setErro] = useState(false);
  const [uf, setUf] = useState(ufInicial);
  const [eleitos2026, setEleitos2026] = useState<Parlamentar[] | null>(null);

  useEffect(() => {
    fetch("/legis/api/parlamentares")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((j: { parlamentares: Parlamentar[] }) => setPessoas(j.parlamentares))
      .catch(() => setErro(true));
    // Eleitos de 2026 (todos os cargos, inclusive assembleias): só complementam os cartões.
    fetch("/legis/api/eleitos/2026")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((j: { pessoas: Parlamentar[] }) => setEleitos2026(j.pessoas))
      .catch(() => setEleitos2026(null));
  }, []);

  const eleitosPorPartido = useMemo(() => {
    const mapa = new Map<string, number>();
    for (const p of eleitos2026 ?? []) {
      if (uf && p.uf !== uf) continue;
      const chave = chaveSigla(p.partido);
      mapa.set(chave, (mapa.get(chave) ?? 0) + 1);
    }
    return mapa;
  }, [eleitos2026, uf]);

  const doLugar = useMemo(() => (pessoas ?? []).filter((p) => !uf || p.uf === uf), [pessoas, uf]);
  const deputados = doLugar.filter((p) => p.cargo === "Deputado(a) federal");
  const senadores = doLugar.filter((p) => p.cargo === "Senador(a)");

  const bancadas = useMemo(() => {
    const mapa = new Map<string, Bancada>();
    for (const p of doLugar) {
      const b = mapa.get(p.partido) ?? {
        sigla: p.partido,
        cor: COR_PARTIDO[p.partido] ?? "#9aa5b1",
        deputados: [],
        senadores: [],
      };
      (p.cargo === "Senador(a)" ? b.senadores : b.deputados).push(p);
      mapa.set(p.partido, b);
    }
    return [...mapa.values()].sort(
      (a, b) =>
        b.deputados.length + b.senadores.length - (a.deputados.length + a.senadores.length) ||
        a.sigla.localeCompare(b.sigla, "pt-BR"),
    );
  }, [doLugar]);

  const nomeUf = ESTADOS.find((e) => e.uf === uf)?.nome;
  const onde = uf && nomeUf ? `${PREPOSICAO_UF[uf] ?? "em"} ${nomeUf}` : "no Brasil";
  const maior = Math.max(1, ...bancadas.map((b) => b.deputados.length + b.senadores.length));

  if (erro) {
    return <p className="notice">Não foi possível carregar os parlamentares agora. Tente de novo em instantes.</p>;
  }
  if (!pessoas) return <p className="notice">Carregando deputados e senadores…</p>;

  /** Filtra na hora e guarda o estado no endereço, para o link e o recarregar manterem o filtro. */
  function escolherUf(valor: string) {
    setUf(valor);
    const url = new URL(window.location.href);
    if (valor) url.searchParams.set("uf", valor);
    else url.searchParams.delete("uf");
    window.history.replaceState(null, "", url);
  }

  return (
    <>
      <div className="partidos-filtro">
        <span>Estado</span>
        <SeletorEstado valor={uf} aoEscolher={escolherUf} />
        {uf && (
          <button type="button" className="partidos-limpar" onClick={() => escolherUf("")}>
            Ver o Brasil todo
          </button>
        )}
        <p className="partidos-resumo">
          <strong>{bancadas.filter((b) => b.sigla !== "S/Partido").length}</strong> partidos com cadeira {onde} · {deputados.length} deputados ·{" "}
          {senadores.length} senadores
        </p>
      </div>

      <ArcoPartidos
        key={uf || "brasil"}
        titulo={`Como está o Congresso ${onde}`}
        casas={[
          {
            id: "camara",
            rotulo: "Câmara",
            pessoas: deputados,
            nota: `Parlamentares em exercício. Fonte: Câmara dos Deputados, dados abertos, consulta em ${DATA_CONSULTA}.`,
          },
          {
            id: "senado",
            rotulo: "Senado",
            pessoas: senadores,
            nota: `Parlamentares em exercício. Fonte: Senado Federal, dados abertos, consulta em ${DATA_CONSULTA}.`,
          },
        ]}
      />

      <section className="lugar-bloco" aria-labelledby="partidos-lista-titulo">
        <div className="lugar-bloco-topo">
          <h3 id="partidos-lista-titulo">Cada partido {onde}</h3>
          <p className="muted small">Toque num partido para ver nota, história, presidentes e políticos.</p>
        </div>
        <p className="muted small">
          Logos dos sites oficiais de cada partido (o do PV vem da Câmara dos Deputados). O Cidadania
          não publica logo e aparece com a sigla.
        </p>
        <ul className="partidos-lista">
          {bancadas.map((b) => {
            const info = PARTIDOS[b.sigla];
            const total = b.deputados.length + b.senadores.length;
            return (
              <li key={b.sigla} className="partido-card">
                <Link
                  className="partido-topo"
                  href={`/legis/partidos/${slugPartido(b.sigla)}`}
                  style={{ borderLeftColor: b.cor }}
                  aria-label={`${info?.nome ?? b.sigla} (${b.sigla}): ${total} parlamentares. Abrir página do partido`}
                >
                  <span className="partido-sigla">
                    <LogoPartido sigla={b.sigla} cor={b.cor} />
                    {b.sigla}
                    {info?.numero && <span className="partido-numero">nº {info.numero}</span>}
                  </span>
                  <span className="partido-nome">
                    {info?.nome ?? b.sigla} · <span className="partido-campo">{descricaoCampo(b.sigla)}</span>
                  </span>
                  <span className="partido-barra" aria-hidden="true">
                    <span style={{ width: `${(total / maior) * 100}%`, background: b.cor }} />
                  </span>
                  <span className="partido-conta">
                    <span>
                      <strong>{b.deputados.length}</strong> {b.deputados.length === 1 ? "deputado" : "deputados"}
                    </span>
                    <span>
                      <strong>{b.senadores.length}</strong> {b.senadores.length === 1 ? "senador" : "senadores"}
                    </span>
                    {eleitos2026 && b.sigla !== "S/Partido" && (
                      <span className="partido-eleitos">
                        <strong>{eleitosPorPartido.get(chaveSigla(b.sigla)) ?? 0}</strong>{" "}
                        {eleitosPorPartido.get(chaveSigla(b.sigla)) === 1 ? "eleito" : "eleitos"} em 2026
                      </span>
                    )}
                  </span>
                  <span className="partido-mais" aria-hidden="true">
                    →
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
        <p className="muted small">
          Partido de cada parlamentar segundo a Câmara e o Senado hoje (quem trocou de partido aparece no atual). Nome e
          número: TSE.
        </p>
      </section>
    </>
  );
}
