// Chamadas do Portal do aluno. O aluno não tem sessão do Supabase: cada
// função confere matrícula e senha no servidor e devolve só os dados dele.
import { supabasePublico as supabase } from "../utils/supabase";

const lista = ({ data, error }) => {
  if (error) throw error;
  return Array.isArray(data) ? data : [];
};

/** Cria o conjunto de consultas do portal para as credenciais informadas. */
export function criarPortalAluno({ matricula, senha }) {
  const credenciais = { p_matricula: String(matricula || "").trim(), p_senha: senha };
  return {
    horario: async () => lista(await supabase.rpc("portal_aluno_horario", credenciais)),
    frequencia: async (dias = 60) => lista(await supabase.rpc("portal_aluno_frequencia", { ...credenciais, p_dias: dias })),
    avisos: async () => lista(await supabase.rpc("portal_aluno_avisos", credenciais)),
    revisoes: async () => lista(await supabase.rpc("portal_aluno_revisoes", credenciais)),
    pedirRevisao: async (ocorrenciaId, mensagem) => {
      const [resposta] = lista(await supabase.rpc("portal_aluno_pedir_revisao", { ...credenciais, p_ocorrencia_id: ocorrenciaId, p_mensagem: mensagem }));
      return resposta || { sucesso: false, mensagem: "Não foi possível enviar o pedido." };
    },
  };
}

// Horários dos tempos (iguais aos usados na exportação do horário).
export const HORA_DO_TEMPO = { 1: "7h20", 2: "8h10", 3: "9h30", 4: "10h20", 5: "11h10", 6: "13h00", 7: "13h50", 8: "15h00", 9: "15h50" };
export const DIAS_SEMANA = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta"];

/** Grade { [dia]: { [aula]: aula } } a partir das linhas do servidor. */
export function montarGradeAluno(linhas) {
  const grade = {};
  linhas.forEach((l) => { (grade[l.dia] ||= {})[l.aula] = l; });
  const ultimaAula = linhas.reduce((max, l) => Math.max(max, Number(l.aula)), 0);
  return { grade, aulas: Array.from({ length: Math.max(ultimaAula, linhas.length ? 9 : 0) }, (_, i) => i + 1) };
}

/** Agrupa entradas e saídas por dia (mais recente primeiro). */
export function agruparFrequencia(registros) {
  const dias = new Map();
  registros.forEach((r) => {
    if (!dias.has(r.data)) dias.set(r.data, { data: r.data, entrada: null, saida: null, saidaAntecipada: false, motivo: null });
    const dia = dias.get(r.data);
    const hora = r.registrado_em;
    if (r.tipo === "entrada" && (!dia.entrada || hora < dia.entrada)) dia.entrada = hora;
    if (r.tipo === "saida" && (!dia.saida || hora > dia.saida)) dia.saida = hora;
    if (r.saida_antecipada) { dia.saidaAntecipada = true; dia.motivo = r.motivo || dia.motivo; }
  });
  return [...dias.values()].sort((a, b) => String(b.data).localeCompare(String(a.data)));
}
