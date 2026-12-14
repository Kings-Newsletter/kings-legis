/**
 * Explica uma proposição em linguagem simples, a partir do tipo (PL, PEC, REQ...) e da
 * ementa oficial. É uma leitura automática, por regras: reconhece o tipo de documento, as
 * leis mais conhecidas citadas pelo número, a ação principal ("altera", "cria", "proíbe")
 * e o tema. Não substitui a leitura do texto, e a interface diz isso.
 */

export type CasaProjeto = "camara" | "senado" | "assembleia" | "distrital" | "municipal";

export interface ExplicacaoProjeto {
  tipo: string;
  resumo: string;
  tema: string | null;
  paraQueServe: string;
  oQuePropoe: string;
  oQueMuda: string;
  paraQuem: string;
  onde: string;
  como: string;
  porque: string;
  diaADia: string;
  /** Não vira lei sozinho (requerimento, parecer, emenda...). */
  instrumento: boolean;
}

const NOME_CASA: Record<CasaProjeto, string> = {
  camara: "na Câmara dos Deputados, em Brasília",
  senado: "no Senado Federal, em Brasília",
  assembleia: "na Assembleia Legislativa do estado",
  distrital: "na Câmara Legislativa do Distrito Federal",
  municipal: "na Câmara Municipal da cidade",
};

const QUEM_SANCIONA: Record<CasaProjeto, string> = {
  camara: "o Presidente da República",
  senado: "o Presidente da República",
  assembleia: "o governador",
  distrital: "o governador do DF",
  municipal: "o prefeito",
};

const FEDERAL = (c: CasaProjeto) => c === "camara" || c === "senado";

/** Leis conhecidas pelo número: a ementa cita "Lei nº 8.069, de 1990", a pessoa conhece "ECA". */
const LEIS: [RegExp, string][] = [
  [/Decreto-Lei n[ºo°.]*\s*2\.?848/i, "Código Penal"],
  [/Decreto-Lei n[ºo°.]*\s*3\.?689/i, "Código de Processo Penal"],
  [/Decreto-Lei n[ºo°.]*\s*5\.?452/i, "CLT, a lei do trabalho com carteira assinada"],
  [/Lei n[ºo°.]*\s*9\.?503/i, "Código de Trânsito"],
  [/Lei n[ºo°.]*\s*8\.?069/i, "Estatuto da Criança e do Adolescente (ECA)"],
  [/Lei n[ºo°.]*\s*8\.?078/i, "Código de Defesa do Consumidor"],
  [/Lei n[ºo°.]*\s*10\.?406/i, "Código Civil"],
  [/Lei n[ºo°.]*\s*13\.?105/i, "Código de Processo Civil"],
  [/Lei n[ºo°.]*\s*9\.?394/i, "Lei de Diretrizes e Bases da Educação"],
  [/Lei n[ºo°.]*\s*8\.?080/i, "Lei do SUS"],
  [/Lei n[ºo°.]*\s*10\.?741/i, "Estatuto da Pessoa Idosa"],
  [/Lei n[ºo°.]*\s*11\.?340/i, "Lei Maria da Penha"],
  [/Lei n[ºo°.]*\s*11\.?343/i, "Lei de Drogas"],
  [/Lei n[ºo°.]*\s*8\.?213/i, "lei dos benefícios do INSS"],
  [/Lei n[ºo°.]*\s*8\.?212/i, "lei de custeio da Previdência"],
  [/Lei n[ºo°.]*\s*8\.?112/i, "Estatuto dos Servidores Públicos federais"],
  [/Lei n[ºo°.]*\s*14\.?133/i, "Lei de Licitações (compras do governo)"],
  [/Lei n[ºo°.]*\s*13\.?146/i, "Estatuto da Pessoa com Deficiência"],
  [/Lei n[ºo°.]*\s*12\.?965/i, "Marco Civil da Internet"],
  [/Lei n[ºo°.]*\s*13\.?709/i, "Lei Geral de Proteção de Dados (LGPD)"],
  [/Lei n[ºo°.]*\s*10\.?826/i, "Estatuto do Desarmamento"],
  [/Lei n[ºo°.]*\s*12\.?651/i, "Código Florestal"],
  [/Lei n[ºo°.]*\s*9\.?504/i, "Lei das Eleições"],
  [/Lei n[ºo°.]*\s*4\.?737/i, "Código Eleitoral"],
  [/Lei n[ºo°.]*\s*7\.?210/i, "Lei de Execução Penal (regras das prisões)"],
  [/Lei n[ºo°.]*\s*9\.?605/i, "Lei de Crimes Ambientais"],
  [/Lei n[ºo°.]*\s*8\.?742/i, "Lei da Assistência Social (LOAS)"],
  [/Lei n[ºo°.]*\s*14\.?601/i, "lei do Bolsa Família"],
  [/Lei n[ºo°.]*\s*9\.?096/i, "Lei dos Partidos Políticos"],
  [/Lei n[ºo°.]*\s*8\.?429/i, "Lei de Improbidade Administrativa"],
  [/Lei Complementar n[ºo°.]*\s*101/i, "Lei de Responsabilidade Fiscal"],
  [/Lei Complementar n[ºo°.]*\s*123/i, "Estatuto da Micro e Pequena Empresa (Simples Nacional)"],
  [/Lei Complementar n[ºo°.]*\s*64/i, "Lei das Inelegibilidades (Ficha Limpa)"],
  [/Ato das Disposições Constitucionais Transitórias|ADCT/i, "parte transitória da Constituição (ADCT)"],
  [/Constituição Federal/i, "Constituição"],
];

interface Tipo {
  nome: string;
  serve: string;
  como: (c: CasaProjeto) => string;
  porque: string;
  instrumento?: boolean;
}

const etapasLei = (c: CasaProjeto) =>
  FEDERAL(c)
    ? `Primeiro é analisado por comissões temáticas (grupos de parlamentares especializados). Se aprovado, pode ir ao plenário e depois à outra casa do Congresso. No fim, ${QUEM_SANCIONA[c]} aprova (sanciona) ou recusa (veta). Só então vira lei.`
    : `É analisado pelas comissões e votado pelo plenário. Se aprovado, ${QUEM_SANCIONA[c]} decide se sanciona (aprova) ou veta (recusa). Só então vira lei.`;

const TIPOS: Record<string, Tipo> = {
  PL: {
    nome: "Projeto de Lei",
    serve: "Um projeto de lei é a proposta de criar uma lei nova ou de mudar uma que já existe.",
    como: etapasLei,
    porque: "Leis são as regras que todo mundo precisa seguir. Quando um parlamentar acha que falta uma regra, ou que uma regra está errada, ele apresenta um projeto.",
  },
  PLP: {
    nome: "Projeto de Lei Complementar",
    serve: "Uma lei complementar detalha assuntos que a Constituição manda regular com mais cuidado, como impostos e regras das eleições.",
    como: (c) =>
      `${etapasLei(c)} A diferença é que precisa do voto da maioria absoluta: mais da metade de todos os parlamentares da casa, não só dos presentes.`,
    porque: "Alguns temas são tão importantes que a Constituição exige uma aprovação mais difícil para mudar.",
  },
  PEC: {
    nome: "Proposta de Emenda à Constituição",
    serve: "Uma PEC muda a Constituição, a lei mais importante do país, que fica acima de todas as outras.",
    como: (c) =>
      FEDERAL(c)
        ? "É a mudança mais difícil de aprovar: precisa de duas votações na Câmara e duas no Senado, sempre com 3 de cada 5 parlamentares a favor (308 deputados e 49 senadores). Não passa pelo Presidente: se aprovada, o próprio Congresso a publica."
        : "Muda a Constituição do estado. Precisa de duas votações e de 3 de cada 5 deputados estaduais a favor.",
    porque: "Algumas regras só podem mudar mexendo na Constituição. Por isso a aprovação exige muito mais votos.",
  },
  PDL: {
    nome: "Projeto de Decreto Legislativo",
    serve: "É usado para assuntos que só o Legislativo pode decidir, como cancelar um decreto do governo que passou do limite ou aprovar um acordo com outro país.",
    como: (c) => `É votado ${NOME_CASA[c]} e, se for o caso, na outra casa. Não precisa da assinatura de ${QUEM_SANCIONA[c]}.`,
    porque: "O Legislativo existe também para vigiar o governo. Esse é um dos instrumentos para isso.",
  },
  PRC: {
    nome: "Projeto de Resolução",
    serve: "Uma resolução muda as regras internas da própria casa, como funcionam as votações e as comissões.",
    como: (c) => `É votado só ${NOME_CASA[c]} e começa a valer quando é publicado.`,
    porque: "Cada casa organiza o próprio funcionamento.",
  },
  MPV: {
    nome: "Medida Provisória",
    serve: "É uma regra que o Presidente cria e que vale na hora, antes de ser votada.",
    como: () =>
      "Começa a valer no dia em que é publicada. O Congresso tem até 120 dias para votar: se aprovar, vira lei; se não votar ou rejeitar, perde a validade.",
    porque: "Existe para casos urgentes, que não podem esperar o tempo normal de uma lei.",
  },
  REQ: {
    nome: "Requerimento",
    serve: "Um requerimento é um pedido formal feito por um parlamentar: pedir informações, chamar uma audiência, pedir urgência ou mudar a ordem das votações.",
    como: (c) => `Alguns são decididos pelo presidente da casa ou da comissão; outros vão a voto ${NOME_CASA[c]}.`,
    porque: "É a ferramenta do dia a dia do parlamentar para fazer o trabalho andar ou para cobrar o governo.",
    instrumento: true,
  },
  RIC: {
    nome: "Requerimento de Informação",
    serve: "É um pedido oficial para que um ministro explique algo ou envie documentos.",
    como: () => "Depois de aprovado pela Mesa, o ministério tem 30 dias para responder. Não responder pode ser crime de responsabilidade.",
    porque: "Fiscalizar o governo é uma das funções dos parlamentares.",
    instrumento: true,
  },
  INC: {
    nome: "Indicação",
    serve: "É uma sugestão enviada ao governo ou a outro órgão para que faça alguma coisa.",
    como: () => "É encaminhada ao órgão responsável, que não é obrigado a cumprir.",
    porque: "Alguns assuntos não dependem de lei, só de uma decisão do governo. A indicação leva o pedido até ele.",
    instrumento: true,
  },
  PRL: {
    nome: "Parecer do Relator",
    serve: "É a opinião de um parlamentar escolhido como relator sobre outro projeto. Ele diz se o projeto deve ser aprovado, rejeitado ou mudado.",
    como: () => "A comissão vota o parecer. Se aprovado, vira a posição oficial da comissão sobre o projeto.",
    porque: "Cada projeto tem um relator que estuda o texto a fundo e orienta os colegas antes da votação.",
    instrumento: true,
  },
  EMC: {
    nome: "Emenda",
    serve: "Uma emenda é uma proposta para mudar o texto de outro projeto que já está sendo analisado: tirar, acrescentar ou trocar um trecho.",
    como: () => "É analisada junto com o projeto principal. Se aprovada, o texto do projeto muda.",
    porque: "Os parlamentares ajustam os projetos antes de votar a versão final.",
    instrumento: true,
  },
  SBT: {
    nome: "Substitutivo",
    serve: "É uma nova versão completa de um projeto, que substitui o texto original.",
    como: () => "É votado no lugar do texto original. Se aprovado, passa a ser o projeto que segue adiante.",
    porque: "Quando as mudanças são muitas, é mais claro reescrever o texto inteiro.",
    instrumento: true,
  },
  REC: {
    nome: "Recurso",
    serve: "É um pedido para que o plenário reveja uma decisão tomada por uma comissão ou pelo presidente da casa.",
    como: () => "Vai a voto no plenário, que mantém ou muda a decisão.",
    porque: "Garante que decisões importantes possam ser revistas por todos os parlamentares.",
    instrumento: true,
  },
  MOC: {
    nome: "Moção",
    serve: "É uma manifestação pública da casa: um apoio, um aplauso, um repúdio ou um pesar.",
    como: () => "É votada em plenário e enviada a quem ela se dirige.",
    porque: "Serve para a casa se posicionar sobre um fato, sem criar regras.",
    instrumento: true,
  },
};

const APELIDOS: Record<string, string> = {
  PLS: "PL", PLC: "PL", PLN: "PL", PLV: "PL", PLO: "PL", PLL: "PL",
  PLPS: "PLP", PLPC: "PLP", PLC_C: "PLP",
  PDS: "PDL", PDC: "PDL", PDN: "PDL",
  PRS: "PRC", PR: "PRC", PRN: "PRC",
  MP: "MPV",
  RQS: "REQ", RQN: "REQ", RPD: "REQ", REQN: "REQ", RQ: "REQ", REL: "REQ", RCP: "REQ",
  IND: "INC", INS: "INC",
  EMP: "EMC", EMS: "EMC", EMA: "EMC", EMR: "EMC", ESB: "EMC", EML: "EMC", EMD: "EMC",
  SBE: "SBT", SUB: "SBT",
  MOÇ: "MOC", MOCAO: "MOC",
};

function tipoDe(sigla: string): Tipo | null {
  const s = sigla.toUpperCase();
  if (TIPOS[s]) return TIPOS[s]!;
  if (APELIDOS[s]) return TIPOS[APELIDOS[s]!]!;
  if (s.startsWith("PRL") || s.startsWith("PAR")) return TIPOS.PRL!;
  if (s.startsWith("EM")) return TIPOS.EMC!;
  if (s.startsWith("RQ") || s.startsWith("REQ")) return TIPOS.REQ!;
  return null;
}

interface Tema {
  nome: string;
  chave: RegExp;
  quem: string;
  dia: string;
}

const TEMAS: Tema[] = [
  {
    nome: "Impostos",
    chave: /\b(imposto|IPI|IOF|ICMS|ISS|IPVA|IPTU|IR\b|\brenda\b|tribut|isen[çc][ãa]o|al[íi]quota|contribui[çc][ãa]o social|Simples Nacional)/i,
    quem: "quem paga o imposto citado: consumidores, trabalhadores ou empresas",
    dia: "Pode mudar o preço de produtos e serviços, ou quanto sai do salário e do caixa das empresas em impostos. Também muda quanto dinheiro o governo arrecada para escolas, hospitais e obras.",
  },
  {
    nome: "Crime e segurança",
    chave: /(C[óo]digo Penal|Processo Penal|\bpena\b|crime|pris[ãa]o|pres[íi]dio|pol[íi]cia|seguran[çc]a p[úu]blica|\barmas?\b|homic[íi]dio|furto|roubo|tr[áa]fico|viol[êe]ncia|Execu[çc][ãa]o Penal)/i,
    quem: "quem comete o crime, as vítimas e as polícias e a Justiça, que aplicam a regra",
    dia: "Muda o que é considerado crime ou o tamanho da punição. Isso pode afetar a sensação de segurança no bairro e a forma como a polícia e a Justiça agem.",
  },
  {
    nome: "Mulheres",
    chave: /(mulher|Maria da Penha|gestante|maternidade|feminic[íi]dio|viol[êe]ncia dom[ée]stica|igualdade salarial)/i,
    quem: "mulheres, em especial as que sofrem violência ou discriminação",
    dia: "Pode mudar a proteção oferecida às mulheres, como medidas contra agressores, atendimento e direitos no trabalho.",
  },
  {
    nome: "Crianças e adolescentes",
    chave: /(crian[çc]a|adolescente|\bECA\b|8\.?069|menor de idade|inf[âa]ncia|juventude)/i,
    quem: "crianças, adolescentes e suas famílias",
    dia: "Pode mudar regras de proteção, atendimento e direitos de crianças e jovens, na escola, em casa e na rua.",
  },
  {
    nome: "Educação",
    chave: /(escola|ensino|educa[çc][ãa]o|aluno|estudante|professor|universidade|creche|merenda|Diretrizes e Bases|9\.?394|bolsa de estudo)/i,
    quem: "estudantes, famílias, professores e escolas",
    dia: "Pode mudar o que acontece na sala de aula: o que se ensina, como a escola funciona, merenda, transporte escolar ou o trabalho dos professores.",
  },
  {
    nome: "Saúde",
    chave: /(sa[úu]de|\bSUS\b|8\.?080|hospital|m[ée]dic|doen[çc]a|vacina|medicamento|rem[ée]dio|enfermag|paciente|c[âa]ncer|plano de sa[úu]de)/i,
    quem: "pacientes, quem usa o SUS ou plano de saúde e os profissionais de saúde",
    dia: "Pode mudar o atendimento no posto e no hospital, o acesso a remédios e exames, ou o trabalho de médicos e enfermeiros.",
  },
  {
    nome: "Pessoas idosas",
    chave: /(\bidos[oa]s?\b|Pessoa Idosa|10\.?741|terceira idade)/i,
    quem: "pessoas idosas e quem cuida delas",
    dia: "Pode mudar direitos como prioridade no atendimento, gratuidades, cuidados e proteção contra abusos.",
  },
  {
    nome: "Pessoas com deficiência",
    chave: /(defici[êe]ncia|\bPcD\b|autis|acessibilidade|13\.?146|Libras|\bcegos?\b|\bsurdos?\b)/i,
    quem: "pessoas com deficiência e suas famílias",
    dia: "Pode mudar acessibilidade em lugares e serviços, atendimento, benefícios e inclusão na escola e no trabalho.",
  },
  {
    nome: "Trabalho",
    chave: /(trabalh|emprego|sal[áa]rio|\bCLT\b|5\.?452|jornada|f[ée]rias|FGTS|sindicat|servidor|categoria profissional|piso)/i,
    quem: "trabalhadores e empregadores da área citada",
    dia: "Pode mudar salário, jornada, direitos ou deveres de quem trabalha, e os custos de quem contrata.",
  },
  {
    nome: "Previdência e benefícios",
    chave: /(aposentadoria|previd|\bINSS\b|8\.?213|benef[íi]cio|pens[ãa]o|BPC|LOAS|Bolsa Fam[íi]lia|aux[íi]lio)/i,
    quem: "aposentados, pensionistas e famílias que recebem benefícios",
    dia: "Pode mudar quem tem direito a um benefício, quanto recebe ou como pedir.",
  },
  {
    nome: "Trânsito e transporte",
    chave: /(tr[âa]nsito|9\.?503|ve[íi]culo|motorista|\bCNH\b|habilita[çc][ãa]o|rodovia|estrada|multa|transporte|[ôo]nibus|moto)/i,
    quem: "motoristas, motociclistas, pedestres e passageiros",
    dia: "Pode mudar regras de trânsito, multas, a carteira de motorista, o preço de veículos ou o transporte que se usa para ir ao trabalho e à escola.",
  },
  {
    nome: "Consumidor",
    chave: /(consumidor|8\.?078|compra|fornecedor|propaganda|publicidade|pre[çc]o|cobran[çc]a|banco|cart[ãa]o de cr[ée]dito)/i,
    quem: "quem compra produtos ou contrata serviços",
    dia: "Pode mudar seus direitos na hora de comprar, trocar um produto, reclamar de uma cobrança ou contratar um serviço.",
  },
  {
    nome: "Internet e dados",
    chave: /(internet|digital|dados pessoais|LGPD|13\.?709|rede social|plataforma|aplicativo|intelig[êe]ncia artificial|cibern)/i,
    quem: "quem usa internet, aplicativos e redes sociais, e as empresas de tecnologia",
    dia: "Pode mudar o que acontece com seus dados, o que aparece nas redes sociais e as regras para aplicativos e sites.",
  },
  {
    nome: "Meio ambiente",
    chave: /(ambient|floresta|desmatamento|[áa]gua|saneamento|res[íi]duo|lixo|polui|clima|animal|animais|fauna|queimada|Florestal)/i,
    quem: "toda a população, além de produtores e empresas que usam recursos naturais",
    dia: "Pode mudar a qualidade do ar e da água, a coleta de lixo, a proteção de florestas e animais, e as regras para quem produz.",
  },
  {
    nome: "Campo e terra",
    chave: /(rural|agricult|agro|agropecu|fazend|im[óo]ve(l|is) rura|reforma agr[áa]ria|terra ind[íi]gena|faixa de fronteira|quilombola)/i,
    quem: "produtores rurais, donos de terra e comunidades do campo",
    dia: "Pode mudar quem é dono de uma terra, como se produz no campo e, indiretamente, o preço dos alimentos.",
  },
  {
    nome: "Moradia e cidades",
    chave: /(moradia|habita[çc][ãa]o|Minha Casa|aluguel|im[óo]vel|urban|condom[íi]nio)/i,
    quem: "quem mora de aluguel, quer comprar uma casa ou vive na área citada",
    dia: "Pode mudar o acesso à moradia, regras de aluguel e de imóveis, e serviços da cidade.",
  },
  {
    nome: "Energia e combustíveis",
    chave: /(energia|el[ée]tric|combust[íi]vel|gasolina|diesel|\bg[áa]s\b|petr[óo]leo|conta de luz|solar)/i,
    quem: "quem paga conta de luz ou abastece o carro, e as empresas do setor",
    dia: "Pode mexer na conta de luz, no preço da gasolina e do gás de cozinha.",
  },
  {
    nome: "Eleições e política",
    chave: /(elei[çc]|eleitoral|partid|candidat|9\.?504|4\.?737|inelegib|mandato|voto)/i,
    quem: "eleitores, candidatos e partidos",
    dia: "Pode mudar como se vota, quem pode se candidatar e as regras das campanhas.",
  },
  {
    nome: "Homenagem",
    chave: /(denomina|homenag|t[íi]tulo de cidad|cidad[ãa]o honor|inscreve o nome|Livro dos Her[óo]is|Dia (Nacional|Estadual|Municipal)|calend[áa]rio oficial|utilidade p[úu]blica|Semana (Nacional|Estadual))/i,
    quem: "a pessoa, data ou entidade homenageada; para a maioria das pessoas, não muda regras",
    dia: "No dia a dia, quase nada muda: o efeito é simbólico, como dar nome a uma rua ou criar uma data no calendário para chamar atenção a um tema.",
  },
  {
    nome: "Cultura e esporte",
    chave: /(\bcultur|artist|m[úu]sica|cinema|esport|atleta|turismo|patrim[ôo]nio hist)/i,
    quem: "artistas, atletas, o público e quem trabalha no setor",
    dia: "Pode mudar o apoio a eventos, espaços culturais e esportivos, e o acesso das pessoas a eles.",
  },
];

const artigo = (nome: string) => (/^(Lei|lei|Constituição|CLT|parte)/.test(nome) ? "a" : "o");

/** Ementa mais fácil de ler: leis pelo nome, sem "e dá outras providências". */
export function simplificarEmenta(ementa: string): string {
  let t = ementa.trim().replace(/\s+/g, " ");
  for (const [re, nome] of LEIS) {
    const comData = new RegExp(`(?:a |o |da |do |na |no )?(?:${re.source})[\\d.]*(?:,?\\s*de\\s*\\d{1,2}º?\\s*de\\s*[a-zç]+\\s*de\\s*\\d{4})?`, "i");
    t = t.replace(comData, (m) => {
      const prep = m.match(/^(da|do|na|no) /i)?.[1]?.toLowerCase();
      const a = artigo(nome);
      if (prep === "da" || prep === "do") return `d${a} ${nome}`;
      if (prep === "na" || prep === "no") return `n${a} ${nome}`;
      return `${/^(a|o) /i.test(m) ? `${a} ` : ""}${nome}`;
    });
  }
  return t
    .replace(/,?\s*e d[áa] outras provid[êe]ncias\.?$/i, "")
    .replace(/\bos art\.\s*/gi, "o artigo ")
    .replace(/\barts?\.\s*/gi, (m) => (/s/i.test(m.slice(3, 4)) ? "artigos " : "artigo "))
    .replace(/\.$/, "")
    .trim();
}

function leisCitadas(ementa: string): string[] {
  return LEIS.filter(([re]) => re.test(ementa)).map(([, nome]) => nome);
}

function assunto(ementa: string): string {
  const m = ementa.match(/(?:disp[õo]e sobre|trata d[eao]s?|sobre)\s+(.+?)(?:[,;.]|$)/i);
  return m?.[1] ? m[1].replace(/\s+e d[áa] outras.*$/i, "").trim() : "o tema descrito na ementa";
}

function acaoPrincipal(ementa: string, tipo: Tipo | null, leis: string[]): { propoe: string; muda: string } {
  const e = ementa;
  const lei = leis[0] ? `${artigo(leis[0])} ${leis[0]}` : "uma lei que já existe";
  if (tipo === TIPOS.PRL) {
    if (/constitucionalidade/i.test(e) && /aprova[çc][ãa]o|substitutivo|na forma/i.test(e))
      return {
        propoe: "O relator diz que o projeto analisado respeita a Constituição e está bem escrito, e recomenda aprovar (às vezes com mudanças no texto).",
        muda: "Sozinho, não muda nenhuma regra. Mas deixa o projeto mais perto de ser votado e aprovado.",
      };
    if (/rejei[çc][ãa]o|inconstitucional|injuridicidade/i.test(e))
      return {
        propoe: "O relator recomenda rejeitar o projeto analisado.",
        muda: "Se a comissão concordar, o projeto pode ser arquivado e não seguir adiante.",
      };
    return {
      propoe: "O relator dá a opinião dele sobre outro projeto e recomenda o que a comissão deve fazer.",
      muda: "Sozinho, não muda regras: orienta a votação na comissão.",
    };
  }
  if (/invers[ãa]o d[ae] pauta/i.test(e))
    return {
      propoe: "Pede para mudar a ordem das votações do dia, para que um projeto seja votado antes dos outros.",
      muda: "Não muda nenhuma lei. Faz um projeto andar mais rápido, ou ser votado antes de outro.",
    };
  if (/urg[êe]ncia/i.test(e) && tipo?.instrumento)
    return {
      propoe: "Pede urgência: que o projeto pule etapas e seja votado mais rápido.",
      muda: "Não muda a lei por si só, mas acelera a votação de um projeto.",
    };
  if (/audi[êe]ncia p[úu]blica/i.test(e))
    return {
      propoe: "Pede uma audiência pública: uma reunião aberta para ouvir especialistas, autoridades e a sociedade sobre um tema.",
      muda: "Não muda regras. Ajuda os parlamentares a entender melhor o assunto antes de decidir.",
    };
  if (/informa[çc][õo]es|convoca|convida/i.test(e) && tipo?.instrumento)
    return {
      propoe: "Pede que uma autoridade dê explicações ou envie informações.",
      muda: "Não muda regras. Obriga o governo a prestar contas sobre o assunto.",
    };
  if (/\bsusta\b/i.test(e))
    return {
      propoe: "Quer cancelar um ato do governo (como um decreto ou uma portaria) que, para o autor, passou dos limites.",
      muda: "Se aprovado, aquele ato do governo deixa de valer e volta a regra de antes.",
    };
  if (/\brevoga/i.test(e))
    return {
      propoe: `Quer cancelar uma regra que existe hoje${leis[0] ? `, que está n${lei}` : ""}.`,
      muda: "Se aprovado, aquela regra deixa de existir e ninguém precisa mais segui-la.",
    };
  if (/isen[çc][ãa]o|isenta|reduz.*al[íi]quota|al[íi]quota zero/i.test(e))
    return {
      propoe: "Quer tirar ou diminuir a cobrança de um imposto em certos casos.",
      muda: "Quem se encaixa nos casos descritos paga menos imposto (ou nenhum). O governo arrecada um pouco menos.",
    };
  if (/\b(pro[íi]be|veda|vedando|proibi[çc][ãa]o)\b/i.test(e))
    return {
      propoe: "Quer proibir uma prática.",
      muda: "Se aprovado, aquilo passa a ser proibido, e quem desrespeitar pode ser punido.",
    };
  if (/\b(obriga|torna obrigat[óo]ri|obrigatoriedade|exige)\b/i.test(e))
    return {
      propoe: "Quer tornar algo obrigatório.",
      muda: "Se aprovado, pessoas, empresas ou o governo passam a ser obrigados a fazer o que a regra diz.",
    };
  if (/\b(aumenta|agrava|majora).*pena|\bpena\b.*\b(aumento|agravad)/i.test(e) || /tipifica|crime de/i.test(e))
    return {
      propoe: "Quer criar um crime novo ou aumentar a punição para um crime.",
      muda: "Se aprovado, a conduta descrita passa a ser punida, ou punida com mais rigor.",
    };
  if (/denomina|homenag|t[íi]tulo de cidad|inscreve o nome|Dia (Nacional|Estadual|Municipal)|calend[áa]rio|utilidade p[úu]blica/i.test(e))
    return {
      propoe: "Quer fazer uma homenagem: dar um nome, um título ou criar uma data comemorativa.",
      muda: "Não cria obrigações para a população. A mudança é simbólica.",
    };
  if (/\b(institui|cria)\b/i.test(e))
    return {
      propoe: "Quer criar algo que ainda não existe: um programa, uma política, um direito ou um órgão.",
      muda: "Se aprovado, passa a existir algo novo, com regras próprias, que antes não havia.",
    };
  if (/\b(altera|acrescenta|d[áa] nova reda[çc][ãa]o|modifica|inclui|insere)\b/i.test(e))
    return {
      propoe: `Quer mudar o texto ${leis[0] ? `d${lei}` : "de uma lei que já existe"}: acrescentar, trocar ou reescrever um trecho.`,
      muda: `${lei.charAt(0).toUpperCase()}${lei.slice(1)} continua valendo, mas com uma regra nova ou diferente no ponto alterado.`,
    };
  if (/disp[õo]e sobre|estabelece|regulamenta|define/i.test(e))
    return {
      propoe: `Quer criar regras sobre ${assunto(e)}.`,
      muda: "Se aprovado, passa a haver regras claras sobre esse assunto, que todos os envolvidos precisam seguir.",
    };
  if (tipo?.instrumento)
    return { propoe: "É um pedido ou manifestação formal sobre o assunto da ementa.", muda: "Não muda leis por si só." };
  return {
    propoe: "Propõe o que está descrito na ementa abaixo.",
    muda: "Se aprovado, a regra descrita passa a valer para todos os envolvidos.",
  };
}

export function explicarProjeto(titulo: string, ementa: string, casa: CasaProjeto): ExplicacaoProjeto {
  const sigla = (titulo.match(/^[A-ZÇ]+/i)?.[0] ?? "").toUpperCase();
  const tipo = tipoDe(sigla);
  const leis = leisCitadas(ementa);
  const legivel = simplificarEmenta(ementa);
  const tema = TEMAS.find((t) => t.chave.test(`${ementa} ${legivel}`)) ?? null;
  const { propoe, muda } = acaoPrincipal(ementa, tipo, leis);
  const instrumento = !!tipo?.instrumento;
  const ondeBase = `Acontece ${NOME_CASA[casa]}.`;
  const onde =
    leis.length > 0
      ? `${ondeBase} No texto, mexe ${leis.length > 1 ? "nestas leis" : "nesta lei"}: ${leis.join(", ")}.`
      : ondeBase;

  return {
    tipo: tipo?.nome ?? (sigla ? `Proposição (${sigla})` : "Proposição"),
    resumo: legivel,
    tema: tema?.nome ?? null,
    paraQueServe: tipo?.serve ?? "É um documento apresentado por um parlamentar para ser analisado pela casa.",
    oQuePropoe: propoe,
    oQueMuda: muda,
    paraQuem: instrumento
      ? `Diretamente, afeta o andamento do trabalho na casa. ${tema ? `O assunto por trás interessa a ${tema.quem}.` : "O assunto por trás interessa a quem seria afetado pelo projeto analisado."}`
      : tema
        ? `Principalmente ${tema.quem}.`
        : "Quem se encaixa na situação descrita na ementa. Para saber exatamente, vale ler o texto completo.",
    onde,
    como: tipo?.como(casa) ?? `É analisado ${NOME_CASA[casa]}, conforme as regras da casa.`,
    porque: tipo?.porque ?? "Parlamentares apresentam propostas para resolver problemas que encontram na sociedade.",
    diaADia: instrumento
      ? "Por enquanto, nada muda no seu dia a dia. Este documento é uma etapa do trabalho: ajuda a decidir o futuro de outro projeto ou a cobrar o governo."
      : tema
        ? `${tema.dia} Lembre: só muda alguma coisa se for aprovado em todas as etapas.`
        : "Só muda alguma coisa se for aprovado em todas as etapas. Enquanto isso, as regras de hoje continuam valendo.",
    instrumento,
  };
}
