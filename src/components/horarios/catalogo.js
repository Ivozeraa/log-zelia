// Catálogo de disciplinas do módulo de Horários: índice por curso/série/semestre
// com os textos já normalizados, para o modal de atribuições não refazer a
// normalização das ~500 linhas a cada tecla digitada.
import { catalogCourseFromTurma } from './config';

export const normalizarTexto = (value = '') => String(value)
  .normalize('NFD')
  .replace(/[̀-ͯ]/g, '')
  .trim()
  .toLowerCase();

const DISCIPLINAS_GERAIS = new Set([
  'lingua portuguesa', 'portugues', 'redacao', 'arte', 'lingua estrangeira ingles',
  'lingua estrangeira: ingles', 'lingua estrangeira', 'educacao fisica', 'historia',
  'geografia', 'filosofia', 'sociologia', 'matematica', 'biologia', 'fisica', 'quimica',
]);

const chaveCurriculo = (curso, serie, semestre) => `${curso}|${Number(serie)}|${Number(semestre)}`;

/** Agrupa o catálogo por curso/série/semestre e pré-calcula geral/técnica. */
export function indexarCatalogo(catalogo = []) {
  const indice = new Map();
  catalogo.forEach((row) => {
    const categoria = normalizarTexto(row.categoria);
    const nome = normalizarTexto(row.nome);
    const area = normalizarTexto(row.area_nome);
    const item = {
      row,
      nome,
      geral: categoria.includes('formacao geral') || categoria === 'geral' || DISCIPLINAS_GERAIS.has(nome),
      tecnica: categoria.includes('base tecnica') || categoria.includes('tecnica') || area.includes('tecnic'),
    };
    const chave = chaveCurriculo(normalizarTexto(row.curso), row.serie, row.semestre);
    if (!indice.has(chave)) indice.set(chave, []);
    indice.get(chave).push(item);
  });
  indice.forEach((itens) => itens.sort((a, b) => Number(a.row.ordem || 0) - Number(b.row.ordem || 0) || String(a.row.nome).localeCompare(String(b.row.nome))));
  return indice;
}

/** Curso e série de uma turma pelo nome ("2º Informática" → informatica / 2). */
export function curriculoDaTurma(turma) {
  const curso = normalizarTexto(catalogCourseFromTurma(turma?.nome));
  const match = String(turma?.nome || '').match(/(\d+)\s*º|\b(\d+)\b/);
  return { curso, serie: match ? Number(match[1] || match[2]) : null };
}

/**
 * Matérias que podem ser atribuídas às turmas escolhidas: as do currículo de
 * cada turma, filtradas pela base do professor (técnica ou geral). Com várias
 * turmas, só as matérias comuns a todas.
 */
export function materiasCompativeis({ indice, turmas, semestre, tecnico }) {
  if (!turmas.length) return [];
  const curriculos = turmas.map(curriculoDaTurma);
  if (curriculos.some((item) => !item.curso || !item.serie)) return [];
  const daBase = (item) => (tecnico ? item.tecnica : item.geral);
  const listas = curriculos.map((c) => (indice.get(chaveCurriculo(c.curso, c.serie, semestre)) || []).filter(daBase));
  const [primeira, ...outras] = listas;
  const nomesComuns = outras.map((lista) => new Set(lista.map((item) => item.nome)));
  const vistos = new Set();
  return primeira
    .filter((item) => nomesComuns.every((nomes) => nomes.has(item.nome)))
    .filter((item) => (vistos.has(item.nome) ? false : vistos.add(item.nome)))
    .map((item) => ({ value: String(item.row.id), label: item.row.nome }));
}
