// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";

vi.mock("../../../hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "adm", nome: "Admin", role_id: 1, escola_id: null } }) }));
vi.mock("../../../hooks/useSchool", () => ({ useSchool: () => ({ school: null, isGlobalAdmin: true, loading: false }) }));
vi.mock("../../../utils/notify", () => ({ notify: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() } }));
vi.mock("../../../utils/supabase", () => ({ supabase: {} }));

const plano = (chave, nome) => [{ plano_id: chave, logview_planos: { chave, nome } }];
let escolas;
let usuarios;
vi.mock("../../../services/adminService", async () => {
  const real = await vi.importActual("../../../services/adminService");
  return {
    ...real,
    carregarEscolas: vi.fn(async () => ({ escolas, totalUsuarios: 40, totalAlunos: 900 })),
    criarEscola: vi.fn(async ({ nome, cidade }) => ({ id: "nova", nome, cidade, ativo: true, logview_escola_config: plano("basico", "Básico") })),
    alterarStatusEscola: vi.fn(async () => {}),
    carregarUsuariosPlataforma: vi.fn(async () => ({ usuarios, escolas })),
    atualizarUsuarioPlataforma: vi.fn(async (_u, f) => ({ role_id: Number(f.role_id), escola_id: f.escola_id, pdt: false })),
  };
});
const servico = await import("../../../services/adminService");
const { Admin } = await import("../../../pages/Admin");
const { AdminUsuarios } = await import("../../../pages/AdminUsuarios");
const naRota = (ui, rota) => render(<MemoryRouter initialEntries={[rota]}>{ui}</MemoryRouter>);

beforeEach(() => {
  vi.clearAllMocks();
  escolas = [
    { id: "e1", nome: "EEEP Ana Zélia", cidade: "Milagres", ativo: true, logview_escola_config: plano("profissional", "Profissional") },
    { id: "e2", nome: "EEEP Barbalha", cidade: "Barbalha", ativo: false, logview_escola_config: plano("basico", "Básico") },
  ];
  usuarios = [
    { id: "adm", nome: "Admin", email: "adm@x", role_id: 1, escola_id: null },
    { id: "u1", nome: "Diretora Ana", email: "dir@x", role_id: 2, escola_id: "e1" },
    { id: "u2", nome: "Prof. Bruno", email: "bruno@x", role_id: 4, escola_id: "e2" },
  ];
});
afterEach(cleanup);

describe("Administração · Escolas", () => {
  it("mostra as seis abas, o resumo e filtra por situação e plano", async () => {
    const user = userEvent.setup();
    naRota(<Admin />, "/app/admin");
    await screen.findByText("EEEP Ana Zélia");
    const abas = within(screen.getByRole("navigation", { name: "Seções da administração" })).getAllByRole("link").map((l) => l.textContent);
    expect(abas).toEqual(["Escolas", "Usuários", "Recursos e planos", "Avisos", "Feedbacks", "Auditoria"]);
    expect(screen.getByText("900")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: /Inativas/ }));
    expect(screen.queryByText("EEEP Ana Zélia")).toBeNull();
    expect(screen.getByText("EEEP Barbalha")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: /Inativas/ }));
    await user.click(screen.getByRole("button", { name: /Plano Profissional/ }));
    expect(screen.queryByText("EEEP Barbalha")).toBeNull();
  });

  it("desativar pede confirmação explicando o efeito", async () => {
    const user = userEvent.setup();
    naRota(<Admin />, "/app/admin");
    await screen.findByText("EEEP Ana Zélia");
    await user.click(screen.getByRole("button", { name: "Desativar" }));
    const dialogo = within(screen.getByRole("dialog"));
    expect(dialogo.getByText(/deixa de acessar o sistema/)).toBeTruthy();
    expect(servico.alterarStatusEscola).not.toHaveBeenCalled();
    await user.click(dialogo.getByRole("button", { name: "Desativar escola" }));
    await waitFor(() => expect(servico.alterarStatusEscola).toHaveBeenCalledWith(escolas[0], false));
  });

  it("cadastra uma escola nova", async () => {
    const user = userEvent.setup();
    naRota(<Admin />, "/app/admin");
    await screen.findByText("EEEP Ana Zélia");
    await user.click(screen.getByRole("button", { name: /Nova escola/ }));
    const dialogo = within(screen.getByRole("dialog"));
    await user.type(dialogo.getByPlaceholderText("Ex.: EEEP ..."), "EEEP Nova");
    await user.click(dialogo.getByRole("button", { name: "Cadastrar escola" }));
    await waitFor(() => expect(servico.criarEscola).toHaveBeenCalledWith({ nome: "EEEP Nova", cidade: "" }));
    expect(await screen.findByText("EEEP Nova")).toBeTruthy();
  });
});

describe("Administração · Usuários", () => {
  it("filtra por escola e função e edita pela janela (não edita a si mesmo)", async () => {
    const user = userEvent.setup();
    naRota(<AdminUsuarios />, "/app/admin/usuarios");
    await screen.findByText("Diretora Ana");
    expect(screen.queryByRole("button", { name: "Editar Admin" })).toBeNull();
    await user.click(screen.getByRole("button", { name: /Professores/ }));
    expect(screen.queryByText("Diretora Ana")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Editar Prof. Bruno" }));
    const dialogo = within(screen.getByRole("dialog"));
    await user.click(dialogo.getByRole("button", { name: "Função" }));
    await user.click(screen.getByRole("option", { name: "Coordenador" }));
    await user.click(dialogo.getByRole("button", { name: "Salvar alterações" }));
    await waitFor(() => expect(servico.atualizarUsuarioPlataforma).toHaveBeenCalledWith(usuarios[2], { role_id: "3", escola_id: "e2", pdt: false }));
  });
});
