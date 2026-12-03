// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";

let usuarioAtual;
vi.mock("../../../hooks/useAuth", () => ({ useAuth: () => ({ user: usuarioAtual }) }));
vi.mock("../../../hooks/useSchool", () => ({
  useSchool: () => ({ school: { id: "esc", nome: "EEEP Teste" }, schools: [], schoolId: "esc", isGlobalAdmin: false, loading: false }),
}));
vi.mock("../../../utils/notify", () => ({ notify: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() } }));
vi.mock("../../../utils/supabase", () => ({ supabase: {} }));

let equipe;
let dadosAlunos;
vi.mock("../../../services/gestaoService", async () => {
  const real = await vi.importActual("../../../services/gestaoService");
  return {
    ...real,
    carregarEquipe: vi.fn(async () => equipe),
    criarUsuario: vi.fn(async (d) => ({ id: "novo", ...d, created_at: "2026-12-02T10:00:00Z" })),
    atualizarUsuario: vi.fn(async (_id, d) => d),
    excluirUsuario: vi.fn(async () => {}),
    carregarAlunos: vi.fn(async () => dadosAlunos),
    salvarAluno: vi.fn(async ({ id, dados }) => ({ id: id || "a-novo", ...dados })),
    importarAlunos: vi.fn(async (linhas) => linhas.map((l, i) => ({ id: `imp${i}`, status: "normal", ...l }))),
    transferirTurma: vi.fn(async () => {}),
    excluirAlunosDaTurma: vi.fn(async () => {}),
    excluirAluno: vi.fn(async () => {}),
  };
});
const servico = await import("../../../services/gestaoService");
const { Management } = await import("../../../pages/Management");
const { StudentManagement } = await import("../../../pages/StudentManagement");

const naRota = (ui, rota = "/app/gestao") => render(<MemoryRouter initialEntries={[rota]}>{ui}</MemoryRouter>);

beforeEach(() => {
  vi.clearAllMocks();
  usuarioAtual = { id: "dir", nome: "Diretora", email: "dir@escola.br", role_id: 2, escola_id: "esc" };
  equipe = {
    escolas: [{ id: "esc", nome: "EEEP Teste" }],
    usuarios: [
      { id: "dir", nome: "Diretora", email: "dir@escola.br", role_id: 2, escola_id: "esc" },
      { id: "p1", nome: "Ângela Souza", email: "angela@escola.br", role_id: 4, escola_id: "esc", pdt: true },
      { id: "p2", nome: "Bruno Lima", email: "bruno@escola.br", role_id: 4, escola_id: "esc", pdt: false },
      { id: "s1", nome: "Carla", email: "carla@escola.br", role_id: 5, escola_id: "esc" },
    ],
  };
  dadosAlunos = {
    escolas: [{ id: "esc", nome: "EEEP Teste" }],
    turmas: [{ id: "t1", nome: "1º Informática", escola_id: "esc" }, { id: "t2", nome: "2º Informática", escola_id: "esc" }],
    alunos: [
      { id: "a1", nome: "Ana Beatriz", matricula: "100", turma_id: "t1", escola_id: "esc", status: "normal" },
      { id: "a2", nome: "Caio", matricula: "101", turma_id: "t1", escola_id: "esc", status: "suspenso" },
      { id: "a3", nome: "Davi", matricula: "102", turma_id: "t2", escola_id: "esc", status: "normal" },
    ],
  };
});
afterEach(cleanup);

describe("Gestão · Equipe", () => {
  it("mostra as abas, filtra por função e busca sem acento", async () => {
    const user = userEvent.setup();
    naRota(<Management />);
    await screen.findByText("Ângela Souza");
    const abas = screen.getByRole("navigation", { name: "Seções da gestão" });
    expect(within(abas).getAllByRole("link").map((l) => l.textContent)).toEqual(["Equipe", "Alunos", "Portal do aluno", "Site da escola", "Senhas dos alunos"]);
    // Diretor não vê o filtro de Super Admin nem a coluna de escola (uma escola só)
    expect(screen.queryByRole("button", { name: /Administração/ })).toBeNull();
    expect(screen.queryByRole("columnheader", { name: "Escola" })).toBeNull();

    await user.click(screen.getByRole("button", { name: /PDT/ }));
    expect(screen.getByText("Ângela Souza")).toBeTruthy();
    expect(screen.queryByText("Bruno Lima")).toBeNull();
    await user.click(screen.getByRole("button", { name: /PDT/ }));

    await user.type(screen.getByPlaceholderText("Buscar por nome ou e-mail"), "angela");
    expect(screen.getByText("Ângela Souza")).toBeTruthy();
    expect(screen.queryByText("Carla")).toBeNull();
    // a própria pessoa não tem ações
    await user.clear(screen.getByPlaceholderText("Buscar por nome ou e-mail"));
    expect(screen.queryByRole("button", { name: "Editar Diretora" })).toBeNull();
    expect(screen.getByRole("button", { name: "Editar Carla" })).toBeTruthy();
  });

  it("novo usuário: só oferece funções abaixo da sua, PDT só para professor e valida antes de enviar", async () => {
    const user = userEvent.setup();
    naRota(<Management />);
    await screen.findByText("Carla");
    await user.click(screen.getByRole("button", { name: /Novo usuário/ }));
    const dialogo = within(screen.getByRole("dialog"));
    expect(dialogo.queryByText("Escola")).toBeNull();

    await user.click(dialogo.getByRole("button", { name: "Criar usuário" }));
    expect(dialogo.getByRole("alert").textContent).toMatch("Informe o nome");

    await user.type(dialogo.getByPlaceholderText("Ex.: Maria da Silva"), "Nova Professora");
    await user.type(dialogo.getByPlaceholderText("email@escola.ce.gov.br"), "nova@escola.br");
    await user.type(dialogo.getByPlaceholderText("Mínimo de 6 caracteres"), "123");
    await user.click(dialogo.getByText("Escolha a função"));
    const opcoes = screen.getAllByRole("option").map((o) => o.textContent);
    expect(opcoes).toEqual(["Coordenador", "Professor", "Secretaria"]);
    await user.click(screen.getByRole("option", { name: "Professor" }));
    await user.click(dialogo.getByText(/Professor Diretor de Turma/));
    await user.click(dialogo.getByRole("button", { name: "Criar usuário" }));
    expect(dialogo.getByRole("alert").textContent).toMatch("6 caracteres");
    await user.type(dialogo.getByPlaceholderText("Mínimo de 6 caracteres"), "456");
    await user.click(dialogo.getByRole("button", { name: "Criar usuário" }));

    await waitFor(() => expect(servico.criarUsuario).toHaveBeenCalledWith(expect.objectContaining({ nome: "Nova Professora", role_id: "4", pdt: true, escola_id: "esc", password: "123456" })));
    expect(await screen.findByText("Nova Professora")).toBeTruthy();
  });

  it("excluir pede a senha de quem exclui", async () => {
    const user = userEvent.setup();
    naRota(<Management />);
    await user.click(await screen.findByRole("button", { name: "Excluir Bruno Lima" }));
    const dialogo = within(screen.getByRole("dialog"));
    const botao = dialogo.getByRole("button", { name: "Excluir usuário" });
    expect(botao.disabled).toBe(true);
    await user.type(dialogo.getByLabelText(/senha/i), "minhasenha");
    await user.click(botao);
    await waitFor(() => expect(servico.excluirUsuario).toHaveBeenCalledWith("p2", { email: "dir@escola.br", senha: "minhasenha" }));
    await waitFor(() => expect(screen.queryByText("Bruno Lima")).toBeNull());
  });
});

describe("Gestão · Alunos", () => {
  it("lista primeiro, com filtros por turma e situação", async () => {
    const user = userEvent.setup();
    naRota(<StudentManagement />, "/app/gestao/alunos");
    await screen.findByText("Ana Beatriz");
    expect(screen.getAllByRole("row")).toHaveLength(4);
    await user.click(screen.getByRole("button", { name: /Suspenso/ }));
    expect(screen.getByText("Caio")).toBeTruthy();
    expect(screen.queryByText("Ana Beatriz")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Limpar filtros" }));
    await user.type(screen.getByPlaceholderText("Buscar por nome ou matrícula"), "102");
    expect(screen.getByText("Davi")).toBeTruthy();
    expect(screen.queryByText("Caio")).toBeNull();
  });

  it("cadastra um aluno avulso", async () => {
    const user = userEvent.setup();
    naRota(<StudentManagement />, "/app/gestao/alunos");
    await screen.findByText("Ana Beatriz");
    await user.click(screen.getByRole("button", { name: /Novo aluno/ }));
    const dialogo = within(screen.getByRole("dialog"));
    await user.type(dialogo.getByPlaceholderText("Nome do aluno"), "Elisa");
    await user.type(dialogo.getByPlaceholderText("Número de matrícula"), "200");
    await user.click(dialogo.getByRole("button", { name: "Cadastrar aluno" }));
    expect(dialogo.getByRole("alert").textContent).toMatch("Escolha a turma");
    await user.click(dialogo.getByText("Escolha a turma"));
    await user.click(screen.getByRole("option", { name: "2º Informática" }));
    await user.click(dialogo.getByRole("button", { name: "Cadastrar aluno" }));
    await waitFor(() => expect(servico.salvarAluno).toHaveBeenCalledWith(expect.objectContaining({ id: undefined, dados: expect.objectContaining({ nome: "Elisa", matricula: "200", turma_id: "t2", escola_id: "esc" }) })));
    expect(await screen.findByText("Elisa")).toBeTruthy();
  });

  it("importa uma planilha só com nome e matrícula, conferindo antes de gravar", async () => {
    const user = userEvent.setup();
    naRota(<StudentManagement />, "/app/gestao/alunos");
    await screen.findByText("Ana Beatriz");
    await user.click(screen.getByRole("button", { name: /Importar planilha/ }));
    const dialogo = within(screen.getByRole("dialog"));
    await user.click(dialogo.getByText("Escolha a turma"));
    await user.click(screen.getByRole("option", { name: "2º Informática" }));
    const arquivo = new File(["nome;matricula\nFábio;300\nGabi;100\n"], "turma.csv", { type: "text/csv" });
    await user.upload(dialogo.getByLabelText("Arquivo da planilha"), arquivo);
    expect(await dialogo.findByText(/1 aluno\(s\) prontos/)).toBeTruthy();
    expect(dialogo.getByText(/matrícula 100 já está cadastrada/)).toBeTruthy();
    expect(servico.importarAlunos).not.toHaveBeenCalled();
    await user.click(dialogo.getByRole("button", { name: "Importar 1 aluno(s)" }));
    await waitFor(() => expect(servico.importarAlunos).toHaveBeenCalledWith([{ nome: "Fábio", matricula: "300", turma_id: "t2", escola_id: "esc" }]));
    expect(await screen.findByText("Fábio")).toBeTruthy();
  });

  it("transfere a turma inteira pelo menu de mais ações", async () => {
    const user = userEvent.setup();
    naRota(<StudentManagement />, "/app/gestao/alunos");
    await screen.findByText("Ana Beatriz");
    await user.click(screen.getByRole("button", { name: /Mais ações/ }));
    await user.click(screen.getByRole("menuitem", { name: /Transferir turma inteira/ }));
    const dialogo = within(screen.getByRole("dialog"));
    await user.click(dialogo.getByText("Turma de origem"));
    await user.click(screen.getByRole("option", { name: "1º Informática (2)" }));
    await user.click(dialogo.getByText("Turma de destino"));
    await user.click(screen.getByRole("option", { name: "2º Informática (1)" }));
    await user.click(dialogo.getByRole("button", { name: "Transferir 2 aluno(s)" }));
    await waitFor(() => expect(servico.transferirTurma).toHaveBeenCalledWith({ origem: "t1", destino: "t2", escolaId: "esc" }));
  });
});
