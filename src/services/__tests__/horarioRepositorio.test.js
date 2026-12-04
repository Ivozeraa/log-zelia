import { describe, expect, it, vi } from "vitest";

const rpc = vi.fn();
const del = { eq: vi.fn(() => Promise.resolve({ error: null })) };
vi.mock("../../utils/supabase", () => ({
  supabase: { rpc: (...args) => rpc(...args), from: vi.fn(() => ({ delete: () => del })) },
}));

const { carregarConfiguracao, carregarInicio, montarConfiguracao, montarGrade, payloadConfiguracao, salvarConfiguracao, salvarGrade, excluirConfiguracao } = await import("../horarioRepositorio");

const linhas = {
  config: { id: "cfg", nome: "Horário 2026.1", escola_id: "esc", ano_letivo: 2026, semestre: 1 },
  turmas: [{ id: "ct1", turma_id: "t1" }, { id: "ct2", turma_id: "t2" }],
  areas: [{ id: "a1", nome: "Exatas", base: "comum" }],
  disciplinas: [{ id: "d1", nome: "Matemática", area_id: "a1" }],
  professores: [{ id: "p1", usuario_id: "u1", nome: "Ana", area_id: "a1", max_aulas_consecutivas_default: 3 }],
  vinculos: [{ id: "v1", professor_id: "p1", config_turma_id: "ct2", disciplina_id: "d1", aulas_semanais: 4, max_aulas_consecutivas: 2 }],
  pdt: [{ config_turma_id: "ct1", professor_id: "p1" }],
  folgas: [{ id: "f1", professor_id: "p1", dia_semana: 5 }],
  indisponibilidades: [],
  formacao: [],
};

describe("repositório de horários", () => {
  it("monta a configuração da tela a partir das linhas do banco", () => {
    const config = montarConfiguracao(linhas);
    expect(config.turmas).toEqual(["t1", "t2"]);
    expect(config.configTurmaMap).toEqual({ t1: "ct1", t2: "ct2" });
    expect(config.professorTurmas[0]).toMatchObject({ turma_id: "t2", aulas_semana: 4 });
    expect(config.pdt).toEqual({ t1: "p1" });
    // as 5 áreas fixas sempre existem; a que veio do banco mantém o id
    expect(config.areas).toHaveLength(5);
    expect(config.areas.find((a) => a.nome === "Exatas").id).toBe("a1");
  });

  it("monta a grade salva e acusa aula com referência perdida", () => {
    const config = montarConfiguracao(linhas);
    const grade = montarGrade([
      { config_turma_id: "ct2", dia_semana: 2, aula_numero: 3, professor_id: "p1", disciplina_id: "d1", tipo: "aula" },
      { config_turma_id: "ct1", dia_semana: 1, aula_numero: 6, professor_id: "p1", disciplina_id: null, tipo: "fc" },
      { config_turma_id: "ct2", dia_semana: 3, aula_numero: 1, professor_id: null, disciplina_id: "d1", tipo: "aula" },
    ], config, [{ id: "t1", nome: "1º Informática" }, { id: "t2", nome: "2º Informática" }]);
    expect(grade.schedule[0]).toMatchObject({ turma_id: "t1", tipo: "FC", dia: "Segunda-feira", slot: 6 });
    expect(grade.grid.t2.map((a) => a.disciplina)).toEqual(["Matemática", "Matemática"]);
    expect(grade.validation).toHaveLength(1);
  });

  it("gera o payload da RPC com ids de turma estáveis e sem PDT órfão", () => {
    const config = montarConfiguracao(linhas);
    config.turmas.push("t3");
    config.pdt.t3 = "professor-removido";
    const payload = payloadConfiguracao("cfg", config, () => "ct-novo");
    expect(payload.turmas).toEqual([{ id: "ct1", turma_id: "t1" }, { id: "ct2", turma_id: "t2" }, { id: "ct-novo", turma_id: "t3" }]);
    expect(payload.vinculos[0]).toMatchObject({ config_turma_id: "ct2", aulas_semanais: 4 });
    expect(payload.pdt).toEqual([{ config_turma_id: "ct1", professor_id: "p1" }]);
    expect(payload.formacao).toEqual([]);
  });

  it("salva configuração e grade em uma chamada cada", async () => {
    rpc.mockResolvedValueOnce({ data: "cfg", error: null });
    const payload = payloadConfiguracao("cfg", montarConfiguracao(linhas), () => "x");
    await expect(salvarConfiguracao(payload)).resolves.toBe("cfg");
    expect(rpc).toHaveBeenLastCalledWith("horario_salvar_configuracao", { p_config: expect.not.objectContaining({ configTurmaMap: expect.anything() }) });

    rpc.mockResolvedValueOnce({ data: 2, error: null });
    await salvarGrade("cfg", [
      { turma_id: "t1", dia: "Segunda-feira", slot: 6, professor_id: "p1", disciplina_id: null, tipo: "FC" },
      { turma_id: "t2", dia: "Sexta-feira", slot: 9, professor_id: "p1", disciplina_id: "d1", tipo: "Regular" },
    ]);
    expect(rpc).toHaveBeenLastCalledWith("horario_salvar_grade", {
      p_configuracao_id: "cfg",
      p_aulas: [
        { turma_id: "t1", dia_semana: 1, aula_numero: 6, professor_id: "p1", disciplina_id: null, tipo: "fc" },
        { turma_id: "t2", dia_semana: 5, aula_numero: 9, professor_id: "p1", disciplina_id: "d1", tipo: "aula" },
      ],
    });
  });

  it("propaga o erro do banco e exclui com uma chamada só", async () => {
    rpc.mockResolvedValueOnce({ data: null, error: new Error("Sem permissão") });
    await expect(salvarConfiguracao({ id: "cfg" })).rejects.toThrow("Sem permissão");
    await excluirConfiguracao("cfg");
    expect(del.eq).toHaveBeenCalledWith("id", "cfg");
  });
  it("carregarInicio traz apoio e a configuração montada numa chamada só", async () => {
    const turmas = [{ id: "t1", nome: "1º A" }, { id: "t2", nome: "1º B" }];
    rpc.mockResolvedValueOnce({
      data: {
        escolas: [{ id: "esc", nome: "Zélia" }], turmas, configuracoes: [{ id: "cfg" }], usuarios: [], catalogo: [],
        configuracao: { ...linhas, grade: [{ config_turma_id: "ct2", dia_semana: 1, aula_numero: 1, professor_id: "p1", disciplina_id: "d1", tipo: "aula" }] },
      },
      error: null,
    });
    const r = await carregarInicio({ escolaId: "esc" });
    expect(rpc).toHaveBeenLastCalledWith("horario_carregar_inicio", { p_escola_id: "esc", p_configuracao_id: null });
    expect(r.turmas).toBe(turmas);
    expect(r.carregada.id).toBe("cfg");
    expect(r.carregada.configuracao.turmas).toEqual(["t1", "t2"]);
    expect(r.carregada.grade.grid.t2[0]).toMatchObject({ turma_nome: "1º B", disciplina: "Matemática" });
  });

  it("carregarInicio sem configuração e carregarConfiguracao inexistente", async () => {
    rpc.mockResolvedValueOnce({ data: { escolas: [], turmas: [], configuracoes: [], usuarios: [], catalogo: [], configuracao: null }, error: null });
    expect((await carregarInicio()).carregada).toBeNull();
    rpc.mockResolvedValueOnce({ data: null, error: null });
    await expect(carregarConfiguracao("x", [])).rejects.toThrow("Configuração não encontrada.");
    rpc.mockResolvedValueOnce({ data: { ...linhas, grade: [] }, error: null });
    const r = await carregarConfiguracao("cfg", []);
    expect(rpc).toHaveBeenLastCalledWith("horario_carregar_configuracao", { p_configuracao_id: "cfg" });
    expect(r.grade).toBeNull();
  });
});
