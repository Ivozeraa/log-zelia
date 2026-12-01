import { describe, it, expect, vi } from "vitest";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import ExcelJS from "exceljs";

vi.mock("../../../utils/pdfFooterPatch", () => ({ addPdfFooter: vi.fn() }));

import { gerarPdfHorario, gerarExcelHorario } from "../exportacao";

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

  it("PDF unificado: turmas em sequência na mesma página", async () => {
    const doc = await gerarPdfHorario({ mode: "unified", turmaIds: ["t1", "t2"], turmas, grid, config, schoolName: "EEEP", bibliotecas });
    expect(doc.getNumberOfPages()).toBe(1);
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
