/**
 * Acesso a dados do módulo de Seleção de Estudantes (Supabase).
 * O isolamento por escola e as permissões são garantidos pelo RLS;
 * aqui o escola_id é apenas contexto (ver docs/ARQUITETURA_MULTI_ESCOLA.md).
 */
import { supabase } from "../utils/supabase";
import { classificar } from "../utils/selecao/classificacao";
import { MOTOR_VERSAO } from "../utils/selecao/regras";

const CAMPOS_CANDIDATO = [
  "curso_id", "modalidade_codigo", "nome", "nome_social", "data_nascimento", "cpf",
  "documento_identificacao", "sexo", "responsavel_nome", "responsavel_telefone", "telefone",
  "email", "endereco", "bairro", "municipio", "escola_origem", "escola_origem_id", "rede_origem", "reside_regiao",
  "pcd", "pcd_tipo", "cursando_9_ano", "notas", "notas_historico", "data_recebimento_documentacao",
  "situacao_inscricao", "motivo_situacao", "observacoes",
];

function check({ data, error }) {
  if (error) throw traduzirErro(error);
  return data;
}

export function traduzirErro(error) {
  const msg = String(error?.message || error || "");
  const mapa = [
    [/selecao_candidatos_cpf_unique/, "Já existe um candidato com este CPF neste processo."],
    [/selecao_candidatos_nome_nasc_unique/, "Já existe um candidato com o mesmo nome e data de nascimento neste processo."],
    [/selecao_candidatos_motivo_check/, "Informe o motivo para indeferir ou registrar desistência."],
    [/selecao_cand_docs_correcao_obs/, "Descreva o que precisa ser corrigido no documento."],
    [/selecao_processos_escola_nome_unique/, "Já existe um processo com este nome nesta escola."],
    [/selecao_cursos_nome_unique/, "Este curso já está cadastrado no processo."],
    [/selecao_candidatos_curso_fk/, "Não é possível remover um curso que tem candidatos."],
    [/selecao_candidatos_modalidade_fk/, "Não é possível remover uma modalidade que tem candidatos."],
    [/selecao_escolas_origem_nome_uk/, "Esta escola já está cadastrada."],
    [/selecao_escolas_origem_nome_ok/, "Informe o nome da escola (2 a 160 caracteres)."],
    [/row-level security|permission denied|42501/i, "Você não tem permissão para esta ação."],
  ];
  for (const [re, texto] of mapa) if (re.test(msg)) return new Error(texto);
  return new Error(msg || "Erro inesperado.");
}

// ---------------- Processos ----------------

export async function listarProcessos(escolaId) {
  if (!escolaId) return [];
  return check(
    await supabase
      .from("selecao_processos")
      .select("*")
      .eq("escola_id", escolaId)
      .order("ano_letivo", { ascending: false })
      .order("created_at", { ascending: false }),
  );
}

export async function criarProcessoPadrao({ escolaId, nome, anoLetivo, cursos, vagas, bairros }) {
  return check(
    await supabase.rpc("selecao_criar_processo_padrao", {
      p_escola_id: escolaId,
      p_nome: nome,
      p_ano_letivo: anoLetivo,
      p_cursos: cursos,
      p_vagas: vagas,
      p_bairros: bairros,
    }),
  );
}

export async function atualizarProcesso(id, patch) {
  return check(await supabase.from("selecao_processos").update(patch).eq("id", id).select().single());
}

export async function excluirProcesso(id) {
  return check(await supabase.from("selecao_processos").delete().eq("id", id));
}

/** Carrega toda a estrutura de um processo de uma vez. */
export async function carregarEstrutura(processoId) {
  const [processo, cursos, modalidades, vagas, tipos] = await Promise.all([
    supabase.from("selecao_processos").select("*").eq("id", processoId).single(),
    supabase.from("selecao_cursos").select("*").eq("processo_id", processoId).order("ordem"),
    supabase.from("selecao_modalidades").select("*").eq("processo_id", processoId).order("ordem_preenchimento"),
    supabase.from("selecao_vagas").select("*").eq("processo_id", processoId),
    supabase.from("selecao_documentos_tipos").select("*").eq("processo_id", processoId).order("ordem"),
  ]);
  return {
    processo: check(processo),
    cursos: check(cursos),
    modalidades: check(modalidades),
    vagas: check(vagas),
    tiposDocumento: check(tipos),
  };
}

/**
 * Tudo o que a tela de um processo precisa, numa única chamada (RPC
 * selecao_carregar_processo, security invoker: o RLS de cada tabela vale).
 * Devolve null se o processo não existe ou o usuário não pode vê-lo.
 */
export async function carregarProcessoCompleto(processoId) {
  const dados = check(await supabase.rpc("selecao_carregar_processo", { p_processo_id: processoId }));
  if (!dados) return null;
  const { processo, cursos, modalidades, vagas, tiposDocumento, candidatos, documentos, snapshots, escolasOrigem } = dados;
  return { estrutura: { processo, cursos, modalidades, vagas, tiposDocumento }, candidatos, documentos, snapshots, escolasOrigem };
}

// ---------------- Cursos, modalidades, vagas, documentos ----------------

export async function salvarCurso({ id, processo_id, escola_id, nome, ordem }) {
  if (id) return check(await supabase.from("selecao_cursos").update({ nome, ordem }).eq("id", id).select().single());
  const curso = check(await supabase.from("selecao_cursos").insert({ processo_id, escola_id, nome, ordem }).select().single());
  return curso;
}

export async function excluirCurso(id) {
  return check(await supabase.from("selecao_cursos").delete().eq("id", id));
}

export async function salvarModalidade(modalidade) {
  const { id, ...dados } = modalidade;
  if (id) return check(await supabase.from("selecao_modalidades").update(dados).eq("id", id).select().single());
  return check(await supabase.from("selecao_modalidades").insert(dados).select().single());
}

export async function excluirModalidade(id) {
  return check(await supabase.from("selecao_modalidades").delete().eq("id", id));
}

export async function salvarVagas(linhas) {
  if (!linhas.length) return [];
  return check(
    await supabase
      .from("selecao_vagas")
      .upsert(linhas, { onConflict: "curso_id,modalidade_codigo" })
      .select(),
  );
}

export async function salvarTipoDocumento(tipo) {
  const { id, ...dados } = tipo;
  if (id) return check(await supabase.from("selecao_documentos_tipos").update(dados).eq("id", id).select().single());
  return check(await supabase.from("selecao_documentos_tipos").insert(dados).select().single());
}

export async function excluirTipoDocumento(id) {
  return check(await supabase.from("selecao_documentos_tipos").delete().eq("id", id));
}

// ---------------- Candidatos ----------------

export async function listarCandidatos(processoId) {
  const pagina = 1000;
  let de = 0;
  const todos = [];
  // Paginação para processos grandes (PostgREST limita a 1000 linhas por padrão).
  for (;;) {
    const lote = check(
      await supabase
        .from("selecao_candidatos")
        .select("*")
        .eq("processo_id", processoId)
        .order("numero_inscricao")
        .range(de, de + pagina - 1),
    );
    todos.push(...lote);
    if (lote.length < pagina) break;
    de += pagina;
  }
  return todos;
}

export async function listarDocumentosDoProcesso(processoId) {
  return check(
    await supabase
      .from("selecao_candidato_documentos")
      .select("id, candidato_id, tipo_id, situacao, observacao, atualizado_em, atualizado_por")
      .eq("processo_id", processoId)
      .limit(20000),
  );
}

function limparCandidato(dados) {
  const limpo = {};
  for (const campo of CAMPOS_CANDIDATO) {
    if (campo in dados) {
      const v = dados[campo];
      limpo[campo] = typeof v === "string" ? (v.trim() === "" ? null : v.trim()) : v;
    }
  }
  return limpo;
}

export async function criarCandidato({ processoId, escolaId, dados }) {
  return check(
    await supabase
      .from("selecao_candidatos")
      .insert({ ...limparCandidato(dados), processo_id: processoId, escola_id: escolaId })
      .select()
      .single(),
  );
}

export async function atualizarCandidato(id, dados) {
  return check(await supabase.from("selecao_candidatos").update(limparCandidato(dados)).eq("id", id).select().single());
}

export async function excluirCandidato(id) {
  return check(await supabase.from("selecao_candidatos").delete().eq("id", id));
}

export async function atualizarDocumento(id, { situacao, observacao }) {
  return check(
    await supabase
      .from("selecao_candidato_documentos")
      .update({ situacao, observacao: observacao?.trim() || null })
      .eq("id", id)
      .select()
      .single(),
  );
}

export async function marcarTodosDocumentos(candidatoId, situacao) {
  return check(
    await supabase
      .from("selecao_candidato_documentos")
      .update({ situacao })
      .eq("candidato_id", candidatoId)
      .neq("situacao", "correcao")
      .select(),
  );
}

export async function listarHistorico({ processoId, candidatoId, limite = 200 }) {
  let query = supabase
    .from("selecao_historico")
    .select("id, candidato_id, entidade, acao, alteracoes, usuario_id, created_at")
    .eq("processo_id", processoId)
    .order("created_at", { ascending: false })
    .limit(limite);
  if (candidatoId) query = query.eq("candidato_id", candidatoId);
  const historico = check(await query);
  const ids = [...new Set(historico.map((h) => h.usuario_id).filter(Boolean))];
  let nomes = {};
  if (ids.length) {
    const { data } = await supabase.from("usuarios").select("id, nome").in("id", ids);
    nomes = Object.fromEntries((data || []).map((u) => [u.id, u.nome]));
  }
  return historico.map((h) => ({ ...h, usuario_nome: nomes[h.usuario_id] || "Sistema" }));
}

// ---------------- Escolas de origem ----------------
// Lista da escola, reaproveitada por todos os processos seletivos.

const CAMPOS_ESCOLA_ORIGEM = "id, escola_id, nome, rede, externa, municipio, ativo";

export async function listarEscolasOrigem(escolaId) {
  return check(
    await supabase.from("selecao_escolas_origem").select(CAMPOS_ESCOLA_ORIGEM).eq("escola_id", escolaId).order("nome"),
  );
}

export async function criarEscolaOrigem({ escola_id, nome, rede, externa = false, municipio = null }) {
  return check(
    await supabase
      .from("selecao_escolas_origem")
      .insert({ escola_id, nome: nome.trim(), rede, externa, municipio })
      .select(CAMPOS_ESCOLA_ORIGEM)
      .single(),
  );
}

export async function atualizarEscolaOrigem(id, { nome, rede, externa, municipio, ativo }) {
  const dados = Object.fromEntries(Object.entries({ nome: nome?.trim(), rede, externa, municipio, ativo }).filter(([, v]) => v !== undefined));
  return check(await supabase.from("selecao_escolas_origem").update(dados).eq("id", id).select(CAMPOS_ESCOLA_ORIGEM).single());
}

export async function excluirEscolaOrigem(id) {
  return check(await supabase.from("selecao_escolas_origem").delete().eq("id", id));
}

// ---------------- Assinatura digitalizada do(a) diretor(a) ----------------
// Bucket privado, um arquivo por escola. Ver: equipe da seleção; enviar/remover: gestão.

const BUCKET_ASSINATURA = "selecao-assinaturas";
const caminhoAssinatura = (escolaId) => `${escolaId}/assinatura-diretor.png`;

export async function enviarAssinatura(escolaId, arquivoPng) {
  const { error } = await supabase.storage
    .from(BUCKET_ASSINATURA)
    .upload(caminhoAssinatura(escolaId), arquivoPng, { upsert: true, contentType: "image/png", cacheControl: "0" });
  if (error) throw traduzirErro(error);
}

export async function removerAssinatura(escolaId) {
  const { error } = await supabase.storage.from(BUCKET_ASSINATURA).remove([caminhoAssinatura(escolaId)]);
  if (error) throw traduzirErro(error);
}

/** A assinatura como data URL (pronta para o PDF), ou null se não houver. */
export async function baixarAssinatura(escolaId) {
  if (!escolaId) return null;
  const { data, error } = await supabase.storage.from(BUCKET_ASSINATURA).download(caminhoAssinatura(escolaId));
  if (error || !data) return null;
  return await new Promise((resolve) => {
    const leitor = new FileReader();
    leitor.onload = () => resolve(leitor.result);
    leitor.onerror = () => resolve(null);
    leitor.readAsDataURL(data);
  });
}

// ---------------- Classificação ----------------

export function calcularClassificacao(estrutura, candidatos) {
  return classificar({
    cursos: estrutura.cursos,
    modalidades: estrutura.modalidades,
    vagas: estrutura.vagas,
    candidatos,
    regras: estrutura.processo.regras,
  });
}

export async function salvarSnapshot({ processo, resultado, observacao }) {
  const { candidatos, cursos, empates, resumo, regras } = resultado;
  return check(
    await supabase
      .from("selecao_classificacoes")
      .insert({
        processo_id: processo.id,
        escola_id: processo.escola_id,
        versao: 0,
        motor_versao: MOTOR_VERSAO,
        regras,
        resumo,
        resultado: { cursos, candidatos, empates },
        observacao: observacao?.trim() || null,
      })
      .select("id, versao, etapa, resumo, gerada_em, publicada")
      .single(),
  );
}

export async function listarSnapshots(processoId) {
  return check(
    await supabase
      .from("selecao_classificacoes")
      .select("id, versao, etapa, resumo, observacao, gerada_em, gerada_por, publicada, publicada_em, publicada_por, motor_versao")
      .eq("processo_id", processoId)
      .order("versao", { ascending: false }),
  );
}

export async function carregarSnapshot(id) {
  return normalizarSnapshot(check(await supabase.from("selecao_classificacoes").select("*").eq("id", id).single()));
}

/**
 * Ao salvar, o resumo e as regras ficam em colunas próprias e o restante em
 * "resultado". Aqui a versão volta ao mesmo formato da prévia, que é o que
 * telas e exportações usam.
 */
export function normalizarSnapshot(s) {
  if (!s) return s;
  const r = s.resultado || {};
  return {
    ...s,
    resultado: {
      ...r,
      cursos: r.cursos || [],
      candidatos: r.candidatos || {},
      empates: r.empates || [],
      resumo: r.resumo || s.resumo || {},
      regras: r.regras || s.regras,
      motor_versao: r.motor_versao || s.motor_versao,
      gerado_em: r.gerado_em || s.gerada_em,
    },
  };
}

export async function publicarSnapshot(id, etapa) {
  return check(
    await supabase
      .from("selecao_classificacoes")
      .update({ etapa, publicada: true })
      .eq("id", id)
      .eq("publicada", false)
      .select()
      .single(),
  );
}

export async function excluirSnapshot(id) {
  return check(await supabase.from("selecao_classificacoes").delete().eq("id", id).eq("publicada", false));
}
