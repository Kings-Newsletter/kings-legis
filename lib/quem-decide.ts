/**
 * Conteúdo da teia "Quem decide": cargos, poderes e as ligações entre eles.
 *
 * A teia é radial: no centro está o eleitor; cada anel é uma esfera (federal,
 * estadual, municipal) e cada fatia é um poder. As regras citadas seguem a
 * Constituição Federal; os artigos ficam em `base` para conferência.
 */

export type Poder = "legislativo" | "executivo" | "judiciario";
export type Esfera = "federal" | "estadual" | "municipal";

/** Valores do filtro de cargo do diretório de representantes. */
export type CargoDiretorio =
  | "Presidente(a)"
  | "Vice-presidente(a)"
  | "Ministro(a) do STF"
  | "Ministro(a) do STJ"
  | "Ministro(a) do TSE"
  | "Senador(a)"
  | "Deputado(a) federal"
  | "Governador(a)"
  | "Vice-governador(a)"
  | "Deputado(a) estadual"
  | "Deputado(a) distrital"
  | "Prefeito(a)"
  | "Vice-prefeito(a)"
  | "Vereador(a)";

export type Lado = "esq" | "dir" | "acima" | "abaixo";

interface NoBase {
  id: string;
  rotulo: string;
  /** Rótulo curto para o desenho. */
  curto: string;
  /** Em telas pequenas os textos crescem: rótulo e lado que evitam encavalar. */
  compacto?: { curto?: string; lado: Lado };
  /** Posição polar: ângulo em graus (0 = direita, sentido horário) e raio no viewBox. */
  angulo: number;
  raio: number;
  oQueFaz: string;
  comoFaz: string[];
  porQue: string;
  base?: string;
}

export interface NoCargo extends NoBase {
  tipo: "cargo";
  poder: Poder;
  esfera: Esfera;
  /** Filtro do diretório; ausente quando não há lista de pessoas aqui. */
  cargo?: CargoDiretorio;
  quantos: string;
  mandato: string;
  comoChega: string;
}

export interface NoGrupo extends NoBase {
  tipo: "poder" | "centro";
  poder?: Poder;
}

export type NoTeia = NoCargo | NoGrupo;

/** Natureza da ligação: define o traço do fio e a legenda. */
export type TipoLigacao = "elege" | "leis" | "controla" | "julga" | "indica" | "repassa" | "substitui";

export const TIPOS_LIGACAO: Record<TipoLigacao, string> = {
  elege: "Elege",
  leis: "Leis e orçamento",
  controla: "Aprova e fiscaliza",
  julga: "Julga",
  indica: "Indica e nomeia",
  repassa: "Repassa dinheiro",
  substitui: "Substitui",
};

export interface Ligacao {
  de: string;
  para: string;
  tipo: TipoLigacao;
  /** O que `de` faz em relação a `para`, com `de` como sujeito ("indica os ministros"). */
  rotulo: string;
}

export const RAIO = { federal: 140, estadual: 228, municipal: 305, poder: 352 } as const;

export const PODERES: Record<Poder, { nome: string; cor: string; angulo: number }> = {
  legislativo: { nome: "Legislativo", cor: "#34a89a", angulo: -90 },
  executivo: { nome: "Executivo", cor: "#e0a83a", angulo: 150 },
  judiciario: { nome: "Judiciário", cor: "#8c8fe8", angulo: 30 },
};

export const NOS: NoTeia[] = [
  {
    id: "voce",
    tipo: "centro",
    rotulo: "Você, eleitor",
    curto: "Você",
    angulo: 0,
    raio: 0,
    oQueFaz:
      "Escolhe pelo voto quem ocupa o Executivo e o Legislativo nas três esferas. O Judiciário não é eleito: seus membros chegam por concurso ou por indicação.",
    comoFaz: [
      "Vota a cada dois anos, alternando eleições gerais (presidente, governador, senador e deputados) e municipais (prefeito e vereador).",
      "Pode propor leis por iniciativa popular, com assinaturas de 1% do eleitorado nacional distribuídas por ao menos cinco estados.",
      "Acompanha e cobra: sessões, votações e gastos são públicos.",
    ],
    porQue: "Na democracia representativa, todo o poder emana do povo, que o exerce por meio de representantes eleitos ou diretamente.",
    base: "Constituição, art. 1º, parágrafo único, e art. 61, § 2º",
  },

  // Poderes (anel externo)
  {
    id: "legislativo",
    tipo: "poder",
    poder: "legislativo",
    rotulo: "Poder Legislativo",
    curto: "Legislativo",
    angulo: PODERES.legislativo.angulo,
    raio: RAIO.poder,
    oQueFaz: "Faz as leis, aprova o orçamento e fiscaliza o Executivo.",
    comoFaz: [
      "Projetos passam por comissões e plenário antes de virar lei.",
      "Comissões Parlamentares de Inquérito investigam fatos determinados.",
      "Os tribunais de contas ajudam a fiscalizar o uso do dinheiro público.",
    ],
    porQue: "Separar quem faz a regra de quem a executa evita que uma só autoridade concentre o poder.",
  },
  {
    id: "executivo",
    tipo: "poder",
    poder: "executivo",
    rotulo: "Poder Executivo",
    curto: "Executivo",
    angulo: PODERES.executivo.angulo,
    raio: RAIO.poder,
    oQueFaz: "Governa: executa as leis e o orçamento e presta os serviços públicos.",
    comoFaz: [
      "Nomeia a equipe de governo (ministros, secretários).",
      "Envia ao Legislativo o projeto de orçamento e pode propor leis.",
      "Sanciona ou veta as leis aprovadas.",
    ],
    porQue: "Alguém precisa transformar as leis e o orçamento em escolas, hospitais, policiamento e obras.",
  },
  {
    id: "judiciario",
    tipo: "poder",
    poder: "judiciario",
    rotulo: "Poder Judiciário",
    curto: "Judiciário",
    angulo: PODERES.judiciario.angulo,
    raio: RAIO.poder,
    oQueFaz: "Aplica as leis aos casos concretos, resolve conflitos e controla abusos dos outros poderes.",
    comoFaz: [
      "Julga processos em instâncias: juízes, tribunais estaduais e regionais e tribunais superiores.",
      "Decide se leis e atos respeitam a Constituição.",
      "Não existe Judiciário municipal: comarcas estaduais atendem os municípios.",
    ],
    porQue: "Juízes com garantias de independência podem decidir contra governos e maiorias quando a lei manda.",
  },

  // Legislativo
  {
    id: "senador",
    tipo: "cargo",
    compacto: { lado: "esq" },
    poder: "legislativo",
    esfera: "federal",
    cargo: "Senador(a)",
    rotulo: "Senadores",
    curto: "Senadores",
    angulo: -112,
    raio: RAIO.federal,
    quantos: "81: três por estado e três pelo Distrito Federal",
    mandato: "8 anos; a renovação alterna um terço e dois terços das cadeiras a cada 4 anos",
    comoChega: "Eleição majoritária no estado: vence quem tem mais votos",
    oQueFaz:
      "Representa os estados no Congresso. Vota leis, revisa os projetos que chegam da Câmara e aprova nomes para cargos-chave da República.",
    comoFaz: [
      "Sabatina e aprova indicados ao STF, ao STJ, à Procuradoria-Geral da República, ao Banco Central e embaixadas.",
      "Processa e julga o presidente em caso de impeachment, depois da autorização da Câmara.",
      "Autoriza empréstimos externos e fixa limites de endividamento de estados e municípios.",
    ],
    porQue:
      "Na federação, todos os estados têm o mesmo peso no Senado, não importa a população. Isso equilibra a Câmara, onde o tamanho da bancada segue a população.",
    base: "Constituição, arts. 46 e 52",
  },
  {
    id: "deputado-federal",
    tipo: "cargo",
    compacto: { lado: "dir" },
    poder: "legislativo",
    esfera: "federal",
    cargo: "Deputado(a) federal",
    rotulo: "Deputados federais",
    curto: "Dep. federais",
    angulo: -68,
    raio: RAIO.federal,
    quantos: "513, de 8 a 70 por estado, conforme a população",
    mandato: "4 anos",
    comoChega: "Eleição proporcional: as cadeiras são divididas pelos votos de cada partido ou federação",
    oQueFaz:
      "Representa a população. Propõe e vota leis, aprova o orçamento e fiscaliza o governo federal.",
    comoFaz: [
      "Projetos do presidente, do STF e de iniciativa popular começam a tramitar pela Câmara.",
      "Autoriza, com dois terços dos votos, a abertura de processo contra o presidente.",
      "Cria CPIs e apresenta emendas ao orçamento.",
    ],
    porQue: "É a casa do povo: o número de deputados de cada estado acompanha o tamanho da sua população.",
    base: "Constituição, arts. 45, 51 e 64",
  },
  {
    id: "deputado-estadual",
    tipo: "cargo",
    compacto: { lado: "esq" },
    poder: "legislativo",
    esfera: "estadual",
    cargo: "Deputado(a) estadual",
    rotulo: "Deputados estaduais",
    curto: "Dep. estaduais",
    angulo: -104,
    raio: RAIO.estadual,
    quantos: "De 24 a 94 por Assembleia Legislativa, conforme a bancada federal do estado",
    mandato: "4 anos",
    comoChega: "Eleição proporcional, junto com a eleição geral",
    oQueFaz: "Faz as leis do estado, aprova o orçamento estadual e fiscaliza o governador.",
    comoFaz: [
      "Vota leis sobre temas estaduais, como polícia, rede estadual de ensino e tributos como ICMS e IPVA.",
      "Julga as contas do governador com o parecer do Tribunal de Contas do Estado.",
      "Cria CPIs estaduais.",
    ],
    porQue: "Cada estado tem autonomia para legislar sobre o que é seu, dentro dos limites da Constituição.",
    base: "Constituição, art. 27",
  },
  {
    id: "deputado-distrital",
    tipo: "cargo",
    compacto: { lado: "dir" },
    poder: "legislativo",
    esfera: "estadual",
    cargo: "Deputado(a) distrital",
    rotulo: "Deputados distritais",
    curto: "Dep. distritais",
    angulo: -76,
    raio: RAIO.estadual,
    quantos: "24 na Câmara Legislativa do Distrito Federal",
    mandato: "4 anos",
    comoChega: "Eleição proporcional, junto com a eleição geral",
    oQueFaz:
      "Faz as leis do Distrito Federal, que acumula as funções de estado e de município, e fiscaliza o governador do DF.",
    comoFaz: [
      "Vota tanto leis de tema estadual quanto de tema municipal, como uso do solo e IPTU.",
      "Aprova o orçamento do DF e julga as contas do governador.",
    ],
    porQue: "O Distrito Federal não pode ser dividido em municípios, então uma única casa cuida das duas esferas.",
    base: "Constituição, art. 32",
  },
  {
    id: "vereador",
    tipo: "cargo",
    compacto: { lado: "dir" },
    poder: "legislativo",
    esfera: "municipal",
    cargo: "Vereador(a)",
    rotulo: "Vereadores",
    curto: "Vereadores",
    angulo: -90,
    raio: RAIO.municipal,
    quantos: "De 9 a 55 por Câmara Municipal, conforme a população",
    mandato: "4 anos",
    comoChega: "Eleição proporcional, nas eleições municipais",
    oQueFaz: "Faz as leis da cidade, aprova o orçamento municipal e fiscaliza o prefeito.",
    comoFaz: [
      "Vota o plano diretor, que define o que pode ser construído e onde.",
      "Julga as contas do prefeito com o parecer do tribunal de contas.",
      "Pode cassar o mandato do prefeito por infração político-administrativa.",
    ],
    porQue: "As decisões mais próximas do dia a dia (transporte, lixo, bairro) são tomadas na cidade.",
    base: "Constituição, arts. 29 e 31",
  },

  // Executivo
  {
    id: "presidente",
    tipo: "cargo",
    compacto: { lado: "esq" },
    poder: "executivo",
    esfera: "federal",
    cargo: "Presidente(a)",
    rotulo: "Presidente da República",
    curto: "Presidente",
    angulo: 118,
    raio: RAIO.federal,
    quantos: "1",
    mandato: "4 anos, com uma reeleição seguida permitida",
    comoChega: "Eleição direta em dois turnos, se ninguém passar de metade dos votos válidos no primeiro",
    oQueFaz:
      "Chefia o governo federal e representa o país. Nomeia ministros, executa o orçamento e comanda as Forças Armadas.",
    comoFaz: [
      "Sanciona ou veta leis aprovadas pelo Congresso.",
      "Edita medidas provisórias, que valem na hora e precisam ser aprovadas pelo Congresso.",
      "Indica ministros do STF e do STJ, que passam pelo Senado.",
    ],
    porQue: "Concentra a execução das políticas nacionais em alguém eleito por todo o país, sob controle do Congresso e do STF.",
    base: "Constituição, arts. 76, 77, 84",
  },
  {
    id: "vice-presidente",
    tipo: "cargo",
    compacto: { curto: "Vice", lado: "acima" },
    poder: "executivo",
    esfera: "federal",
    cargo: "Vice-presidente(a)",
    rotulo: "Vice-presidente",
    curto: "Vice-pres.",
    angulo: 165,
    raio: RAIO.federal,
    quantos: "1",
    mandato: "4 anos",
    comoChega: "Eleito na mesma chapa do presidente",
    oQueFaz: "Substitui o presidente em viagens e impedimentos e assume o cargo se ele sair.",
    comoFaz: ["Pode receber missões especiais do presidente.", "Integra os conselhos da República e de Defesa Nacional."],
    porQue: "Garante que o país nunca fique sem chefe de governo.",
    base: "Constituição, art. 79",
  },
  {
    id: "governador",
    tipo: "cargo",
    compacto: { lado: "esq" },
    poder: "executivo",
    esfera: "estadual",
    cargo: "Governador(a)",
    rotulo: "Governadores",
    curto: "Governadores",
    angulo: 124,
    raio: RAIO.estadual,
    quantos: "27: um por estado e um pelo Distrito Federal",
    mandato: "4 anos, com uma reeleição seguida permitida",
    comoChega: "Eleição direta em dois turnos, se necessário",
    oQueFaz:
      "Administra o estado: comanda as polícias Militar e Civil, a rede estadual de ensino, hospitais e estradas estaduais.",
    comoFaz: [
      "Sanciona ou veta as leis da Assembleia Legislativa.",
      "Executa o orçamento estadual e arrecada ICMS e IPVA.",
      "Nomeia desembargadores pelo quinto constitucional, a partir de lista do Tribunal de Justiça.",
    ],
    porQue: "Os estados têm autonomia para cuidar de serviços regionais, como segurança pública.",
    base: "Constituição, arts. 28 e 144",
  },
  {
    id: "vice-governador",
    tipo: "cargo",
    compacto: { curto: "Vice", lado: "acima" },
    poder: "executivo",
    esfera: "estadual",
    cargo: "Vice-governador(a)",
    rotulo: "Vice-governadores",
    curto: "Vice-gov.",
    angulo: 160,
    raio: RAIO.estadual,
    quantos: "27",
    mandato: "4 anos",
    comoChega: "Eleito na mesma chapa do governador",
    oQueFaz: "Substitui o governador em impedimentos e assume o cargo se ele sair.",
    comoFaz: ["Pode receber funções delegadas pelo governador, como coordenar secretarias."],
    porQue: "Garante a continuidade do governo estadual.",
  },
  {
    id: "prefeito",
    tipo: "cargo",
    compacto: { lado: "abaixo" },
    poder: "executivo",
    esfera: "municipal",
    cargo: "Prefeito(a)",
    rotulo: "Prefeitos",
    curto: "Prefeitos",
    angulo: 128,
    raio: RAIO.municipal,
    quantos: "Um por município: são mais de 5.500",
    mandato: "4 anos, com uma reeleição seguida permitida",
    comoChega: "Eleição direta; há segundo turno nas cidades com mais de 200 mil eleitores",
    oQueFaz:
      "Administra a cidade: postos de saúde, creches e escolas de ensino fundamental, transporte urbano, coleta de lixo e zeladoria.",
    comoFaz: [
      "Sanciona ou veta as leis da Câmara Municipal.",
      "Executa o orçamento municipal e arrecada IPTU e ISS.",
      "Recebe repasses dos governos estadual e federal.",
    ],
    porQue: "Os serviços mais próximos da vida das pessoas são decididos e prestados na cidade.",
    base: "Constituição, arts. 29 e 30",
  },
  {
    id: "vice-prefeito",
    tipo: "cargo",
    compacto: { curto: "Vice", lado: "acima" },
    poder: "executivo",
    esfera: "municipal",
    cargo: "Vice-prefeito(a)",
    rotulo: "Vice-prefeitos",
    curto: "Vice-pref.",
    angulo: 158,
    raio: RAIO.municipal,
    quantos: "Um por município",
    mandato: "4 anos",
    comoChega: "Eleito na mesma chapa do prefeito",
    oQueFaz: "Substitui o prefeito em impedimentos e assume o cargo se ele sair.",
    comoFaz: ["Muitas vezes acumula uma secretaria municipal."],
    porQue: "Garante a continuidade da prefeitura.",
  },

  // Judiciário
  {
    id: "stf",
    tipo: "cargo",
    compacto: { lado: "dir" },
    poder: "judiciario",
    esfera: "federal",
    cargo: "Ministro(a) do STF",
    rotulo: "Supremo Tribunal Federal",
    curto: "STF",
    angulo: -8,
    raio: RAIO.federal,
    quantos: "11 ministros",
    mandato: "Até a aposentadoria obrigatória, aos 75 anos",
    comoChega: "Indicado pelo presidente e aprovado pela maioria absoluta do Senado",
    oQueFaz:
      "Guarda a Constituição: decide se leis e atos do governo são constitucionais e dá a palavra final nesses casos.",
    comoFaz: [
      "Julga ações que questionam leis inteiras, com efeito para todo o país.",
      "Julga o presidente, deputados federais, senadores e ministros por crimes comuns.",
      "Edita súmulas vinculantes, que todos os juízes e governos devem seguir.",
    ],
    porQue: "Um tribunal independente pode barrar leis e decisões que violem direitos garantidos na Constituição.",
    base: "Constituição, arts. 101 e 102",
  },
  {
    id: "stj",
    tipo: "cargo",
    compacto: { lado: "dir" },
    poder: "judiciario",
    esfera: "federal",
    cargo: "Ministro(a) do STJ",
    rotulo: "Superior Tribunal de Justiça",
    curto: "STJ",
    angulo: 27,
    raio: RAIO.federal,
    quantos: "33 ministros",
    mandato: "Até a aposentadoria obrigatória, aos 75 anos",
    comoChega: "Indicado pelo presidente a partir de lista do próprio STJ e aprovado pelo Senado",
    oQueFaz: "Dá a interpretação final das leis federais que não envolvem a Constituição.",
    comoFaz: [
      "Uniformiza decisões divergentes de tribunais de todo o país.",
      "Julga governadores por crimes comuns.",
    ],
    porQue: "Sem um tribunal que unifique o entendimento, a mesma lei poderia valer de um jeito em cada estado.",
    base: "Constituição, arts. 104 e 105",
  },
  {
    id: "tse",
    tipo: "cargo",
    compacto: { lado: "abaixo" },
    poder: "judiciario",
    esfera: "federal",
    cargo: "Ministro(a) do TSE",
    rotulo: "Tribunal Superior Eleitoral",
    curto: "TSE",
    angulo: 62,
    raio: RAIO.federal,
    quantos: "7 ministros titulares",
    mandato: "2 anos, renovável uma vez",
    comoChega: "Três vêm do STF, dois do STJ e dois são juristas nomeados pelo presidente a partir de lista do STF",
    oQueFaz: "Organiza as eleições e julga as disputas eleitorais.",
    comoFaz: [
      "Registra partidos e candidaturas à Presidência e edita as regras de cada eleição.",
      "Pode cassar registros e mandatos por abuso de poder ou compra de votos.",
      "Os tribunais regionais eleitorais cuidam das eleições estaduais e municipais.",
    ],
    porQue: "Deixar as eleições com a Justiça, e não com o governo de turno, protege a disputa contra interferências.",
    base: "Constituição, arts. 118 a 121",
  },
  {
    id: "tj",
    tipo: "cargo",
    compacto: { curto: "Trib. de Justiça", lado: "abaixo" },
    poder: "judiciario",
    esfera: "estadual",
    rotulo: "Tribunais de Justiça",
    curto: "Tribunais de Justiça",
    angulo: 30,
    raio: RAIO.estadual,
    quantos: "27 tribunais, com desembargadores em número definido por cada um",
    mandato: "Até a aposentadoria obrigatória, aos 75 anos",
    comoChega:
      "Juízes de carreira promovidos; um quinto das vagas vem da advocacia e do Ministério Público, com nomeação do governador",
    oQueFaz: "Julgam em segunda instância os processos da Justiça estadual, a que mais recebe casos no país.",
    comoFaz: [
      "Revisam decisões dos juízes das comarcas.",
      "Julgam prefeitos por crimes comuns.",
    ],
    porQue: "Cada estado organiza sua Justiça para atender seus municípios.",
    base: "Constituição, arts. 29, X, 94 e 125",
  },
];

export const LIGACOES: Ligacao[] = [
  // O voto
  { de: "voce", para: "presidente", tipo: "elege", rotulo: "elege" },
  { de: "voce", para: "senador", tipo: "elege", rotulo: "elege" },
  { de: "voce", para: "deputado-federal", tipo: "elege", rotulo: "elege" },
  { de: "voce", para: "governador", tipo: "elege", rotulo: "elege" },
  { de: "voce", para: "deputado-estadual", tipo: "elege", rotulo: "elege" },
  { de: "voce", para: "deputado-distrital", tipo: "elege", rotulo: "elege, no DF" },
  { de: "voce", para: "prefeito", tipo: "elege", rotulo: "elege" },
  { de: "voce", para: "vereador", tipo: "elege", rotulo: "elege" },

  // Federal: Executivo e Legislativo
  { de: "presidente", para: "deputado-federal", tipo: "leis", rotulo: "envia projetos, o orçamento e medidas provisórias, que começam pela Câmara" },
  { de: "presidente", para: "senador", tipo: "leis", rotulo: "sanciona ou veta as leis aprovadas pelo Congresso" },
  { de: "deputado-federal", para: "senador", tipo: "leis", rotulo: "enviam projetos para revisão" },
  { de: "deputado-federal", para: "presidente", tipo: "controla", rotulo: "autorizam o processo de impeachment e, com o Senado, podem derrubar vetos" },
  { de: "senador", para: "presidente", tipo: "controla", rotulo: "julgam o impeachment e, com a Câmara, podem derrubar vetos" },
  { de: "vice-presidente", para: "presidente", tipo: "substitui", rotulo: "substitui em impedimentos e sucede se o cargo vagar" },

  // Federal: Judiciário
  { de: "presidente", para: "stf", tipo: "indica", rotulo: "indica os ministros" },
  { de: "senador", para: "stf", tipo: "controla", rotulo: "sabatinam e aprovam os indicados" },
  { de: "presidente", para: "stj", tipo: "indica", rotulo: "indica os ministros, a partir de lista do STJ" },
  { de: "senador", para: "stj", tipo: "controla", rotulo: "sabatinam e aprovam os indicados" },
  { de: "presidente", para: "tse", tipo: "indica", rotulo: "nomeia os dois ministros juristas, a partir de lista do STF" },
  { de: "stf", para: "presidente", tipo: "julga", rotulo: "julga por crimes comuns" },
  { de: "stf", para: "deputado-federal", tipo: "julga", rotulo: "julga se as leis são constitucionais e julga deputados por crimes comuns" },
  { de: "stf", para: "senador", tipo: "julga", rotulo: "julga senadores por crimes comuns" },
  { de: "stf", para: "tse", tipo: "indica", rotulo: "cede três ministros" },
  { de: "stj", para: "tse", tipo: "indica", rotulo: "cede dois ministros" },
  { de: "tse", para: "voce", tipo: "julga", rotulo: "organiza a eleição e julga as disputas eleitorais" },

  // Entre esferas
  { de: "senador", para: "governador", tipo: "controla", rotulo: "autorizam os empréstimos externos dos estados" },
  { de: "presidente", para: "governador", tipo: "repassa", rotulo: "repassa recursos federais" },
  { de: "stj", para: "governador", tipo: "julga", rotulo: "julga por crimes comuns" },
  { de: "governador", para: "prefeito", tipo: "repassa", rotulo: "repassam parte do ICMS e do IPVA" },
  { de: "tj", para: "prefeito", tipo: "julga", rotulo: "julgam por crimes comuns" },
  { de: "governador", para: "tj", tipo: "indica", rotulo: "nomeiam desembargadores do quinto constitucional" },

  // Estadual
  { de: "governador", para: "deputado-estadual", tipo: "leis", rotulo: "enviam projetos e o orçamento e sancionam ou vetam as leis" },
  { de: "deputado-estadual", para: "governador", tipo: "controla", rotulo: "fiscalizam e julgam as contas" },
  { de: "deputado-distrital", para: "governador", tipo: "controla", rotulo: "fiscalizam o governador do DF" },
  { de: "vice-governador", para: "governador", tipo: "substitui", rotulo: "substituem em impedimentos e sucedem se o cargo vagar" },

  // Municipal
  { de: "prefeito", para: "vereador", tipo: "leis", rotulo: "enviam projetos e o orçamento e sancionam ou vetam as leis" },
  { de: "vereador", para: "prefeito", tipo: "controla", rotulo: "fiscalizam, julgam as contas e podem cassar o mandato" },
  { de: "vice-prefeito", para: "prefeito", tipo: "substitui", rotulo: "substituem em impedimentos e sucedem se o cargo vagar" },
];

/** Cargos de cada poder, na ordem da teia. */
export function cargosDoPoder(poder: Poder) {
  return NOS.filter((no): no is NoCargo => no.tipo === "cargo" && no.poder === poder);
}

/** Uma chave por par de nós: dois sentidos entre os mesmos nós viram um só fio no desenho. */
export function chavePar(a: string, b: string) {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

export const NO_POR_ID = new Map(NOS.map((no) => [no.id, no]));

export function noDoCargo(cargo: string) {
  return NOS.find((no): no is NoCargo => no.tipo === "cargo" && no.cargo === cargo);
}

/** Coordenadas no viewBox (centro em 0,0). */
export function posicao(no: Pick<NoBase, "angulo" | "raio">) {
  const rad = (no.angulo * Math.PI) / 180;
  // Arredonda para o servidor e o navegador gerarem o mesmo SVG.
  return { x: Math.round(Math.cos(rad) * no.raio * 10) / 10, y: Math.round(Math.sin(rad) * no.raio * 10) / 10 };
}

export interface LigacaoVista {
  outro: string;
  frase: string;
  tipo: TipoLigacao;
  /** true: este nó age sobre o outro; false: o outro age sobre este. */
  saindo: boolean;
}

/** Ligações de um nó, vistas a partir dele. */
export function ligacoesDe(id: string): LigacaoVista[] {
  return LIGACOES.flatMap((l): LigacaoVista[] => {
    if (l.de === id) return [{ outro: l.para, frase: l.rotulo, tipo: l.tipo, saindo: true }];
    if (l.para === id) return [{ outro: l.de, frase: l.rotulo, tipo: l.tipo, saindo: false }];
    return [];
  });
}
