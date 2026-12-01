import { describe, it, expect, vi } from "vitest";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

vi.mock("../pdfFooterPatch", () => ({ addPdfFooter: vi.fn() }));
vi.mock("../notify", () => ({ notify: { success: vi.fn(), error: vi.fn() } }));

import { montarLinhasRelatorio, montarCsvRelatorio, gerarPdfFichas } from "../relatorioAlunos";

const alunos = [
  { id: "a1", nome: "Ana", matricula: "1", turma_id: "t1", escola_id: "e1", status: "suspenso" },
  { id: "a2", nome: "Bruno", matricula: "2", turma_id: "t1", escola_id: "e1" },
];
const ocorrencias = [
  { aluno_id: "a1", data_ocorrido: "2026-09-01", categoria: "ocorrencia", tipo: "indisciplina", descricao: "Conversa", professor_nome: "Prof" },
  { aluno_id: "a1", data_ocorrido: "2026-09-03", categoria: "suspensao", descricao: "x", ocorrencia_origem_id: "o1" },
];
const nomes = { nomeTurma: () => "1º A", nomeEscola: () => "EEEP" };

describe("relatório de alunos", () => {
  it("uma linha por ocorrência e uma linha para quem não tem nenhuma", () => {
    const rows = montarLinhasRelatorio(alunos, ocorrencias, nomes);
    expect(rows).toHaveLength(3);
    expect(rows[2]).toMatchObject({ aluno_nome: "Bruno", descricao: "Sem ocorrências", status: "normal", turma: "1º A" });
  });

  it("planilha com cabeçalho e uma linha por registro", () => {
    const csv = montarCsvRelatorio(montarLinhasRelatorio(alunos, ocorrencias, nomes)).split("\n");
    expect(csv[0].split("\t")[0]).toBe("aluno_nome");
    expect(csv).toHaveLength(4);
    expect(csv[1]).toContain("Conversa");
  });

  it("PDF com uma ficha por aluno", async () => {
    const rows = montarLinhasRelatorio(alunos, ocorrencias, nomes);
    const doc = await gerarPdfFichas(rows, { bibliotecas: { jsPDF, autoTable } });
    expect(doc.getNumberOfPages()).toBe(2);
  });
});
