import { describe, it, expect, vi } from "vitest";
import { consolidarOcorrencias } from "../disciplinaryMetrics";
import {
  resolveOccurrenceSchoolId,
  scopeOccurrencePayload,
  canAccessOccurrenceSchool,
  buildOccurrenceSchoolFilter,
} from "../occurrenceScope";
import { podeOperarSelecao, podeGerirSelecao } from "../roles";

describe("consolidarOcorrencias", () => {
  it("conta ocorrência + suspensão gerada a partir dela como um único evento", () => {
    const lista = [
      { id: 1, categoria: "ocorrencia" },
      { id: 2, categoria: "suspensao", ocorrencia_origem_id: 1 },
      { id: 3, categoria: "ocorrencia" },
    ];
    expect(consolidarOcorrencias(lista).map((o) => o.id)).toEqual([2, 3]);
  });

  it("compara ids como texto (uuid ou número)", () => {
    const lista = [
      { id: "10", categoria: "ocorrencia" },
      { id: 20, categoria: "suspensao", ocorrencia_origem_id: 10 },
    ];
    expect(consolidarOcorrencias(lista)).toHaveLength(1);
  });

  it("mantém suspensões avulsas e tolera entradas inválidas", () => {
    expect(consolidarOcorrencias([{ id: 5, categoria: "suspensao" }])).toHaveLength(1);
    expect(consolidarOcorrencias(null)).toEqual([]);
    expect(consolidarOcorrencias(undefined)).toEqual([]);
  });
});

describe("escopo de escola das ocorrências", () => {
  it("usuário de escola sempre usa a própria escola, mesmo selecionando outra", () => {
    expect(resolveOccurrenceSchoolId({ selectedSchoolId: "B", schoolId: "A", isGlobalAdmin: false })).toBe("A");
    expect(scopeOccurrencePayload({ escola_id: "B", aluno_id: 1 }, { schoolId: "A", isGlobalAdmin: false }))
      .toEqual({ escola_id: "A", aluno_id: 1 });
  });

  it("administrador global usa a escola selecionada (ou nenhuma)", () => {
    expect(resolveOccurrenceSchoolId({ selectedSchoolId: "B", schoolId: null, isGlobalAdmin: true })).toBe("B");
    expect(resolveOccurrenceSchoolId({ selectedSchoolId: "", schoolId: null, isGlobalAdmin: true })).toBeNull();
  });

  it("bloqueia acesso a ocorrência de outra escola ou sem escola", () => {
    expect(canAccessOccurrenceSchool({ occurrenceSchoolId: "A", schoolId: "A", isGlobalAdmin: false })).toBe(true);
    expect(canAccessOccurrenceSchool({ occurrenceSchoolId: "B", schoolId: "A", isGlobalAdmin: false })).toBe(false);
    expect(canAccessOccurrenceSchool({ occurrenceSchoolId: null, schoolId: "A", isGlobalAdmin: true })).toBe(false);
  });

  it("aplica o filtro de escola na consulta somente quando há escola resolvida", () => {
    const query = { eq: vi.fn(() => "filtrada") };
    expect(buildOccurrenceSchoolFilter(query, { schoolId: "A", isGlobalAdmin: false })).toBe("filtrada");
    expect(query.eq).toHaveBeenCalledWith("escola_id", "A");
    const global = { eq: vi.fn() };
    expect(buildOccurrenceSchoolFilter(global, { isGlobalAdmin: true, selectedSchoolId: "" })).toBe(global);
    expect(global.eq).not.toHaveBeenCalled();
  });
});

describe("permissões da Seleção", () => {
  it("Secretaria opera, mas não gerencia; Professor não acessa", () => {
    expect(podeOperarSelecao({ role_id: 5 })).toBe(true);
    expect(podeGerirSelecao({ role_id: 5 })).toBe(false);
    expect(podeOperarSelecao({ role_id: 4 })).toBe(false);
    expect(podeGerirSelecao({ role_id: 2 })).toBe(true);
  });
});
