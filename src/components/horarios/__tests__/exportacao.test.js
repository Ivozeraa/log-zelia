import { describe, it, expect, vi } from "vitest";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import ExcelJS from "exceljs";

vi.mock("../../../utils/pdfFooterPatch", () => ({ addPdfFooter: vi.fn() }));

import { gerarPdfHorario, gerarExcelHorario, agruparTurmasQuadro, rotuloTurmaQuadro } from "../exportacao";

const turmas = [
  { id: "t1", nome: "1º Enfermagem" },
  { id: "t2", nome: "2º Informática A/B" },
];
const grid = {
  t1: [{ dia: "Segunda-feira", slot: 1, disciplina: "Biologia", professor_nome: "Ana Lima" }],
  t2: [{ dia: "Terça-feira", slot: 2, tipo: "FC", professor_nome: "Bruno" }],
};
const config = { nome: "Horário 2027", ano_letivo: 2027, semestre: 1 };
const bibliotecas = { jsPDF, autoTable };

describe("exportação do horário", () => {
  it("PDF separado: uma página por turma", async () => {
    const doc = await gerarPdfHorario({ mode: "separated", turmaIds: ["t1", "t2"], turmas, grid, config, schoolName: "EEEP", bibliotecas });
    expect(doc.getNumberOfPages()).toBe(2);
  });

  it("PDF unificado: quadro geral em uma única folha A3", async () => {
    const doc = await gerarPdfHorario({ mode: "unified", turmaIds: ["t1", "t2"], turmas, grid, config, schoolName: "EEEP Teste", bibliotecas, emitidoEm: new Date(2027, 0, 30) });
    expect(doc.getNumberOfPages()).toBe(1);
    expect(Math.round(doc.internal.pageSize.getWidth())).toBe(420);
    const conteudo = doc.output();
    expect(conteudo).toContain("EEEP TESTE");
    expect(conteudo).toContain("2027.1");
    expect(conteudo).toContain("30/01/2027");
    expect(conteudo).toContain("BIOLOGIA - ANA");
    expect(conteudo).toContain("FC - BRUNO");
  });

  it("quadro geral: agrupa por curso na ordem do modelo e abrevia a turma", () => {
    const lista = [{ id: "a", nome: "1º Informática" }, { id: "b", nome: "2º Administração" }, { id: "c", nome: "3º Eletrotécnica A" }, { id: "d", nome: "1º Enfermagem" }];
    const grupos = agruparTurmasQuadro(["a", "b", "c", "d"], lista);
    expect(grupos.map((g) => g.curso.key)).toEqual(["adm", "eletro", "enfermagem", "informatica"]);
    expect(grupos[1].turmas[0].rotulo).toBe("3º A");
    expect(rotuloTurmaQuadro("Turma extra")).toBe("Turma extra");
  });

  it("Excel: uma aba por turma, com nome de aba válido e as aulas nas células", async () => {
    const blob = await gerarExcelHorario({ turmaIds: ["t1", "t2"], turmas, grid, ExcelJS });
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(await blob.arrayBuffer());
    expect(wb.worksheets.map((w) => w.name)).toEqual(["1º Enfermagem", "2º Informática A B"]);
    const valores = [];
    wb.worksheets[0].eachRow((row) => valores.push(...row.values.filter(Boolean)));
    expect(valores).toContain("BIOLOGIA - ANA LIMA");
    const valores2 = [];
    wb.worksheets[1].eachRow((row) => valores2.push(...row.values.filter(Boolean)));
    expect(valores2).toContain("FC");
  });
});
