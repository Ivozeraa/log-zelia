// Configuração do documento do resultado. Fica separada do gerador de PDF
// para que a tela de Configuração não precise baixar o jsPDF.
import { normalizarNome } from "./duplicidade.js";

// ---------------------------------------------------------------------------
// Configuração do documento (processo.regras.documento)
// ---------------------------------------------------------------------------

export const TEMPLATE_ABERTURA =
  "O Diretor da **{escola}**, {diretor}, no uso de suas atribuições legais e fundamentais, conforme edital {edital}, torna público o **{resultado} do Processo de Seleção de alunos novatos para a 1ª série do Ensino Médio Integrado à Educação Profissional para os cursos técnicos em {cursos} para ingresso no ano letivo de {ano}.**";

export function documentoPadrao(escolaNome = "") {
  const zelia = normalizarNome(escolaNome).includes("zelia");
  if (zelia) {
    return {
      cabecalho: [
        "Coordenadoria Regional de Desenvolvimento da Educação – CREDE 20",
        "Célula de Desenvolvimento da Escola e Aprendizagem – CEDEA",
        "EEEP Irmã Ana Zélia da Fonseca – INEP: 23238194",
      ],
      rodape: [
        "Rua Professora Maria de Fátima Tavares Leite, S/N,",
        "Bairro Eucaliptos, Milagres – CE, CEP: 63250 – 000",
        "email: eepzeliafonseca@escola.ce.gov.br",
      ],
      escola_nome_completo: "Escola Estadual de Educação Profissional Irmã Ana Zélia da Fonseca",
      diretor: "JOSÉ ANCHIÊTA MARIANO DA SILVA",
      cidade: "Milagres – CE",
      assinatura_nome: "José Anchiêta Mariano da Silva",
      assinatura_cargo: "Diretor Escolar",
      assinatura_linhas: [],
      abertura: TEMPLATE_ABERTURA,
      complemento: "",
      casas_decimais: 5,
    };
  }
  return {
    cabecalho: ["Coordenadoria Regional de Desenvolvimento da Educação", "Célula de Desenvolvimento da Escola e Aprendizagem", escolaNome],
    rodape: [],
    escola_nome_completo: escolaNome,
    diretor: "",
    cidade: "",
    assinatura_nome: "",
    assinatura_cargo: "Diretor Escolar",
    assinatura_linhas: [],
    abertura: TEMPLATE_ABERTURA,
    complemento: "",
    casas_decimais: 5,
  };
}

export function configDocumento(processo, escolaNome) {
  return { ...documentoPadrao(escolaNome), ...(processo?.regras?.documento || {}) };
}
