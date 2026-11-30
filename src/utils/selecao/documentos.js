/**
 * Situação documental do candidato (independente da inscrição e da classificação).
 */

export function tiposAplicaveis(tipos, modalidadeCodigo) {
  return (tipos || []).filter(
    (t) => t.ativo !== false && (!t.modalidades?.length || t.modalidades.includes(modalidadeCodigo)),
  );
}

/**
 * @returns {{situacao: 'completa'|'pendente'|'correcao', total, entregues, pendentes, correcao, itens}}
 */
export function situacaoDocumental({ tipos, documentos, modalidadeCodigo }) {
  const aplicaveis = tiposAplicaveis(tipos, modalidadeCodigo);
  const porTipo = new Map((documentos || []).map((d) => [d.tipo_id, d]));
  const itens = aplicaveis.map((t) => {
    const doc = porTipo.get(t.id);
    return { tipo: t, documento: doc || null, situacao: doc?.situacao || "pendente" };
  });

  const obrigatorios = itens.filter((i) => i.tipo.obrigatorio);
  const correcao = itens.filter((i) => i.situacao === "correcao").length;
  const pendentes = obrigatorios.filter((i) => i.situacao === "pendente").length;
  const entregues = itens.filter((i) => i.situacao === "entregue" || i.situacao === "dispensado").length;

  let situacao = "completa";
  if (correcao > 0) situacao = "correcao";
  else if (pendentes > 0) situacao = "pendente";

  return { situacao, total: itens.length, entregues, pendentes, correcao, itens };
}

/** Avisos para quem vai deferir a inscrição — não bloqueiam, a comissão decide. */
export function avisosParaDeferir({ candidato, docInfo, calc }) {
  const avisos = [];
  if (docInfo.situacao === "pendente") avisos.push(`${docInfo.pendentes} documento(s) obrigatório(s) pendente(s).`);
  if (docInfo.situacao === "correcao") avisos.push(`${docInfo.correcao} documento(s) aguardando correção.`);
  if (!calc?.quantidade) avisos.push("Nenhuma nota lançada.");
  else if (calc.quantidade < calc.totalEsperado) avisos.push(`${calc.totalEsperado - calc.quantidade} nota(s) ausente(s).`);
  if (candidato.modalidade_codigo === "PCD" && !candidato.pcd) avisos.push("Inscrito na cota PCD sem marcação de deficiência.");
  const pendentes = (candidato.notas_historico?.disciplinas || []).filter((d) => !d?.destino);
  if (pendentes.length) {
    avisos.push(`${pendentes.length} disciplina(s) do histórico sem correspondência (${pendentes.map((d) => d.nome).join(", ")}) — não entram na média.`);
  }
  return avisos;
}
