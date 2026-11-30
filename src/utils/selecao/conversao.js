/**
 * Conversão de componentes curriculares do histórico (Edital, item 5.1 d).
 *
 * Quando a escola de origem usa componentes diferentes da BNCC, cada disciplina
 * do histórico é associada ao componente da BNCC em que "conta como nota":
 *   Redação e Literatura Brasileira → Língua Portuguesa
 *   Física, Química e Biologia      → Ciências
 *   Geometria                       → Matemática
 *   Outros casos                    → consultar a Coedp e escolher manualmente.
 *
 * Regra de combinação aplicada (validar com a comissão): em cada ano, a nota do
 * componente BNCC é a média aritmética de todas as notas que contam para ele
 * naquele ano — a nota do próprio componente (se houver no histórico) e as das
 * disciplinas convertidas — arredondada para 2 casas decimais.
 */
import { COMPONENTES, ANOS, parseNota } from "./regras.js";
import { normalizarNome } from "./duplicidade.js";

export const SUGESTOES_CONVERSAO = [
  { nome: "Redação", destino: "LP" },
  { nome: "Literatura Brasileira", destino: "LP" },
  { nome: "Literatura", destino: "LP" },
  { nome: "Gramática", destino: "LP" },
  { nome: "Física", destino: "CIE" },
  { nome: "Química", destino: "CIE" },
  { nome: "Biologia", destino: "CIE" },
  { nome: "Geometria", destino: "MAT" },
];

/** Componente BNCC sugerido para o nome de disciplina digitado (ou null). */
export function destinoSugerido(nomeDisciplina) {
  const alvo = normalizarNome(nomeDisciplina);
  if (!alvo) return null;
  const exata = SUGESTOES_CONVERSAO.find((s) => normalizarNome(s.nome) === alvo);
  if (exata) return exata.destino;
  const parcial = SUGESTOES_CONVERSAO.find((s) => alvo.includes(normalizarNome(s.nome)));
  return parcial?.destino || null;
}

const arred2 = (n) => Math.round(n * 100) / 100;

/**
 * Aplica a conversão.
 * @param {object} notasBase   notas digitadas nos componentes BNCC {LP: {"6": 8, ...}}
 * @param {Array}  disciplinas [{nome, destino, notas: {"6": 9, ...}}]
 * @returns {{ notas, detalhes }}
 *   notas: notas finais por componente/ano (números ou null)
 *   detalhes: { "CIE-8": { valores: [{origem, nota}], resultado } } só para células convertidas
 */
export function aplicarConversao(notasBase = {}, disciplinas = [], anos = ANOS) {
  const notas = {};
  const detalhes = {};
  for (const comp of COMPONENTES.map((c) => c.codigo)) {
    notas[comp] = {};
    for (const ano of anos.map(String)) {
      const valores = [];
      const base = parseNota(notasBase?.[comp]?.[ano]);
      if (base !== null) valores.push({ origem: COMPONENTES.find((c) => c.codigo === comp).nome, nota: base });
      for (const d of disciplinas || []) {
        if (d?.destino !== comp) continue;
        const v = parseNota(d.notas?.[ano]);
        if (v !== null) valores.push({ origem: d.nome?.trim() || "Disciplina sem nome", nota: v });
      }
      if (!valores.length) {
        notas[comp][ano] = null;
        continue;
      }
      const resultado = arred2(valores.reduce((s, v) => s + v.nota, 0) / valores.length);
      notas[comp][ano] = resultado;
      const houveConversao = valores.some((v, i) => i > 0 || base === null);
      if (houveConversao) detalhes[`${comp}-${ano}`] = { valores, resultado };
    }
  }
  return { notas, detalhes };
}

/**
 * Disciplinas para salvar: com nome e ao menos uma nota. O destino pode ficar
 * vazio ("correlacionar depois"): a disciplina é guardada, mas não entra na média.
 */
export function disciplinasValidas(disciplinas = []) {
  return disciplinas
    .filter((d) => d?.nome?.trim() && Object.values(d.notas || {}).some((v) => parseNota(v) !== null))
    .map((d) => ({
      nome: d.nome.trim(),
      destino: d.destino || null,
      notas: Object.fromEntries(ANOS.map((a) => [String(a), parseNota(d.notas?.[String(a)])])),
    }));
}

/** Disciplinas guardadas que ainda não foram correlacionadas a um componente da BNCC. */
export function disciplinasPendentes(notasHistorico) {
  return (notasHistorico?.disciplinas || []).filter((d) => !d?.destino);
}

export function errosConversao(disciplinas = []) {
  const erros = [];
  disciplinas.forEach((d, i) => {
    const temNota = Object.values(d?.notas || {}).some((v) => String(v ?? "").trim() !== "");
    if (!temNota && !d?.nome?.trim()) return;
    if (!d?.nome?.trim()) erros.push(`Linha ${i + 1}: informe o nome da disciplina.`);
    for (const [ano, v] of Object.entries(d?.notas || {})) {
      const n = parseNota(v);
      if (String(v ?? "").trim() !== "" && (n === null || n < 0 || n > 10)) erros.push(`${d?.nome || `Linha ${i + 1}`}: nota inválida no ${ano}º ano.`);
    }
  });
  return erros;
}

/**
 * Recalcula as notas finais a partir do histórico guardado (usado ao correlacionar
 * disciplinas depois que a inscrição já foi salva).
 */
export function recalcularComHistorico(notasHistorico, anos = ANOS) {
  const base = notasHistorico?.base || {};
  const disciplinas = notasHistorico?.disciplinas || [];
  return aplicarConversao(base, disciplinas, anos);
}
