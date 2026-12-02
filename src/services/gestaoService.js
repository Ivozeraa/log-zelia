// Acesso ao banco da área de Gestão (equipe e alunos). As páginas só cuidam
// de tela; aqui ficam as consultas e as regras de gravação.
import { supabase } from "../utils/supabase";

const CAMPOS_USUARIO = "id, nome, email, role_id, escola_id, pdt, created_at";
const CAMPOS_ALUNO = "id, nome, matricula, turma_id, escola_id, status, responsavel_nome, responsavel_whatsapp, responsavel_whatsapp_opt_in_em";

const conferir = ({ data, error }) => {
  if (error) throw error;
  return data;
};

/** Quem tem escola definida (e não é administrador geral) só vê a própria escola. */
export const escolaDoEscopo = (usuario) => (Number(usuario?.role_id) !== 1 && usuario?.escola_id ? usuario.escola_id : null);

const porEscola = (consulta, escolaId, coluna = "escola_id") => (escolaId ? consulta.eq(coluna, escolaId) : consulta);

// ---------------------------------------------------------------- equipe

export async function carregarEquipe({ escolaId } = {}) {
  const [usuarios, escolas] = await Promise.all([
    porEscola(supabase.from("usuarios").select(CAMPOS_USUARIO).order("nome"), escolaId),
    porEscola(supabase.from("escolas").select("id, nome").order("nome"), escolaId, "id"),
  ]);
  return { usuarios: conferir(usuarios) || [], escolas: conferir(escolas) || [] };
}

/** Cria o acesso pela função create-user (Auth + perfil). Devolve o usuário criado. */
export async function criarUsuario(dados) {
  const corpo = {
    nome: dados.nome.trim(),
    email: dados.email.trim().toLowerCase(),
    password: dados.password,
    role_id: Number(dados.role_id),
    escola_id: dados.escola_id || null,
    pdt: Boolean(dados.pdt),
  };
  const { data, error } = await supabase.functions.invoke("create-user", { body: corpo });
  if (error) {
    let detalhe = "";
    try { detalhe = (await error.context?.json())?.error || ""; } catch { /* sem corpo */ }
    throw new Error(detalhe || "Não foi possível criar o usuário.");
  }
  if (data?.error) throw new Error(data.error);
  return { id: data?.user?.id, ...corpo, created_at: new Date().toISOString() };
}

export async function atualizarUsuario(id, dados) {
  const alteracoes = {
    nome: dados.nome.trim(),
    email: dados.email.trim().toLowerCase(),
    role_id: Number(dados.role_id),
    escola_id: dados.escola_id || null,
    pdt: Boolean(dados.pdt),
  };
  conferir(await supabase.from("usuarios").update(alteracoes).eq("id", id));
  return alteracoes;
}

/** Exclusão exige a senha de quem está excluindo. */
export async function excluirUsuario(id, { email, senha }) {
  const { error: erroSenha } = await supabase.auth.signInWithPassword({ email, password: senha });
  if (erroSenha) throw new Error("Senha incorreta.");
  conferir(await supabase.from("usuarios").delete().eq("id", id));
}

// ---------------------------------------------------------------- alunos

export async function carregarAlunos({ escolaId } = {}) {
  const [alunos, turmas, escolas] = await Promise.all([
    porEscola(supabase.from("alunos").select(CAMPOS_ALUNO).order("nome"), escolaId),
    porEscola(supabase.from("turmas").select("id, nome, escola_id").order("nome"), escolaId),
    porEscola(supabase.from("escolas").select("id, nome").order("nome"), escolaId, "id"),
  ]);
  return { alunos: conferir(alunos) || [], turmas: conferir(turmas) || [], escolas: conferir(escolas) || [] };
}

const traduzirErroAluno = (error) => {
  if (error?.code === "23505") return new Error("Já existe um aluno com essa matrícula.");
  if (error?.code === "23503") return new Error("Não é possível excluir: há registros de frequência ou notificações ligados a esse aluno.");
  return error;
};

/**
 * Grava os dados do aluno. A autorização de WhatsApp é registrada depois do
 * telefone, porque o gatilho do banco anula a autorização quando o número muda.
 */
export async function salvarAluno({ id, dados, autorizadoPor }) {
  const telefone = dados.responsavel_whatsapp.trim() || null;
  const base = {
    nome: dados.nome.trim(),
    matricula: dados.matricula.trim(),
    turma_id: dados.turma_id,
    escola_id: dados.escola_id,
    status: dados.status || "normal",
    responsavel_nome: dados.responsavel_nome.trim() || null,
    responsavel_whatsapp: telefone,
  };
  const consulta = id
    ? supabase.from("alunos").update({ ...base, responsavel_whatsapp_opt_in_em: null, responsavel_whatsapp_opt_in_por: null }).eq("id", id).select(CAMPOS_ALUNO).single()
    : supabase.from("alunos").insert(base).select(CAMPOS_ALUNO).single();
  const { data, error } = await consulta;
  if (error) throw traduzirErroAluno(error);
  if (!dados.whatsapp_opt_in) return data;
  const quando = new Date().toISOString();
  const { error: erroAutorizacao } = await supabase.from("alunos")
    .update({ responsavel_whatsapp_opt_in_em: quando, responsavel_whatsapp_opt_in_por: autorizadoPor || null })
    .eq("id", data.id);
  if (erroAutorizacao) throw new Error("Dados salvos, mas não foi possível registrar a autorização do WhatsApp.");
  return { ...data, responsavel_whatsapp_opt_in_em: quando };
}

export async function excluirAluno(id) {
  const { error } = await supabase.from("alunos").delete().eq("id", id);
  if (error) throw traduzirErroAluno(error);
}

export async function importarAlunos(linhas) {
  const { data, error } = await supabase.from("alunos").insert(linhas).select(CAMPOS_ALUNO);
  if (error) throw traduzirErroAluno(error);
  return data || [];
}

export async function transferirTurma({ origem, destino, escolaId }) {
  conferir(await porEscola(supabase.from("alunos").update({ turma_id: destino }).eq("turma_id", origem), escolaId));
}

export async function excluirAlunosDaTurma({ turmaId, escolaId }) {
  const { error } = await porEscola(supabase.from("alunos").delete().eq("turma_id", turmaId), escolaId);
  if (error) throw traduzirErroAluno(error);
}

export async function ocorrenciasDosAlunos(alunoIds) {
  return conferir(await supabase
    .from("ocorrencias")
    .select("id, aluno_id, categoria, tipo, descricao, data_ocorrido, professor_nome, ocorrencia_origem_id")
    .in("aluno_id", alunoIds)) || [];
}

// ---------------------------------------------------------------- portal do aluno

export async function listarRevisoes({ escolaId } = {}) {
  return conferir(await porEscola(supabase.from("aluno_revisoes")
    .select("id, status, mensagem, resposta, created_at, respondido_em, aluno_id, ocorrencia_id, aluno:alunos(nome, matricula, turma:turmas(nome)), ocorrencia:ocorrencias(data_ocorrido, categoria, tipo, descricao, professor_nome), respondente:usuarios(nome)")
    .order("created_at", { ascending: false })
    .limit(300), escolaId)) || [];
}

export async function responderRevisao(id, { status, resposta }) {
  return conferir(await supabase.from("aluno_revisoes")
    .update({ status, resposta: resposta.trim() })
    .eq("id", id)
    .select("id, status, resposta, respondido_em")
    .single());
}

export async function listarAvisosAlunos({ escolaId } = {}) {
  return conferir(await porEscola(supabase.from("avisos_alunos")
    .select("id, escola_id, titulo, conteudo, inicio_em, fim_em, publicado, created_at")
    .order("inicio_em", { ascending: false })
    .limit(100), escolaId)) || [];
}

export async function salvarAvisoAluno(aviso) {
  const dados = {
    escola_id: aviso.escola_id,
    titulo: aviso.titulo.trim(),
    conteudo: aviso.conteudo.trim(),
    inicio_em: aviso.inicio_em,
    fim_em: aviso.fim_em || null,
    publicado: Boolean(aviso.publicado),
  };
  const consulta = aviso.id
    ? supabase.from("avisos_alunos").update(dados).eq("id", aviso.id)
    : supabase.from("avisos_alunos").insert(dados);
  return conferir(await consulta.select("id, escola_id, titulo, conteudo, inicio_em, fim_em, publicado, created_at").single());
}

export async function excluirAvisoAluno(id) {
  conferir(await supabase.from("avisos_alunos").delete().eq("id", id));
}
