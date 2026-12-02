import { FC_RULES, FIXED_AREAS } from "../../services/horarioService";

// Constantes e funções puras da tela de Horários.
// Bibliotecas pesadas só são baixadas quando o usuário exporta.
export const loadPdfLibraries = () => Promise.all([
  import('jspdf'),
  import('jspdf-autotable'),
]).then(([jspdfModule, autoTableModule]) => ({
  jsPDF: jspdfModule.jsPDF,
  autoTable: autoTableModule.default,
}));

export const loadExcelLibrary = () => import('exceljs').then((module) => module.default);

export const emptyGrade = { grid: {}, schedule: [], validation: [], unscheduled: [] };

export const PROFESSOR_ROLE_ID = 4;

export const COURSE_STYLES = [
  { key: 'adm', label: 'Adm', match: /adm/i, hex: '60A5FA', rgb: [96, 165, 250] },
  { key: 'enfermagem', label: 'Enfermagem', match: /enferm/i, hex: '22C55E', rgb: [34, 197, 94] },
  { key: 'eletro', label: 'Eletro', match: /eletro/i, hex: 'F97316', rgb: [249, 115, 22] },
  { key: 'informatica', label: 'Informática', match: /inform[aá]tica/i, hex: 'DC2626', rgb: [220, 38, 38] },
];

export const DEFAULT_COURSE_STYLE = { key: 'outros', label: 'Outros', hex: '475569', rgb: [71, 85, 105] };

export const getCourseStyle = (turmaNome = '') => COURSE_STYLES.find((course) => course.match.test(turmaNome)) || DEFAULT_COURSE_STYLE;

export const CURRICULUM_COURSES = ['Administração','Eletrotécnica','Enfermagem','Informática'];

export const catalogCourseFromTurma = (nome='') => /eletro/i.test(nome) ? 'Eletrotécnica' : /enferm/i.test(nome) ? 'Enfermagem' : /inform[aá]tica/i.test(nome) ? 'Informática' : /adm/i.test(nome) ? 'Administração' : '';

export const SCHEDULE_EXPORT_ROWS = [
  { type: 'slot', slot: 1 }, { type: 'slot', slot: 2 },
  { type: 'break', label: 'LANCHE DA MANHÃ' },
  { type: 'slot', slot: 3 }, { type: 'slot', slot: 4 }, { type: 'slot', slot: 5 },
  { type: 'break', label: 'ALMOÇO' },
  { type: 'slot', slot: 6 }, { type: 'slot', slot: 7 },
  { type: 'break', label: 'LANCHE DA TARDE' },
  { type: 'slot', slot: 8 }, { type: 'slot', slot: 9 },
];

export const SCHEDULE_LEGEND_LEFT = ['7h20 - 1º TEMPO','8h10 - 2º TEMPO','9h00 - LANCHE','9h30 - 3º TEMPO','10h20 - 4º TEMPO','11h10 - 5º TEMPO','12h - ALMOÇO'];

export const SCHEDULE_LEGEND_RIGHT = ['13h00 - 6º TEMPO','13h50 - 7º TEMPO','14h40 - LANCHE','15h - 8º TEMPO','15h50 - 9º TEMPO','16h40 - ENCERRAMENTO'];

export const PDF_EXPORT_MODES = [
  { value: 'separated', title: 'Todos separados', description: 'Uma página por turma.' },
  { value: 'course', title: 'Somente por curso', description: 'Escolha um curso e gere somente as turmas dele.' },
  { value: 'unified', title: 'Todos em uma única página', description: 'Quadro geral em A3: todas as turmas e dias numa folha só.' },
];

export const PDF_FOOTER_HEIGHT = 7;

export const PDF_TOP_MARGIN = 22;

export const firstName = (nome = '') => String(nome).trim().split(/\s+/)[0] || '';

export const cellLabel = (aula) => !aula ? '—' : aula.tipo === 'FC' ? 'FC' : [aula.disciplina, aula.professor_nome].filter(Boolean).join(' - ').toUpperCase();

export const disciplineInitials = (nome = '') => String(nome).trim().split(/\s+/).filter(Boolean).map((word) => word[0]).join('').toUpperCase();

export const cellLabelPdf = (aula) => {
  if (!aula) return '—';
  if (aula.tipo === 'FC') return ['FC', firstName(aula.professor_nome)].filter(Boolean).join(' - ').toUpperCase();
  const disciplina = String(aula.disciplina || '').trim();
  const disciplinaPdf = disciplina.split(/\s+/).filter(Boolean).length > 1 ? disciplineInitials(disciplina) : disciplina;
  return [disciplinaPdf, firstName(aula.professor_nome)].filter(Boolean).join(' - ').toUpperCase();
};

export const steps = [
  'Configuração',
  'Turmas',
  'Professores e Áreas',
  'Atribuições',
  'Disponibilidades',
  'PDT',
  'Revisão e Geração',
];

// Os ids viram uuid no banco, então o fallback também precisa ser um uuid v4.
const uuidFallback = () => 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
  const r = (Math.random() * 16) | 0;
  return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
});

export const newId = (_prefix) =>
  typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : uuidFallback();

export const normalize = (value) => (Array.isArray(value) ? value : []);

export const byId = (items, id) =>
  normalize(items).find((item) => String(item.id) === String(id));

export const selectedTurmas = (items, ids) =>
  normalize(items).filter((item) => normalize(ids).map(String).includes(String(item.id)));

export const ruleFor = (turma, semestre) => {
  const match = String(turma?.nome || '').match(/(\d+)\s*º|\b(\d+)\b/);
  const serie = match ? `${match[1] || match[2]}º` : null;
  return FC_RULES[Number(semestre) || 1]?.[serie];
};

export const makeAreas = (source = []) =>
  FIXED_AREAS.map((fixed) => {
    const existing = normalize(source).find(
      (area) => String(area?.nome || '').trim().toLowerCase() === fixed.nome.toLowerCase(),
    );
    return existing
      ? { ...existing, nome: fixed.nome, base: fixed.base }
      : { id: newId('area'), ...fixed };
  });

export const emptyConfig = (escolaId = '') => ({
  nome: '',
  escola_id: escolaId,
  ano_letivo: new Date().getFullYear(),
  semestre: 1,
  turmas: [],
  configTurmaMap: {},
  professores: [],
  professorTurmas: [],
  pdt: {},
  folgas: [],
  indisponibilidades: [],
  formacaoArea: [],
  areas: makeAreas(),
  disciplinas: [],
});
