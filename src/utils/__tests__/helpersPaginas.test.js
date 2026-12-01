import { describe, it, expect, vi, afterEach } from "vitest";

vi.mock("../supabase", () => ({ supabase: {} }));
vi.mock("../notify", () => ({ notify: { success: vi.fn(), error: vi.fn() } }));

import { parseCsv } from "../alunosArquivos";
import {
  parseDataOcorrido,
  formatData,
  dataDentroDoPeriodo,
  contarSuspensoes,
  ordenarESinalizarSuspensoes,
  resolverEstiloStatus,
} from "../ocorrenciasLista";
import { cellLabel, cellLabelPdf, catalogCourseFromTurma, ruleFor } from "../../components/horarios/config";

afterEach(() => vi.useRealTimers());

describe("importação de alunos (CSV)", () => {
  it("aceita vírgula ou tabulação e cabeçalho fora de ordem", () => {
    const { rows, errors } = parseCsv("matricula\tnome\tturma_id\tescola_id\r\n123\tAna\tt1\te1\n");
    expect(errors).toEqual([]);
    expect(rows).toEqual([{ nome: "Ana", matricula: "123", turma_id: "t1", escola_id: "e1" }]);
  });

  it("aponta cabeçalho inválido, arquivo vazio e linhas incompletas", () => {
    expect(parseCsv("").errors[0]).toMatch(/vazio/);
    expect(parseCsv("nome,matricula\nAna,1").errors[0]).toMatch(/Cabeçalho inválido/);
    const r = parseCsv("nome,matricula,turma_id,escola_id\nAna,1,t,e\nBruno,,t,e\n,,,\n");
    expect(r.rows).toHaveLength(1);
    expect(r.errors).toEqual(["Linha 3: falta o valor de 'matricula'."]);
  });
});

describe("lista de ocorrências", () => {
  it("lê a data sem deslocar pelo fuso horário", () => {
    expect(formatData("2026-03-05")).toBe("05/03/2026");
    expect(formatData("2026-03-05T23:30:00-03:00")).toBe("05/03/2026");
    expect(parseDataOcorrido("")).toBeNull();
    expect(formatData(null)).toBe("—");
  });

  it("filtra por período em relação a hoje", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 2, 10)); // quarta, 02/12/2026
    expect(dataDentroDoPeriodo("2026-12-02", "hoje")).toBe(true);
    expect(dataDentroDoPeriodo("2026-11-29", "semana")).toBe(true); // domingo
    expect(dataDentroDoPeriodo("2026-11-28", "semana")).toBe(false);
    expect(dataDentroDoPeriodo("2026-12-31", "mes")).toBe(true);
    expect(dataDentroDoPeriodo("2025-12-02", "ano")).toBe(false);
    expect(dataDentroDoPeriodo("qualquer", "")).toBe(true);
  });

  it("numera suspensões pela ordem de lançamento, mesmo com data retroativa", () => {
    const lista = [
      { id: "o1", categoria: "ocorrencia", data_aplicacao: "2026-09-01T10:00", data_ocorrido: "2026-09-01" },
      { id: "o2", categoria: "ocorrencia", data_aplicacao: "2026-09-02T10:00", data_ocorrido: "2026-09-02" },
      { id: "o3", categoria: "ocorrencia", data_aplicacao: "2026-09-03T10:00", data_ocorrido: "2026-08-01", descricao: "Briga" },
      { id: "s1", categoria: "suspensao", data_aplicacao: "2026-09-03T11:00", ocorrencia_origem_id: "o3" },
      { id: "o4", categoria: "ocorrencia", data_aplicacao: "2026-10-01T10:00", data_ocorrido: "2026-10-01" },
      { id: "s2", categoria: "suspensao", data_aplicacao: "2026-10-05T10:00" },
    ];
    const r = ordenarESinalizarSuspensoes(lista);
    expect(r.map((o) => o.id)).toEqual(["s2", "o4", "s1", "o3", "o2", "o1"]);
    const s1 = r.find((o) => o.id === "s1");
    expect(s1.suspensaoGerada.numero).toBe(1);
    expect(s1.descricao).toBe("O aluno atingiu 3 ocorrências. Ocorrência que gerou a suspensão: Briga.");
    expect(r.find((o) => o.id === "s2").suspensaoGerada.numero).toBe(2);
    expect(r.find((o) => o.id === "o1").suspensaoGerada).toBeNull();
    expect(contarSuspensoes(lista)).toBe(2);
    expect(contarSuspensoes([])).toBe(0);
  });

  it("destaca aluno suspenso", () => {
    expect(resolverEstiloStatus("Suspenso").bannerLabel).toMatch(/suspenso/);
    expect(resolverEstiloStatus(undefined)).toBeTruthy();
  });
});

describe("horários", () => {
  it("monta o rótulo das células da grade", () => {
    expect(cellLabel(null)).toBe("—");
    expect(cellLabel({ tipo: "FC" })).toBe("FC");
    expect(cellLabel({ disciplina: "Biologia", professor_nome: "Ana Lima" })).toBe("BIOLOGIA - ANA LIMA");
    expect(cellLabelPdf({ tipo: "FC", professor_nome: "Ana Lima" })).toBe("FC - ANA");
  });

  it("identifica o curso pela turma e a regra de FC pela série", () => {
    expect(catalogCourseFromTurma("2º Enfermagem")).toBe("Enfermagem");
    expect(catalogCourseFromTurma("1º Informática A")).toBe("Informática");
    expect(catalogCourseFromTurma("3º Turma X")).toBe("");
    expect(ruleFor({ nome: "Turma sem série" }, 1)).toBeUndefined();
  });
});
