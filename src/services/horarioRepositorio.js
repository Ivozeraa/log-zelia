// Acesso ao banco do módulo de Horários. Mantém a página livre de detalhes de
// tabela e concentra as transformações (linhas do banco ⇄ estado da tela).
import { supabase } from '../utils/supabase';
import { WEEK_DAYS } from './horarioService';
import { makeAreas } from '../components/horarios/config';

/** Converte as linhas de uma configuração no estado usado pela tela. */
export function montarConfiguracao(linhas) {
  const { config, turmas = [], areas = [], disciplinas = [], professores = [], vinculos = [], pdt = [], folgas = [], indisponibilidades = [], formacao = [] } = linhas;
  const turmaDoConfigTurma = new Map(turmas.map((row) => [String(row.id), String(row.turma_id)]));
  return {
    nome: config.nome || '',
    escola_id: config.escola_id || '',
    ano_letivo: Number(config.ano_letivo || new Date().getFullYear()),
    semestre: Number(config.semestre || 1),
    turmas: turmas.map((row) => String(row.turma_id)),
    configTurmaMap: Object.fromEntries(turmas.map((row) => [String(row.turma_id), String(row.id)])),
    professores: professores.map((row) => ({
      id: String(row.id),
      usuario_id: row.usuario_id ? String(row.usuario_id) : null,
      nome: row.nome || 'Professor',
      area_id: row.area_id ? String(row.area_id) : '',
      max_aulas_consecutivas_default: Number(row.max_aulas_consecutivas_default || 2),
      observacao: row.observacao || '',
      origem: row.origem || 'banco',
    })),
    professorTurmas: vinculos.map((row) => ({
      id: String(row.id),
      professor_id: String(row.professor_id),
      turma_id: turmaDoConfigTurma.get(String(row.config_turma_id)) || '',
      disciplina_id: row.disciplina_id ? String(row.disciplina_id) : '',
      aulas_semana: Number(row.aulas_semanais || 0),
      max_aulas_consecutivas: Number(row.max_aulas_consecutivas || 2),
    })),
    pdt: Object.fromEntries(pdt
      .map((row) => [turmaDoConfigTurma.get(String(row.config_turma_id)), String(row.professor_id)])
      .filter(([turmaId]) => turmaId)),
    folgas,
    indisponibilidades,
    formacaoArea: formacao,
    areas: makeAreas(areas),
    disciplinas: disciplinas.map((row) => ({ ...row, area_id: row.area_id ? String(row.area_id) : '' })),
  };
}

/** Converte a grade salva no formato do gerador ({ grid, schedule, validation }). */
export function montarGrade(linhas, config, turmas) {
  const turmaDoConfigTurma = new Map(Object.entries(config.configTurmaMap || {}).map(([turmaId, id]) => [String(id), turmaId]));
  const professores = new Map(config.professores.map((item) => [String(item.id), item]));
  const disciplinas = new Map(config.disciplinas.map((item) => [String(item.id), item]));
  const nomesTurmas = new Map(turmas.map((item) => [String(item.id), item.nome]));
  const grid = {};
  const schedule = [];
  const validation = [];
  [...linhas]
    .sort((a, b) => Number(a.dia_semana) - Number(b.dia_semana) || Number(a.aula_numero) - Number(b.aula_numero))
    .forEach((row) => {
      const turmaId = turmaDoConfigTurma.get(String(row.config_turma_id));
      const professor = professores.get(String(row.professor_id));
      const disciplina = row.disciplina_id ? disciplinas.get(String(row.disciplina_id)) : null;
      const fc = row.tipo === 'fc';
      const record = {
        turma_id: turmaId,
        turma_nome: nomesTurmas.get(String(turmaId)) || 'Turma',
        professor_id: row.professor_id,
        professor_nome: professor?.nome || 'Professor',
        disciplina_id: row.disciplina_id || null,
        disciplina: fc ? 'Formação para a Cidadania' : disciplina?.nome || 'Disciplina não encontrada',
        dia: WEEK_DAYS[Number(row.dia_semana) - 1] || '',
        slot: Number(row.aula_numero),
        tipo: fc ? 'FC' : 'Regular',
      };
      if (!turmaId || !professor || (!fc && !disciplina)) validation.push({ bloqueante: true, mensagem: 'A grade salva tem aulas sem turma, professor ou disciplina. Gere o horário novamente.' });
      (grid[String(turmaId)] ||= []).push(record);
      schedule.push(record);
    });
  return { grid, schedule, validation, unscheduled: [] };
}

/** Monta { configuracao, grade } a partir do JSON de horario_carregar_configuracao. */
function montarCarregada(linhas, turmas) {
  if (!linhas) throw new Error('Configuração não encontrada.');
  const { grade = [], ...resto } = linhas;
  const configuracao = montarConfiguracao(resto);
  return { configuracao, grade: grade.length ? montarGrade(grade, configuracao, turmas) : null };
}

/** Carrega uma configuração completa e a grade salva dela (uma chamada). */
export async function carregarConfiguracao(configId, turmas) {
  const { data, error } = await supabase.rpc('horario_carregar_configuracao', { p_configuracao_id: configId });
  if (error) throw error;
  return montarCarregada(data, turmas);
}

/**
 * Abertura da página numa chamada só: dados de apoio + a configuração pedida
 * (ou a mais recente) já montada. Antes eram 16 requisições em duas levas.
 */
export async function carregarInicio({ escolaId, configuracaoId } = {}) {
  const { data, error } = await supabase.rpc('horario_carregar_inicio', {
    p_escola_id: escolaId || null,
    p_configuracao_id: configuracaoId || null,
  });
  if (error) throw error;
  const { configuracao: linhas, ...base } = data;
  const carregada = linhas ? { id: String(linhas.config.id), ...montarCarregada(linhas, base.turmas) } : null;
  return { ...base, carregada };
}

/** Monta o corpo da RPC horario_salvar_configuracao a partir do estado da tela. */
export function payloadConfiguracao(configId, config, novoId) {
  const turmas = config.turmas.map((turmaId) => ({ id: config.configTurmaMap?.[String(turmaId)] || novoId(), turma_id: String(turmaId) }));
  const configTurma = Object.fromEntries(turmas.map((row) => [row.turma_id, row.id]));
  const professorIds = new Set(config.professores.map((professor) => String(professor.id)));
  return {
    id: configId,
    nome: config.nome.trim(),
    escola_id: config.escola_id,
    ano_letivo: Number(config.ano_letivo),
    semestre: Number(config.semestre),
    areas: config.areas.map((area) => ({ id: area.id, nome: area.nome, base: area.base })),
    turmas,
    disciplinas: config.disciplinas.map((d) => ({ id: d.id, nome: d.nome.trim(), area_id: d.area_id || null })),
    professores: config.professores.map((p) => ({
      id: p.id,
      usuario_id: p.usuario_id || null,
      nome: p.nome.trim(),
      area_id: p.area_id,
      max_aulas_consecutivas_default: Number(p.max_aulas_consecutivas_default || 2),
      observacao: p.observacao || null,
    })),
    vinculos: config.professorTurmas
      .filter((v) => configTurma[String(v.turma_id)])
      .map((v) => ({
        id: v.id,
        professor_id: v.professor_id,
        disciplina_id: v.disciplina_id,
        config_turma_id: configTurma[String(v.turma_id)],
        aulas_semanais: Number(v.aulas_semana),
        max_aulas_consecutivas: Number(v.max_aulas_consecutivas || 2),
      })),
    pdt: Object.entries(config.pdt || {})
      .filter(([turmaId, professorId]) => configTurma[String(turmaId)] && professorIds.has(String(professorId)))
      .map(([turmaId, professorId]) => ({ config_turma_id: configTurma[String(turmaId)], professor_id: professorId })),
    folgas: config.folgas.map((f) => ({ id: f.id, professor_id: f.professor_id, dia_semana: Number(f.dia_semana) })),
    indisponibilidades: config.indisponibilidades.map((i) => ({ id: i.id, professor_id: i.professor_id, dia_semana: Number(i.dia_semana), aula_numero: Number(i.aula_numero) })),
    formacao: config.formacaoArea.map((f) => ({ id: f.id, area_id: f.area_id, dia_semana: Number(f.dia_semana), aula_numero: Number(f.aula_numero) })),
    configTurmaMap: configTurma,
  };
}

/** Salva a configuração inteira numa transação (uma chamada). */
export async function salvarConfiguracao(payload) {
  const { configTurmaMap: _ignorado, ...corpo } = payload;
  const { data, error } = await supabase.rpc('horario_salvar_configuracao', { p_config: corpo });
  if (error) throw error;
  return String(data);
}

/** Substitui a grade gerada da configuração (uma chamada, tudo ou nada). */
export async function salvarGrade(configId, aulas) {
  const corpo = aulas.map((aula) => ({
    turma_id: aula.turma_id,
    dia_semana: WEEK_DAYS.indexOf(aula.dia) + 1,
    aula_numero: Number(aula.slot),
    professor_id: aula.professor_id,
    disciplina_id: aula.tipo === 'FC' ? null : aula.disciplina_id || null,
    tipo: aula.tipo === 'FC' ? 'fc' : 'aula',
  }));
  const { data, error } = await supabase.rpc('horario_salvar_grade', { p_configuracao_id: configId, p_aulas: corpo });
  if (error) throw error;
  return data;
}

/** Exclui a configuração; turmas, professores, vínculos e grade saem em cascata. */
export async function excluirConfiguracao(configId) {
  const { error } = await supabase.from('horario_configuracoes').delete().eq('id', configId);
  if (error) throw error;
}
