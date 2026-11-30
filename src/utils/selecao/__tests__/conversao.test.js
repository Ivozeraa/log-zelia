import { describe, expect, it } from "vitest";
import { aplicarConversao, destinoSugerido, disciplinasValidas, errosConversao } from "../conversao.js";
import { calcularMedias } from "../regras.js";

describe("conversão de disciplinas do histórico (item 5.1 d)", () => {
  it("sugere o componente de destino pelo nome", () => {
    expect(destinoSugerido("Redação")).toBe("LP");
    expect(destinoSugerido("literatura brasileira")).toBe("LP");
    expect(destinoSugerido("FÍSICA")).toBe("CIE");
    expect(destinoSugerido("Química")).toBe("CIE");
    expect(destinoSugerido("Biologia")).toBe("CIE");
    expect(destinoSugerido("Geometria")).toBe("MAT");
    expect(destinoSugerido("Filosofia")).toBeNull();
  });

  it("Física, Química e Biologia viram a nota de Ciências (média, 2 casas)", () => {
    const { notas, detalhes } = aplicarConversao({}, [
      { nome: "Física", destino: "CIE", notas: { 8: 9 } },
      { nome: "Química", destino: "CIE", notas: { 8: 8 } },
      { nome: "Biologia", destino: "CIE", notas: { 8: 9 } },
    ]);
    expect(notas.CIE["8"]).toBe(8.67);
    expect(detalhes["CIE-8"].valores).toHaveLength(3);
    expect(notas.CIE["9"]).toBeNull();
  });

  it("junta com a nota do próprio componente quando ela existe", () => {
    const { notas, detalhes } = aplicarConversao({ LP: { 6: "8" } }, [{ nome: "Redação", destino: "LP", notas: { 6: "10" } }]);
    expect(notas.LP["6"]).toBe(9);
    expect(detalhes["LP-6"].valores.map((v) => v.origem)).toEqual(["Língua Portuguesa", "Redação"]);
  });

  it("sem conversão, mantém as notas e não gera detalhe", () => {
    const { notas, detalhes } = aplicarConversao({ MAT: { 7: "7,5" } }, []);
    expect(notas.MAT["7"]).toBe(7.5);
    expect(detalhes).toEqual({});
  });

  it("a média geral usa as notas convertidas", () => {
    const { notas } = aplicarConversao({ LP: { 6: 10 } }, [{ nome: "Geometria", destino: "MAT", notas: { 6: 6 } }]);
    expect(calcularMedias(notas).media).toBe(8);
  });

  it("valida e limpa as disciplinas antes de salvar", () => {
    expect(errosConversao([{ nome: "Filosofia", destino: "", notas: { 6: "8" } }])[0]).toMatch(/escolha/);
    expect(errosConversao([{ nome: "Física", destino: "CIE", notas: { 6: "11" } }])[0]).toMatch(/inválida/);
    expect(errosConversao([{ nome: "", destino: "", notas: {} }])).toEqual([]);
    expect(disciplinasValidas([
      { nome: " Física ", destino: "CIE", notas: { 6: "9,5" } },
      { nome: "Vazia", destino: "CIE", notas: {} },
    ])).toEqual([{ nome: "Física", destino: "CIE", notas: { 6: 9.5, 7: null, 8: null, 9: null } }]);
  });
});
