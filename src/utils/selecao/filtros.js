import { normalizarNome, somenteDigitos } from "./duplicidade.js";

export const FILTROS_VAZIOS = { busca: "", curso: "", modalidade: "", documentacao: "", inscricao: "", classificacao: "", correlacao: "" };

export const temCorrelacaoPendente = (c) => (c?.notas_historico?.disciplinas || []).some((d) => !d?.destino);

export function filtrarCandidatos(candidatos, filtros, { documentacao, classificacao }) {
  const termo = normalizarNome(filtros.busca);
  const digitos = somenteDigitos(filtros.busca);
  return candidatos.filter((c) => {
    if (filtros.curso && c.curso_id !== filtros.curso) return false;
    if (filtros.modalidade && c.modalidade_codigo !== filtros.modalidade) return false;
    if (filtros.documentacao && documentacao[c.id]?.situacao !== filtros.documentacao) return false;
    if (filtros.inscricao && c.situacao_inscricao !== filtros.inscricao) return false;
    if (filtros.classificacao && (classificacao?.[c.id]?.situacao || "sem_classificacao") !== filtros.classificacao) return false;
    if (filtros.correlacao === "pendente" && !temCorrelacaoPendente(c)) return false;
    if (termo) {
      const alvo = normalizarNome(`${c.nome} ${c.nome_social || ""} ${c.escola_origem || ""}`);
      const porNumero = digitos && (String(c.numero_inscricao) === digitos || (c.cpf || "").includes(digitos));
      if (!alvo.includes(termo) && !porNumero) return false;
    }
    return true;
  });
}

export function modalidadesCompativeis(modalidades, form) {
  return modalidades.filter((m) => {
    if (m.rede && form.rede_origem && m.rede !== form.rede_origem) return false;
    if (m.exige_documento_pcd && !form.pcd) return false;
    if (m.exige_residencia_regiao && !form.reside_regiao) return false;
    return true;
  });
}

/** O bairro informado pertence à região da escola (comparação sem acentos/caixa). */
export function bairroNaRegiao(bairro, bairrosRegiao = []) {
  const alvo = normalizarNome(bairro);
  return Boolean(alvo) && bairrosRegiao.some((b) => normalizarNome(b) === alvo);
}

/**
 * Modalidade sugerida no cadastro: se o candidato reside na região da escola,
 * a cota de residência da sua rede; caso contrário, a ampla concorrência da sua rede.
 * (PCD e demais cotas continuam sendo escolha manual.)
 */
export function modalidadeSugerida(modalidades, form) {
  if (!form?.rede_origem) return null;
  const daRede = (m) => m.rede === form.rede_origem;
  const cotaBairro = modalidades.find((m) => m.tipo === "cota" && m.exige_residencia_regiao && daRede(m));
  if (form.reside_regiao && cotaBairro) return cotaBairro.codigo;
  return modalidades.find((m) => m.tipo === "ampla" && daRede(m))?.codigo || null;
}
