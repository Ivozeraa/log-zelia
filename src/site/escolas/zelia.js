// Conteúdo institucional do site da EEEP Irmã Ana Zélia da Fonseca.
// O que muda toda semana (slides e notícias) fica no banco, editado em Gestão.
import brasao from "../../assets/images/logoEEEP.png";
import fachada from "../../assets/images/escola-frente.webp";
import fachadaMenor from "../../assets/images/escola-frente-900.webp";

const zelia = {
  slug: "zelia",
  escolaId: "56c11ba4-8487-4a9a-97e0-126a432289e3",
  nome: "EEEP Irmã Ana Zélia da Fonseca",
  nomeCurto: "EEEP Irmã Ana Zélia",
  apelido: "Zélia",
  cidade: "Milagres, Ceará",
  fundacao: 2012,
  brasao,
  fachada,
  fachadaMenor,
  apresentacao: "Ensino médio integrado a quatro cursos técnicos em Milagres, desde 2012.",
  historia: [
    "[HISTÓRIA DA ESCOLA: fundação em 2012, quem foi Irmã Ana Zélia da Fonseca e a missão da escola.]",
  ],
  cursos: [
    { nome: "Administração", icone: "predio", cor: "#15803d", corClara: "#22c55e", descricao: "[Descrição curta do curso.]" },
    { nome: "Eletrotécnica", icone: "raio", cor: "#ca8a04", corClara: "#facc15", descricao: "[Descrição curta do curso.]" },
    { nome: "Enfermagem", icone: "cruz", cor: "#b91c1c", corClara: "#f87171", descricao: "[Descrição curta do curso.]" },
    { nome: "Informática", icone: "codigo", cor: "#1d4ed8", corClara: "#60a5fa", descricao: "[Descrição curta do curso.]" },
  ],
  contato: {
    endereco: "Rua Professora Maria de Fátima Tavares Leite, S/N, Bairro Eucaliptos, Milagres, CE. CEP 63250-000",
    enderecoCurto: "Bairro Eucaliptos, Milagres, CE",
    email: "eepzeliafonseca@escola.ce.gov.br",
    telefone: null,
    atendimento: null,
    instagram: null,
    mapa: "EEEP Irmã Ana Zélia da Fonseca, Milagres, CE",
  },
};

export default zelia;
