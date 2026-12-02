// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";

vi.mock("../../../hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "c1", nome: "Coord", role_id: 3, escola_id: "esc" } }) }));
vi.mock("../../../hooks/useSchool", () => ({ useSchool: () => ({ school: { id: "esc" }, isGlobalAdmin: false, loading: false }) }));
vi.mock("../../../utils/notify", () => ({ notify: { success: vi.fn(), error: vi.fn() } }));
vi.mock("../../../utils/supabase", () => ({ supabase: {} }));
let pedidos;
vi.mock("../../../services/gestaoService", async () => ({
  ...(await vi.importActual("../../../services/gestaoService")),
  listarRevisoes: vi.fn(async () => pedidos),
  listarAvisosAlunos: vi.fn(async () => []),
  responderRevisao: vi.fn(async (id, { status, resposta }) => ({ id, status, resposta, respondido_em: "2026-12-02T12:00:00Z" })),
  salvarAvisoAluno: vi.fn(async (a) => ({ id: "v1", ...a })),
}));
const servico = await import("../../../services/gestaoService");
const { PortalAlunoGestao } = await import("../../../pages/PortalAlunoGestao");

beforeEach(() => {
  vi.clearAllMocks();
  pedidos = [{ id: "r1", status: "pendente", mensagem: "Não fui eu", created_at: "2026-12-01T10:00:00Z", aluno_id: "a1", aluno: { nome: "Maria", matricula: "1", turma: { nome: "2º Info" } }, ocorrencia: { data_ocorrido: "2026-11-30", categoria: "ocorrencia", descricao: "Celular em sala" } }];
});
afterEach(cleanup);

describe("Gestão · Portal do aluno", () => {
  it("responde um pedido de revisão exigindo texto", async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><PortalAlunoGestao /></MemoryRouter>);
    expect(await screen.findByText("Celular em sala")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: /Recusar/ }));
    expect(servico.responderRevisao).not.toHaveBeenCalled();
    await user.type(screen.getByLabelText("Resposta para o aluno"), "O professor confirmou o uso.");
    await user.click(screen.getByRole("button", { name: /Recusar/ }));
    await waitFor(() => expect(servico.responderRevisao).toHaveBeenCalledWith("r1", { status: "recusada", resposta: "O professor confirmou o uso." }));
    expect(await screen.findByText(/Nenhum pedido aguardando resposta/)).toBeTruthy();
  });

  it("cria um aviso para os alunos", async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><PortalAlunoGestao /></MemoryRouter>);
    await screen.findByText("Celular em sala");
    await user.click(screen.getByRole("button", { name: /Novo aviso/ }));
    const dialogo = within(screen.getByRole("dialog"));
    await user.type(dialogo.getByPlaceholderText("Ex.: Reunião de pais na sexta"), "Feira de ciências");
    await user.type(dialogo.getByRole("textbox", { name: "Texto" }), "Dia 10 no ginásio.");
    await user.click(dialogo.getByRole("button", { name: "Salvar aviso" }));
    await waitFor(() => expect(servico.salvarAvisoAluno).toHaveBeenCalledWith(expect.objectContaining({ titulo: "Feira de ciências", conteudo: "Dia 10 no ginásio.", escola_id: "esc", publicado: true })));
  });
});
