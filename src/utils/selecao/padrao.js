/** Estrutura padrão do Edital EEEP (Anexo I) — espelha public.selecao_criar_processo_padrao. */
export const MODALIDADES_PADRAO = [
  { codigo: "PCD", nome: "Pessoa com Deficiência", tipo: "cota", rede: null, exige_documento_pcd: true, remanejar_sobra_para: "AMPLA_PUB", concorrer_ampla_em: "AMPLA_PUB", ordem_preenchimento: 10 },
  { codigo: "BAIRRO_PUB", nome: "Residência na Região — Rede Pública", tipo: "cota", rede: "publica", exige_residencia_regiao: true, remanejar_sobra_para: "AMPLA_PUB", concorrer_ampla_em: null, ordem_preenchimento: 20 },
  { codigo: "BAIRRO_PRIV", nome: "Residência na Região — Rede Privada", tipo: "cota", rede: "privada", exige_residencia_regiao: true, remanejar_sobra_para: "AMPLA_PRIV", concorrer_ampla_em: null, ordem_preenchimento: 30 },
  { codigo: "AMPLA_PRIV", nome: "Ampla Concorrência — Rede Privada", tipo: "ampla", rede: "privada", remanejar_sobra_para: "AMPLA_PUB", concorrer_ampla_em: null, ordem_preenchimento: 40 },
  { codigo: "AMPLA_PUB", nome: "Ampla Concorrência — Rede Pública", tipo: "ampla", rede: "publica", remanejar_sobra_para: null, concorrer_ampla_em: null, ordem_preenchimento: 50 },
];

export const VAGAS_PADRAO = { PCD: 2, BAIRRO_PUB: 10, BAIRRO_PRIV: 3, AMPLA_PUB: 24, AMPLA_PRIV: 6 };

export const CURSOS_PADRAO = ["Comércio", "Eletrotécnica", "Enfermagem", "Inteligência Artificial"];

export const MODALIDADE_CORES = {
  PCD: "violet",
  BAIRRO_PUB: "sky",
  BAIRRO_PRIV: "amber",
  AMPLA_PUB: "green",
  AMPLA_PRIV: "orange",
};

export function vagasPadraoParaCursos(cursos, vagas = VAGAS_PADRAO) {
  return cursos.flatMap((curso) =>
    Object.entries(vagas).map(([modalidade_codigo, quantidade]) => ({ curso_id: curso.id, modalidade_codigo, quantidade })),
  );
}
