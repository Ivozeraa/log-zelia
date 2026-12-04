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
    "A Escola Estadual de Educação Profissional Irmã Ana Zélia da Fonseca oferece formação técnica de qualidade, focada nas demandas do mercado e no desenvolvimento de competências práticas, teóricas e sociais, como ética e cidadania.",
    "Promove inclusão social e empoderamento estudantil, formando cidadãos preparados para os desafios contemporâneos e comprometidos com uma sociedade mais justa.",
  ],
  // Oferta a partir de 2027: Comércio e Inteligência Artificial substituem Administração e Informática.
  // Disciplinas técnicas: Eletrotécnica e Enfermagem do site anterior da escola; Comércio da matriz
  // SEDUC das EEEP (Parecer CEE 034/2024); IA conforme a matriz em uso nas EEEP que já ofertam o curso.
  cursos: [
    {
      nome: "Comércio", slug: "comercio", icone: "loja", cor: "#15803d", corClara: "#22c55e", novo: true,
      descricao: "Forma profissionais para vendas, atendimento, compras e estoques, marketing e gestão de pequenos negócios, ligados ao comércio de Milagres e da região.",
      disciplinas: [
        { titulo: "Gestão e negócios", itens: ["Introdução ao Curso Técnico e Ética Profissional", "Economia e Mercados", "Planejamento Empresarial", "Gestão de Qualidade e Processos", "Gestão de Pessoas", "Direito Empresarial"] },
        { titulo: "Vendas e operação", itens: ["Gestão de Vendas e Marketing", "Gestão Avançada de Vendas", "Gestão de Compras e Estoques", "Logística Empresarial", "Projeto de Gestão de Lojas"] },
        { titulo: "Finanças e ferramentas", itens: ["Informática Básica", "Matemática Comercial e Financeira", "Contabilidade Aplicada", "Finanças"] },
      ],
    },
    {
      nome: "Eletrotécnica", slug: "eletrotecnica", icone: "raio", cor: "#ca8a04", corClara: "#facc15",
      descricao: "Forma profissionais para instalações elétricas, automação industrial e manutenção de sistemas elétricos, com aulas práticas em laboratório e preparo para cursos superiores como Engenharia Elétrica.",
      disciplinas: [
        { titulo: "1º ano", itens: ["Desenho Técnico", "Higiene e Segurança no Trabalho", "Introdução ao Curso e Ética Profissional", "Gestão de Qualidade"] },
        { titulo: "2º ano", itens: ["Instalações Elétricas de Baixa Tensão", "Comandos Elétricos Industriais", "Eletrônica Analógica", "Eletrônica Digital", "Máquinas Elétricas", "Controlador Lógico Programável"] },
        { titulo: "3º ano", itens: ["Sistemas de Automação Industrial", "Eletroeletrônica"] },
      ],
    },
    {
      nome: "Enfermagem", slug: "enfermagem", icone: "cruz", cor: "#b91c1c", corClara: "#f87171",
      descricao: "Formação sólida e prática em saúde, dos cuidados básicos à assistência hospitalar: administração de medicamentos, primeiros socorros, suporte a pacientes, ética profissional e trabalho em equipe.",
      disciplinas: [
        { titulo: "1º ano", itens: ["Anatomia e Fisiologia", "Ética e Legislação em Enfermagem", "Primeiros Socorros", "Noções de Farmacologia"] },
        { titulo: "2º ano", itens: ["Enfermagem em Saúde Pública", "Enfermagem Obstétrica", "Enfermagem Pediátrica", "Técnicas de Enfermagem"] },
        { titulo: "3º ano", itens: ["Enfermagem em Terapia Intensiva", "Gestão em Enfermagem"] },
      ],
    },
    {
      nome: "Inteligência Artificial", slug: "inteligencia-artificial", icone: "ia", cor: "#1d4ed8", corClara: "#60a5fa", novo: true,
      descricao: "Ensina a criar tecnologia, não só a usar: programação, dados, aprendizado de máquina, IA generativa e automação, com projetos práticos e uso ético e responsável da IA.",
      disciplinas: [
        { titulo: "1º ano", itens: ["Lógica de Programação", "Introdução à Inteligência Artificial", "IA Generativa e Prompts", "Banco de Dados", "Arquitetura e Manutenção de Computadores", "Ética e Legislação em IA"] },
        { titulo: "2º ano", itens: ["Aprendizado de Máquina", "Processamento de Linguagem Natural e LLMs", "Automação e Agentes de IA", "Desenvolvimento de Software com IA", "Dados e Business Intelligence", "IA Embarcada", "Redes de Computadores", "Segurança em IA", "Inglês Técnico"] },
        { titulo: "3º ano", itens: ["Visão Computacional", "Gestão de Startups", "Projeto Integrador"] },
      ],
    },
  ],
  estagio: "No 3º ano, os alunos fazem o estágio supervisionado em empresas parceiras, com bolsa, e concluem com um Trabalho de Conclusão de Curso (TCC) sobre a experiência.",
  contato: {
    endereco: "Rua Professora Maria de Fátima Tavares Leite, S/N, Bairro Eucaliptos, Milagres, CE. CEP 63250-000",
    enderecoCurto: "Bairro Eucaliptos, Milagres, CE",
    email: "eepzeliafonseca@escola.ce.gov.br",
    telefone: null,
    atendimento: "Segunda a sexta, das 7h10 às 16h40",
    instagram: "@epirmaanazelia",
    facebook: "https://www.facebook.com/people/EEEP-Irm%C3%A3-Ana-Zelia-da-Fonseca/100067499587093/",
    mapa: "EEEP Irmã Ana Zélia da Fonseca, Milagres, CE",
  },
};

export default zelia;
