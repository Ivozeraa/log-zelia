// Acesso ao banco da Administração da plataforma (escolas e usuários).
import { supabase } from "../utils/supabase";

const conferir = ({ data, error }) => {
  if (error) throw error;
  return data;
};

/** Registro de auditoria; falhar aqui não deve desfazer a ação principal. */
async function auditar(registro) {
  const { error } = await supabase.from("logview_auditoria").insert(registro);
  if (error) console.error("Falha ao registrar auditoria:", error);
}

export const planoDaEscola = (escola) => {
  const plano = escola?.logview_escola_config?.[0]?.logview_planos;
  return { chave: plano?.chave || "basico", nome: plano?.nome || "Básico" };
};

export async function carregarEscolas() {
  const [escolas, usuarios, alunos] = await Promise.all([
    supabase.from("escolas")
      .select("id, nome, cidade, ativo, created_at, logview_escola_config(plano_id, logview_planos(chave, nome))")
      .order("nome"),
    supabase.from("usuarios").select("id", { count: "exact", head: true }),
    supabase.from("alunos").select("id", { count: "exact", head: true }),
  ]);
  return { escolas: conferir(escolas) || [], totalUsuarios: usuarios.count ?? 0, totalAlunos: alunos.count ?? 0 };
}

/** Cadastra a escola já com versão ativa, plano Básico e os recursos do plano. */
export async function criarEscola({ nome, cidade }) {
  const escola = conferir(await supabase.from("escolas")
    .insert({ nome: nome.trim(), cidade: cidade.trim() || null })
    .select("id, nome, cidade, ativo, created_at")
    .single());

  const [{ data: versao }, { data: plano }, { data: recursos }] = await Promise.all([
    supabase.from("logview_versoes").select("id").eq("ativa", true).order("numero", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("logview_planos").select("id, chave, nome").eq("chave", "basico").eq("ativo", true).maybeSingle(),
    supabase.from("logview_recursos").select("id").eq("ativo", true),
  ]);

  await supabase.from("logview_escola_config").upsert({
    escola_id: escola.id, cor_primaria: "#16a34a", cor_secundaria: "#0f172a", versao_id: versao?.id || null, plano_id: plano?.id || null,
  });

  if (recursos?.length) {
    const { data: doPlano } = plano?.id
      ? await supabase.from("logview_plano_recursos").select("recurso_id, habilitado").eq("plano_id", plano.id)
      : { data: [] };
    const padrao = new Map((doPlano || []).map((item) => [item.recurso_id, item.habilitado]));
    await supabase.from("logview_escola_recursos").upsert(recursos.map((r) => ({
      escola_id: escola.id, recurso_id: r.id, habilitado: padrao.has(r.id) ? padrao.get(r.id) : true,
    })));
  }

  await auditar({ escola_id: escola.id, acao: "criar", entidade: "escola", entidade_id: escola.id, detalhes: { nome: escola.nome, cidade: escola.cidade } });
  return { ...escola, ativo: escola.ativo ?? true, logview_escola_config: plano ? [{ plano_id: plano.id, logview_planos: { chave: plano.chave, nome: plano.nome } }] : [] };
}

export async function alterarStatusEscola(escola, ativo) {
  conferir(await supabase.from("escolas").update({ ativo }).eq("id", escola.id));
  await auditar({ escola_id: escola.id, acao: "alterar", entidade: "escola", entidade_id: escola.id, detalhes: { campo: "ativo", valor: ativo } });
}

export async function carregarUsuariosPlataforma() {
  const [usuarios, escolas] = await Promise.all([
    supabase.from("usuarios").select("id, nome, email, role_id, escola_id, pdt, created_at").order("nome"),
    supabase.from("escolas").select("id, nome, ativo").order("nome"),
  ]);
  return { usuarios: conferir(usuarios) || [], escolas: conferir(escolas) || [] };
}

/** Altera função, escola e PDT de um usuário (com auditoria do antes e depois). */
export async function atualizarUsuarioPlataforma(anterior, { role_id, escola_id, pdt }) {
  const papel = Number(role_id);
  const escola = papel === 1 ? null : escola_id || null;
  if (papel !== 1 && !escola) throw new Error("Usuários de escola precisam estar vinculados a uma escola.");
  const alteracoes = { role_id: papel, escola_id: escola, pdt: papel === 4 ? Boolean(pdt) : false };
  conferir(await supabase.from("usuarios").update(alteracoes).eq("id", anterior.id));
  await auditar({
    escola_id: escola || anterior.escola_id || null,
    acao: "alterar",
    entidade: "usuario",
    entidade_id: anterior.id,
    detalhes: { role_id_anterior: anterior.role_id ?? null, role_id: papel, escola_id_anterior: anterior.escola_id ?? null, escola_id: escola, pdt: alteracoes.pdt },
  });
  return alteracoes;
}
