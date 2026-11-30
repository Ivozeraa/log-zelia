/**
 * Regras e constantes do processo seletivo (Edital EEEP — 1ª série).
 * Tudo aqui é puro (sem React/Supabase) para poder ser testado isoladamente.
 */

export const MOTOR_VERSAO = "selecao-ep-1.0.0";

export const COMPONENTES = [
  { codigo: "LP", nome: "Língua Portuguesa", curto: "LP" },
  { codigo: "ARTE", nome: "Arte", curto: "Arte" },
  { codigo: "EF", nome: "Educação Física", curto: "Ed. Fís." },
  { codigo: "LE", nome: "Língua Inglesa", curto: "Inglês" },
  { codigo: "GEO", nome: "Geografia", curto: "Geo" },
  { codigo: "HIST", nome: "História", curto: "Hist" },
  { codigo: "CIE", nome: "Ciências", curto: "Ciên" },
  { codigo: "MAT", nome: "Matemática", curto: "Mat" },
  { codigo: "REL", nome: "Ensino Religioso", curto: "Rel" },
];

export const ANOS = [6, 7, 8, 9];

export const REGRAS_PADRAO = {
  casas_decimais_exibicao: 4,
  componentes: COMPONENTES.map((c) => c.codigo),
  anos: ANOS,
  desempate: ["idade", "LP", "MAT"],
  bairros_regiao: [],
};

export const SITUACOES_INSCRICAO = {
  em_analise: { label: "Em análise", tone: "amber" },
  deferida: { label: "Deferida", tone: "green" },
  indeferida: { label: "Indeferida", tone: "red" },
  desistente: { label: "Desistente", tone: "slate" },
};

export const SITUACOES_DOCUMENTO = {
  pendente: { label: "Pendente", tone: "amber" },
  entregue: { label: "Entregue", tone: "green" },
  correcao: { label: "Precisa de correção", tone: "red" },
  dispensado: { label: "Dispensado", tone: "slate" },
};

export const SITUACOES_DOCUMENTACAO = {
  completa: { label: "Completa", tone: "green" },
  pendente: { label: "Pendente", tone: "amber" },
  correcao: { label: "Aguardando correção", tone: "red" },
};

export const SITUACOES_CLASSIFICACAO = {
  aprovado: { label: "Classificado", tone: "green" },
  lista_espera: { label: "Classificável", tone: "blue" },
  nao_classificado: { label: "Não classificado", tone: "slate" },
  sem_classificacao: { label: "Aguardando classificação", tone: "slate" },
};

export const CRITERIOS = {
  media: "maior média geral",
  idade: "estudante mais velho",
  LP: "maior média em Língua Portuguesa",
  MAT: "maior média em Matemática",
  inscricao: "ordem de inscrição (empate não resolvido pelo edital)",
};

export function mergeRegras(regras) {
  return { ...REGRAS_PADRAO, ...(regras || {}) };
}

/** Converte "8,5" | "8.5" | 8.5 | "" em número ou null. */
export function parseNota(valor) {
  if (valor === null || valor === undefined) return null;
  if (typeof valor === "number") return Number.isFinite(valor) ? valor : null;
  const texto = String(valor).trim().replace(",", ".");
  if (!texto || texto === "-") return null;
  const numero = Number(texto);
  return Number.isFinite(numero) ? numero : null;
}

export function notaValida(valor) {
  const n = parseNota(valor);
  return n === null || (n >= 0 && n <= 10);
}

// Notas são somadas em milésimos inteiros para evitar erro de ponto flutuante.
const ESCALA = 1000;
const paraInteiro = (nota) => Math.round(nota * ESCALA);

/**
 * Calcula a média geral (soma das notas lançadas ÷ quantidade de notas lançadas,
 * item 7.1/7.3 do edital) e as médias por componente usadas no desempate.
 */
export function calcularMedias(notas, regras = REGRAS_PADRAO) {
  const { componentes, anos } = mergeRegras(regras);
  let soma = 0;
  let quantidade = 0;
  const porComponente = {};
  const faltantes = [];

  for (const comp of componentes) {
    let somaComp = 0;
    let qtdComp = 0;
    for (const ano of anos) {
      const nota = parseNota(notas?.[comp]?.[String(ano)]);
      if (nota === null) {
        faltantes.push(`${comp}-${ano}`);
        continue;
      }
      const inteiro = paraInteiro(nota);
      somaComp += inteiro;
      qtdComp += 1;
    }
    soma += somaComp;
    quantidade += qtdComp;
    porComponente[comp] = {
      soma: somaComp,
      quantidade: qtdComp,
      media: qtdComp ? somaComp / qtdComp / ESCALA : null,
    };
  }

  return {
    soma,
    quantidade,
    totalEsperado: componentes.length * anos.length,
    media: quantidade ? soma / quantidade / ESCALA : null,
    porComponente,
    faltantes,
  };
}

/** Compara frações a/b e c/d sem divisão. Retorna >0 se a/b > c/d. */
function compararFracoes(somaA, qtdA, somaB, qtdB) {
  if (!qtdA && !qtdB) return 0;
  if (!qtdA) return -1;
  if (!qtdB) return 1;
  return somaA * qtdB - somaB * qtdA;
}

export function formatarMedia(valor, casas = 4) {
  if (valor === null || valor === undefined || Number.isNaN(valor)) return "—";
  return Number(valor).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
}

export function formatarData(iso) {
  if (!iso) return "—";
  const [y, m, d] = String(iso).slice(0, 10).split("-");
  return y && m && d ? `${d}/${m}/${y}` : String(iso);
}

/**
 * Compara dois candidatos já com médias calculadas.
 * Retorna { valor, criterio }: valor < 0 significa que A fica à frente de B.
 */
export function compararCandidatos(a, b, regras = REGRAS_PADRAO) {
  const { desempate } = mergeRegras(regras);

  const media = compararFracoes(a.calc.soma, a.calc.quantidade, b.calc.soma, b.calc.quantidade);
  if (media !== 0) return { valor: -media, criterio: "media" };

  for (const criterio of desempate) {
    if (criterio === "idade") {
      const da = String(a.data_nascimento || "9999-12-31");
      const db = String(b.data_nascimento || "9999-12-31");
      if (da !== db) return { valor: da < db ? -1 : 1, criterio: "idade" };
      continue;
    }
    const ca = a.calc.porComponente[criterio] || { soma: 0, quantidade: 0 };
    const cb = b.calc.porComponente[criterio] || { soma: 0, quantidade: 0 };
    const diff = compararFracoes(ca.soma, ca.quantidade, cb.soma, cb.quantidade);
    if (diff !== 0) return { valor: -diff, criterio };
  }

  // Edital esgotado: ordem estável pela inscrição, sinalizado para a comissão.
  return { valor: (a.numero_inscricao || 0) - (b.numero_inscricao || 0), criterio: "inscricao" };
}

export function ordenarCandidatos(lista, regras) {
  return [...lista].sort((a, b) => compararCandidatos(a, b, regras).valor);
}

/** Texto curto que explica por que A ficou à frente de B. */
export function descreverCriterio(criterio, a, b, regras) {
  const casas = mergeRegras(regras).casas_decimais_exibicao;
  switch (criterio) {
    case "media":
      return `média ${formatarMedia(a.calc.media, casas)} × ${formatarMedia(b.calc.media, casas)}`;
    case "idade":
      return `mesma média; mais velho (nasc. ${formatarData(a.data_nascimento)} × ${formatarData(b.data_nascimento)})`;
    case "LP":
    case "MAT":
      return `mesma média e mesma data de nascimento; ${CRITERIOS[criterio]} (${formatarMedia(a.calc.porComponente[criterio]?.media, casas)} × ${formatarMedia(b.calc.porComponente[criterio]?.media, casas)})`;
    default:
      return "empate em todos os critérios do edital — decisão da comissão (item 12.1)";
  }
}
