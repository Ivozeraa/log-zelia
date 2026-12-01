export const FAQ_ITEMS = [
  {
    pergunta: "Como registrar uma ocorrência?",
    resposta:
      'Acesse a página Início e clique em "Adicionar Advertência". Selecione a escola, turma, aluno(s) e preencha os dados da ocorrência.',
  },
  {
    pergunta: "Como suspender um aluno?",
    resposta:
      'Na tela de registro, selecione "Suspensão" em Tipo de advertência. Informe as datas de início e término. O sistema atualiza o status automaticamente.',
  },
  {
    pergunta: "Posso registrar para vários alunos ao mesmo tempo?",
    resposta:
      'Sim! No campo "Aluno(s)" é possível selecionar múltiplos alunos. A mesma ocorrência será registrada para todos.',
  },
  {
    pergunta: "Quem pode ver o painel de gestão?",
    resposta:
      "A aba Gestão é visível apenas para usuários com perfil de gestor, coordenador ou administrador.",
  },
  {
    pergunta: "Como redefinir minha senha?",
    resposta:
      'Acesse a página de login e clique em "Esqueci minha senha". Um link de redefinição será enviado para o e-mail cadastrado.',
  },
];

export const CATEGORIAS = [
  { value: "", label: "Selecionar categoria" },
  { value: "acesso", label: "Acesso e login" },
  { value: "ocorrencia", label: "Registrar ocorrência" },
  { value: "relatorios", label: "Relatórios" },
  { value: "alunos", label: "Gestão de alunos" },
  { value: "outro", label: "Outro" },
];

export const STATUS_OPTIONS = [
  { value: "", label: "Todos os status" },
  { value: "aberto", label: "Aberto" },
  { value: "em_andamento", label: "Em andamento" },
  { value: "resolvido", label: "Resolvido" },
  { value: "fechado", label: "Fechado" },
];

export const STATUS_CONFIG = {
  aberto: {
    label: "Aberto",
    color: "text-amber-600",
    bg: "bg-amber-100",
    dot: "bg-amber-500",
  },
  em_andamento: {
    label: "Em andamento",
    color: "text-blue-600",
    bg: "bg-blue-100",
    dot: "bg-blue-500",
  },
  resolvido: {
    label: "Resolvido",
    color: "text-green-700",
    bg: "bg-green-100",
    dot: "bg-green-600",
  },
  fechado: {
    label: "Fechado",
    color: "text-slate-500",
    bg: "bg-slate-100",
    dot: "bg-slate-400",
  },
};

export const CATEGORIA_LABELS = {
  acesso: "Acesso e login",
  ocorrencia: "Registrar ocorrência",
  relatorios: "Relatórios",
  alunos: "Gestão de alunos",
  outro: "Outro",
};
