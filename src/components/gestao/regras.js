// Regras e constantes da área de Gestão (sem componentes, para o fast refresh).

export const SITUACOES = [
  { value: "normal", label: "Normal", tom: "verde" },
  { value: "suspenso", label: "Suspenso", tom: "ambar" },
  { value: "expulso", label: "Expulso", tom: "vermelho" },
];

/** Ignora acentos e maiúsculas na busca. */
export const textoBusca = (valor = "") => String(valor).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

const emailValido = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email).trim());

/** Validação do formulário da equipe; devolve a mensagem do primeiro problema ou "". */
export function validarUsuario(form, { novo }) {
  if (!form.nome.trim()) return "Informe o nome.";
  if (!emailValido(form.email)) return "Informe um e-mail válido.";
  if (novo && String(form.password).length < 6) return "A senha inicial precisa ter pelo menos 6 caracteres.";
  if (!form.role_id) return "Escolha a função.";
  return "";
}

/** Validação do formulário de aluno. */
export function validarAluno(form) {
  if (!form.nome.trim()) return "Informe o nome do aluno.";
  if (!form.matricula.trim()) return "Informe a matrícula.";
  if (!form.escola_id) return "Escolha a escola.";
  if (!form.turma_id) return "Escolha a turma.";
  const digitos = String(form.responsavel_whatsapp || "").replace(/\D/g, "");
  if (digitos && ![10, 11, 12, 13].includes(digitos.length)) return "Informe um WhatsApp válido com DDD.";
  if (form.whatsapp_opt_in && (!digitos || !form.responsavel_nome.trim())) return "Para ativar os avisos, preencha o nome e o WhatsApp do responsável.";
  return "";
}

// Ajustes visuais dos botões da Gestão (o "!" garante prioridade sobre a variante).
export const BOTAO_CONTORNO = "border-slate-300! bg-white! text-slate-800! hover:bg-slate-50! dark:border-slate-700! dark:bg-slate-900! dark:text-slate-100! dark:hover:bg-slate-800!";
export const BOTAO_EXCLUIR = "text-red-600! hover:bg-red-50! dark:text-red-400! dark:hover:bg-red-950/40!";
