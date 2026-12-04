// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("../../../hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u1", nome: "Coord", role_id: 3, escola_id: "esc" } }) }));
vi.mock("../../../utils/notify", () => ({ notify: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() } }));
vi.mock("../../../hooks/useSchool", () => ({
  useSchool: () => ({ school: { id: "esc", nome: "EEEP Teste" }, schools: [{ id: "esc", nome: "EEEP Teste" }], schoolId: "esc", isGlobalAdmin: false, switchSchool: vi.fn(), loading: false }),
}));
vi.mock("../../../utils/supabase", () => ({ supabase: {} }));

const turmas = [{ id: "t1", nome: "1º Informática", escola_id: "esc" }, { id: "t2", nome: "2º Informática", escola_id: "esc" }];
let base;
vi.mock("../../../services/horarioRepositorio", async () => {
  const real = await vi.importActual("../../../services/horarioRepositorio");
  return {
    ...real,
    carregarInicio: vi.fn(async () => base),
    carregarConfiguracao: vi.fn(),
    salvarConfiguracao: vi.fn(async (payload) => payload.id),
    salvarGrade: vi.fn(async (_id, aulas) => aulas.length),
    excluirConfiguracao: vi.fn(async () => {}),
  };
});
const repo = await import("../../../services/horarioRepositorio");
const { Horarios } = await import("../../../pages/Horarios");

beforeEach(() => {
  base = { carregada: null, escolas: [{ id: "esc", nome: "EEEP Teste" }], turmas, configuracoes: [], usuarios: [{ id: "u9", nome: "Bruno", role_id: 4, escola_id: "esc", pdt: true }], catalogo: [] };
  vi.clearAllMocks();
});
afterEach(cleanup);

describe("página de Horários", () => {
  it("carrega só a escola do usuário e cria uma configuração sem voltar para a etapa 1", async () => {
    const user = userEvent.setup();
    render(<Horarios />);
    await screen.findByText("Módulo de Horários Escolares");
    expect(repo.carregarInicio).toHaveBeenCalledWith({ escolaId: "esc", configuracaoId: null });

    await user.type(screen.getByPlaceholderText("Horário 2026.2"), "Horário 2027.1");
    await user.click(screen.getByRole("button", { name: "Continuar" }));

    await waitFor(() => expect(repo.salvarConfiguracao).toHaveBeenCalledTimes(1));
    const payload = repo.salvarConfiguracao.mock.calls[0][0];
    expect(payload).toMatchObject({ nome: "Horário 2027.1", escola_id: "esc", turmas: [] });
    expect(payload.areas).toHaveLength(5);
    // segue para as turmas e não recarrega a configuração recém-criada do banco
    expect(await screen.findByText("Turmas participantes")).toBeTruthy();
    expect(repo.carregarConfiguracao).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Nova configuração" })).toBeTruthy();
  });

  it("abre a configuração salva com a grade e mostra as aulas na etapa final", async () => {
    const user = userEvent.setup();
    base.configuracoes = [{ id: "cfg", nome: "Horário 2026.1", escola_id: "esc", ano_letivo: 2026, semestre: 1 }];
    const configuracao = repo.montarConfiguracao({
      config: base.configuracoes[0],
      turmas: [{ id: "ct1", turma_id: "t1" }],
      professores: [{ id: "p1", usuario_id: "u9", nome: "Bruno", area_id: "a1" }],
      areas: [{ id: "a1", nome: "Exatas", base: "comum" }],
      disciplinas: [{ id: "d1", nome: "Matemática", area_id: "a1" }],
      vinculos: [{ id: "v1", professor_id: "p1", config_turma_id: "ct1", disciplina_id: "d1", aulas_semanais: 2 }],
      pdt: [{ config_turma_id: "ct1", professor_id: "p1" }],
    });
    const grade = repo.montarGrade([
      { config_turma_id: "ct1", dia_semana: 2, aula_numero: 1, professor_id: "p1", disciplina_id: "d1", tipo: "aula" },
      { config_turma_id: "ct1", dia_semana: 1, aula_numero: 6, professor_id: "p1", disciplina_id: null, tipo: "fc" },
    ], configuracao, turmas);
    base.carregada = { id: "cfg", configuracao, grade };

    render(<Horarios />);
    await screen.findByDisplayValue("Horário 2026.1");
    // a configuração já vem na chamada inicial: nada de segunda leva de requisições
    expect(repo.carregarInicio).toHaveBeenCalledTimes(1);
    expect(repo.carregarConfiguracao).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "7. Revisão e Geração" }));
    expect(screen.getByText("Matemática")).toBeTruthy();
    expect(screen.getByText("Formação para a Cidadania")).toBeTruthy();

    // Gerar: salva a configuração primeiro e depois a grade, uma chamada cada
    await user.click(screen.getByRole("button", { name: /Gerar horário/ }));
    await waitFor(() => expect(repo.salvarGrade).toHaveBeenCalledTimes(1));
    expect(repo.salvarConfiguracao).toHaveBeenCalledTimes(1);
    expect(repo.salvarConfiguracao.mock.invocationCallOrder[0]).toBeLessThan(repo.salvarGrade.mock.invocationCallOrder[0]);
    const [configId, aulas] = repo.salvarGrade.mock.calls[0];
    expect(configId).toBe("cfg");
    expect(aulas.filter((a) => a.tipo === "FC")).toHaveLength(1);
    expect(aulas.filter((a) => a.tipo !== "FC")).toHaveLength(2);
    expect(await screen.findByText(/Grade gerada e salva com sucesso: 3 aulas/)).toBeTruthy();
  });
});
