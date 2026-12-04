// @vitest-environment jsdom
import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { render, screen, within, waitFor, cleanup } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { MODALIDADES_PADRAO, VAGAS_PADRAO } from "../../../utils/selecao/padrao";

// ---- mocks de contexto e serviços ----
vi.mock("../../../hooks/useSchool", () => ({
  useSchool: () => ({ school: { id: "esc", nome: "EEEP Teste" }, schools: [{ id: "esc", nome: "EEEP Teste" }], schoolId: "esc", isGlobalAdmin: false, switchSchool: vi.fn(), loading: false }),
}));
let usuarioAtual = { id: "u1", nome: "Diretora", role_id: 2, escola_id: "esc" };
vi.mock("../../../hooks/useAuth", () => ({ useAuth: () => ({ user: usuarioAtual, loading: false }) }));
vi.mock("../../../utils/notify", () => ({ notify: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() } }));
vi.mock("recharts", async () => {
  const React = await import("react");
  const Stub = ({ children }) => React.createElement("div", null, children);
  return { ResponsiveContainer: Stub, BarChart: Stub, Bar: () => null, XAxis: () => null, YAxis: () => null, Tooltip: () => null, CartesianGrid: () => null, Legend: () => null };
});

const processo = { id: "p1", escola_id: "esc", nome: "Seleção 2027", ano_letivo: 2027, status: "inscricoes_abertas", regras: { bairros_regiao: ["Eucaliptos", "Casa Própria"] } };
const cursos = [{ id: "ENF", nome: "Enfermagem", ordem: 1 }, { id: "IA", nome: "Inteligência Artificial", ordem: 2 }];
const modalidades = MODALIDADES_PADRAO.map((m, i) => ({ ...m, id: `m${i}`, exige_documento_pcd: m.codigo === "PCD", exige_residencia_regiao: m.codigo.startsWith("BAIRRO") }));
const vagas = cursos.flatMap((c) => Object.entries(VAGAS_PADRAO).map(([modalidade_codigo, quantidade]) => ({ curso_id: c.id, modalidade_codigo, quantidade })));
const tiposDocumento = [
  { id: "t1", nome: "Documento de identificação", obrigatorio: true, ativo: true, modalidades: null },
  { id: "t2", nome: "Comprovante de residência", obrigatorio: true, ativo: true, modalidades: null },
  { id: "t3", nome: "Laudo / avaliação PCD", obrigatorio: true, ativo: true, modalidades: ["PCD"] },
];
const notas = (v) => Object.fromEntries(["LP", "ARTE", "EF", "LE", "GEO", "HIST", "CIE", "MAT", "REL"].map((c) => [c, { 6: v, 7: v, 8: v, 9: v }]));
let candidatos;
let documentos;
let snapshots = [];
let escolasOrigem = [];

vi.mock("../../../services/selecaoService", async () => {
  const real = await vi.importActual("../../../services/selecaoService");
  return {
    ...real,
    listarProcessos: vi.fn(async () => [processo]),
    atualizarProcesso: vi.fn(async (id, patch) => ({ ...processo, ...patch })),
    carregarEstrutura: vi.fn(async () => ({ processo, cursos, modalidades, vagas, tiposDocumento })),
    listarCandidatos: vi.fn(async () => candidatos),
    listarDocumentosDoProcesso: vi.fn(async () => documentos),
    listarSnapshots: vi.fn(async () => snapshots),
    listarHistorico: vi.fn(async () => [{ id: 1, entidade: "selecao_candidatos", acao: "update", alteracoes: { situacao_inscricao: { de: "em_analise", para: "deferida" } }, usuario_nome: "Diretor", created_at: "2026-12-02T10:00:00Z" }]),
    criarCandidato: vi.fn(async ({ dados }) => {
      const novo = { ...dados, id: "novo", numero_inscricao: candidatos.length + 1, processo_id: "p1", escola_id: "esc" };
      candidatos.push(novo);
      documentos.push(...tiposDocumento.filter((t) => !t.modalidades || t.modalidades.includes(dados.modalidade_codigo)).map((t) => ({ id: `d-${t.id}`, candidato_id: "novo", tipo_id: t.id, situacao: "pendente" })));
      return novo;
    }),
    atualizarCandidato: vi.fn(async (id, dados) => ({ ...candidatos.find((c) => c.id === id), ...dados })),
    atualizarDocumento: vi.fn(async (id, d) => ({ ...documentos.find((x) => x.id === id), ...d })),
    listarEscolasOrigem: vi.fn(async () => escolasOrigem),
    carregarProcessoCompleto: vi.fn(async () => ({ estrutura: { processo, cursos, modalidades, vagas, tiposDocumento }, candidatos, documentos, snapshots, escolasOrigem })),
    criarEscolaOrigem: vi.fn(async (d) => ({ id: `esc-${d.nome}`, ativo: true, externa: false, municipio: null, ...d })),
  };
});

const service = await import("../../../services/selecaoService");
const { Selecao } = await import("../../../pages/Selecao");
const { limparCacheSelecao } = await import("../../../hooks/useSelecao");

const renderPagina = (rota = "/app/selecao") => render(<MemoryRouter initialEntries={[rota]}><Selecao /></MemoryRouter>);

beforeEach(() => {
  limparCacheSelecao();
  usuarioAtual = { id: "u1", nome: "Diretora", role_id: 2, escola_id: "esc" };
  candidatos = [
    { id: "c1", numero_inscricao: 1, processo_id: "p1", nome: "Ana Souza", data_nascimento: "2010-05-01", curso_id: "ENF", modalidade_codigo: "AMPLA_PUB", rede_origem: "publica", situacao_inscricao: "deferida", notas: notas(9), data_recebimento_documentacao: "2026-12-01" },
    { id: "c2", numero_inscricao: 2, processo_id: "p1", nome: "Beto Lima", data_nascimento: "2011-02-01", curso_id: "ENF", modalidade_codigo: "AMPLA_PUB", rede_origem: "publica", situacao_inscricao: "em_analise", notas: notas(8), data_recebimento_documentacao: "2026-12-02" },
  ];
  escolasOrigem = [
    { id: "e1", escola_id: "esc", nome: "EEF Maria José", rede: "publica", externa: false, ativo: true },
    { id: "e2", escola_id: "esc", nome: "Colégio São Francisco", rede: "privada", externa: false, ativo: true },
  ];
  documentos = [
    { id: "d1", candidato_id: "c1", tipo_id: "t1", situacao: "entregue" }, { id: "d2", candidato_id: "c1", tipo_id: "t2", situacao: "entregue" },
    { id: "d3", candidato_id: "c2", tipo_id: "t1", situacao: "correcao", observacao: "rasura" }, { id: "d4", candidato_id: "c2", tipo_id: "t2", situacao: "pendente" },
  ];
});
afterEach(() => cleanup());

describe("página de Seleção", () => {
  it("painel mostra indicadores", async () => {
    renderPagina();
    expect(await screen.findByText("Situação do processo")).toBeTruthy();
    const card = screen.getByText("Aguardando correção").closest("button");
    expect(within(card).getByText("1")).toBeTruthy();
    expect(screen.getByText("Documentação completa").closest("button").textContent).toContain("1");
  });

  it("carrega o processo numa chamada só e, ao voltar, mostra na hora o que já tinha", async () => {
    localStorage.setItem("logzelia:selecao:processo:esc", "p1");
    renderPagina();
    expect(await screen.findByText("Situação do processo")).toBeTruthy();
    expect(service.carregarProcessoCompleto).toHaveBeenCalledWith("p1");
    expect(service.carregarEstrutura).not.toHaveBeenCalled();
    cleanup();

    // Rede lenta na volta: a tela não espera a resposta para aparecer.
    service.carregarProcessoCompleto.mockImplementationOnce(() => new Promise(() => {}));
    service.listarProcessos.mockImplementationOnce(() => new Promise(() => {}));
    renderPagina();
    expect(screen.getByText("Situação do processo")).toBeTruthy();
    localStorage.clear();
  });

  it("defere no primeiro clique e a tela atualiza na hora", async () => {
    const user = userEvent.setup();
    renderPagina("/app/selecao?aba=candidatos");
    await user.click((await screen.findAllByText("Beto Lima"))[0]);
    expect(await screen.findByText("Inscrição nº 2")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: /^Deferir$/ }));
    await user.click(await screen.findByRole("button", { name: /^Confirmar$/ }));
    await waitFor(() => expect(service.atualizarCandidato).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.queryByRole("button", { name: /^Deferir$/ })).toBeNull());
  });

  it("cadastra escola externa dentro da inscrição e a rede acompanha a escola", async () => {
    const user = userEvent.setup();
    renderPagina("/app/selecao?aba=candidatos");
    await user.click(await screen.findByRole("button", { name: /Nova inscrição/ }));
    await user.type(screen.getByPlaceholderText("Como consta na certidão/RG"), "Davi Rocha");
    await user.type(document.querySelector('input[type="date"]'), "2011-04-04");
    await user.click(screen.getByRole("button", { name: /Próximo/ }));
    await user.type(screen.getByRole("combobox", { name: /Buscar escola de origem/ }), "Colégio Lumen");
    expect(screen.getByText("Nenhuma escola com esse nome na lista.")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: /Cadastrar "Colégio Lumen" como escola de fora do município/ }));
    await user.click(within(screen.getByText("Nova escola externa").parentElement).getByRole("button", { name: "Privada" }));
    await user.type(screen.getByPlaceholderText("Ex.: Barro – CE"), "Barbalha");
    await user.click(screen.getByRole("button", { name: /Cadastrar e selecionar/ }));
    await waitFor(() => expect(service.criarEscolaOrigem).toHaveBeenCalledWith({ escola_id: "esc", externa: true, nome: "Colégio Lumen", rede: "privada", municipio: "Barbalha" }));
    expect(await screen.findByText("Externa")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Privada" }).className).toContain("bg-green-700");
  });

  it("configuração: adiciona escola do município e cola uma lista", async () => {
    const user = userEvent.setup();
    renderPagina("/app/selecao?aba=configuracao");
    expect(await screen.findByText("Escolas de origem")).toBeTruthy();
    expect(screen.getByText("Do município (2)")).toBeTruthy();
    await user.type(screen.getByPlaceholderText("Ex.: EEF Maria José"), "EEF Antônio Bezerra{Enter}");
    await waitFor(() => expect(service.criarEscolaOrigem).toHaveBeenCalledWith({ escola_id: "esc", nome: "EEF Antônio Bezerra", rede: "publica" }));
    expect(await screen.findByText("Do município (3)")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: /Colar lista/ }));
    await user.type(screen.getByPlaceholderText(/São Francisco; privada/), "EEF Maria José\nColégio Alfa; privada\nEEF Nova");
    expect(screen.getByText("2 escola(s) nova(s) para adicionar")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: /Adicionar todas/ }));
    await waitFor(() => expect(service.criarEscolaOrigem).toHaveBeenCalledWith({ escola_id: "esc", nome: "Colégio Alfa", rede: "privada" }));
    expect(await screen.findByText("Do município (5)")).toBeTruthy();
  });

  it("lista candidatos com filtros e abre o detalhe com explicação", async () => {
    const user = userEvent.setup();
    renderPagina("/app/selecao?aba=candidatos");
    expect(await screen.findAllByText("Ana Souza")).toBeTruthy();
    await user.type(screen.getByPlaceholderText(/Buscar por nome/), "beto");
    expect(screen.queryAllByText("Ana Souza")).toHaveLength(0);
    await user.click(screen.getAllByText("Beto Lima")[0]);
    expect(await screen.findByText("Inscrição nº 2")).toBeTruthy();
    await user.click(screen.getByRole("tab", { name: /Documentos/ }));
    expect(screen.getByText("rasura")).toBeTruthy();
    await user.click(screen.getByRole("tab", { name: /Histórico/ }));
    expect(await screen.findByText("Diretor")).toBeTruthy();
  });

  it("cadastra uma inscrição em etapas, com aviso de duplicidade", async () => {
    const user = userEvent.setup();
    renderPagina("/app/selecao?aba=candidatos");
    await user.click(await screen.findByRole("button", { name: /Nova inscrição/ }));
    expect(await screen.findByRole("heading", { name: "Nova inscrição" })).toBeTruthy();
    await user.type(screen.getByPlaceholderText("Como consta na certidão/RG"), "ANA SOUZA");
    const nasc = document.querySelector('input[type="date"]');
    await user.type(nasc, "2010-05-01");
    expect(await screen.findByText(/Mesmo nome e data de nascimento/)).toBeTruthy();
    await user.clear(screen.getByPlaceholderText("Como consta na certidão/RG"));
    await user.type(screen.getByPlaceholderText("Como consta na certidão/RG"), "Carla Dias");
    await user.type(within(document.body).getByLabelText(/Bairro/), "eucaliptos");
    await user.click(screen.getByRole("button", { name: /Próximo/ }));

    await user.selectOptions(screen.getByLabelText(/Curso pretendido/), "IA");
    // escola da lista do município: a rede vem da escola
    await user.type(screen.getByRole("combobox", { name: /Buscar escola de origem/ }), "maria");
    await user.click(screen.getByRole("button", { name: /EEF Maria José/ }));
    expect(screen.getByRole("button", { name: "Pública" }).className).toContain("bg-green-700");
    // bairro da região já seleciona a cota de residência
    const cota = (await screen.findByText("Residência na Região — Rede Pública")).closest("button");
    expect(cota.className).toContain("border-green-600");
    expect(within(cota).getByText("Pelo bairro")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: /Próximo/ }));

    await user.type(screen.getByLabelText("Língua Portuguesa 6º ano"), "9,5");
    await user.type(screen.getByLabelText("Matemática 9º ano"), "8");
    expect(screen.getByText("2/36")).toBeTruthy();
    // histórico com Física e Química: conta como Ciências
    await user.click(screen.getByText(/O histórico tem disciplinas diferentes da BNCC/));
    await user.click(screen.getByRole("button", { name: "+ Física" }));
    await user.click(screen.getByRole("button", { name: "+ Química" }));
    await user.type(screen.getByLabelText("Física 8º ano"), "9");
    await user.type(screen.getByLabelText("Química 8º ano"), "8");
    expect(screen.getByText("3/36")).toBeTruthy();
    expect(screen.getByText("→ 8,5")).toBeTruthy();
    // disciplina nova, sem correspondência ainda: salva para correlacionar depois
    await user.click(screen.getByRole("button", { name: "+ Nova disciplina" }));
    await user.type(screen.getByLabelText("Nome da disciplina 3"), "Filosofia");
    await user.type(screen.getByLabelText("Filosofia 9º ano"), "7");
    expect(screen.getByText(/Sem correspondência: a nota fica guardada/)).toBeTruthy();
    expect(screen.getByText("3/36")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: /Próximo/ }));

    await user.click(screen.getByText("Documento de identificação"));
    await user.click(screen.getByRole("button", { name: /Cadastrar inscrição/ }));
    await waitFor(() => expect(service.criarCandidato).toHaveBeenCalled());
    const enviado = service.criarCandidato.mock.calls.at(-1)[0].dados;
    expect(enviado).toMatchObject({ nome: "Carla Dias", curso_id: "IA", modalidade_codigo: "BAIRRO_PUB", reside_regiao: true, rede_origem: "publica", escola_origem_id: "e1", escola_origem: "EEF Maria José" });
    expect(enviado.notas.LP["6"]).toBe(9.5);
    expect(enviado.notas.ARTE["6"]).toBeNull();
    expect(enviado.notas.CIE["8"]).toBe(8.5);
    expect(enviado.notas_historico.disciplinas.map((d) => [d.nome, d.destino])).toEqual([["Física", "CIE"], ["Química", "CIE"], ["Filosofia", null]]);
    expect(enviado.notas_historico.base.CIE["8"]).toBeNull();
    await waitFor(() => expect(service.atualizarDocumento).toHaveBeenCalledWith("d-t1", { situacao: "entregue" }));

    // o detalhe abre sozinho após o cadastro; deferir deve refletir na hora
    expect(await screen.findByText("Inscrição nº 3")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: /^Deferir$/ }));
    await user.click(await screen.findByRole("button", { name: /^Confirmar$/ }));
    await waitFor(() => expect(service.atualizarCandidato).toHaveBeenCalledWith("novo", expect.objectContaining({ situacao_inscricao: "deferida" })));
    await waitFor(() => expect(screen.queryByRole("button", { name: /^Deferir$/ })).toBeNull());
  });

  it("classificação mostra prévia por curso e exige ação para publicar", async () => {
    const user = userEvent.setup();
    renderPagina("/app/selecao?aba=classificacao");
    expect(await screen.findByText("Prévia da classificação")).toBeTruthy();
    expect(screen.getAllByText("Ana Souza").length).toBeGreaterThan(0);
    // inscrição em análise não concorre
    await user.click(screen.getByText(/fora da disputa/));
    expect(screen.getByText(/Inscrição ainda em análise/)).toBeTruthy();
    expect(screen.getByText("Nenhuma versão salva.")).toBeTruthy();
  });

  it("configuração: links do edital e da CREDE só aceitam https", async () => {
    const user = userEvent.setup();
    const { notify } = await import("../../../utils/notify");
    renderPagina("/app/selecao?aba=configuracao");
    const edital = await screen.findByLabelText("Link do edital");
    await user.type(edital, "http://x.gov.br/edital.pdf");
    await user.click(screen.getAllByRole("button", { name: /Salvar/ })[0]);
    expect(notify.error).toHaveBeenCalledWith("Use um link que comece com https:// no edital e no resultado da CREDE.");
    expect(service.atualizarProcesso).not.toHaveBeenCalled();
    await user.clear(edital);
    await user.type(edital, "https://x.gov.br/edital.pdf");
    await user.type(screen.getByLabelText("Link do resultado da CREDE"), "https://crede.gov.br/r.pdf");
    await user.click(screen.getAllByRole("button", { name: /Salvar/ })[0]);
    await waitFor(() => expect(service.atualizarProcesso).toHaveBeenCalledWith("p1", expect.objectContaining({ edital_url: "https://x.gov.br/edital.pdf", resultado_crede_url: "https://crede.gov.br/r.pdf" })));
  });

  it("configuração exibe vagas do Anexo I", async () => {
    renderPagina("/app/selecao?aba=configuracao");
    expect(await screen.findByText("Cursos e vagas")).toBeTruthy();
    expect(screen.getByLabelText("Vagas Enfermagem Ampla Concorrência — Rede Pública").value).toBe("24");
  });

  it("secretaria opera o módulo sem configurar nem publicar", async () => {
    usuarioAtual = { id: "u5", nome: "Secretária", role_id: 5, escola_id: "esc" };
    snapshots = [{ id: "s1", versao: 1, etapa: "previa", publicada: false, resumo: { aprovados: 1 }, gerada_em: "2026-12-10T10:00:00Z" }];
    renderPagina("/app/selecao?aba=configuracao");
    // a aba de configuração não existe para a secretaria: cai no painel
    expect(await screen.findByText("Situação do processo")).toBeTruthy();
    expect(screen.queryByRole("tab", { name: /Configuração/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Novo processo/ })).toBeNull();
    const user = userEvent.setup();
    await user.click(screen.getByRole("tab", { name: /Classificação/ }));
    expect(await screen.findByText("Versão 1")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Publicar/ })).toBeNull();
    expect(screen.getByRole("button", { name: /Salvar versão/ })).toBeTruthy();
    await user.click(screen.getByRole("tab", { name: /Candidatos/ }));
    expect(await screen.findByRole("button", { name: /Nova inscrição/ })).toBeTruthy();
    snapshots = [];
  });

  it("correlaciona depois, no detalhe da inscrição, e recalcula as notas", async () => {
    candidatos[1] = {
      ...candidatos[1],
      notas: { ...notas(8), HIST: { 6: 8, 7: 8, 8: 8, 9: 8 } },
      notas_historico: { base: notas(8), disciplinas: [{ nome: "Filosofia", destino: null, notas: { 6: null, 7: null, 8: null, 9: 10 } }] },
    };
    const user = userEvent.setup();
    renderPagina("/app/selecao?aba=candidatos");
    expect(await screen.findByText("Correlação de disciplina pendente")).toBeTruthy();
    await user.click(screen.getAllByText("Beto Lima")[0]);
    await user.selectOptions(await screen.findByLabelText("Correspondência de Filosofia"), "HIST");
    await user.click(screen.getByRole("button", { name: /Correlacionar/ }));
    await waitFor(() => expect(service.atualizarCandidato).toHaveBeenCalled());
    const [, dados] = service.atualizarCandidato.mock.calls.at(-1);
    expect(dados.notas_historico.disciplinas[0].destino).toBe("HIST");
    expect(dados.notas.HIST["9"]).toBe(9);
  });
});
