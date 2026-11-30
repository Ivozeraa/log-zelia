import { describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import fixture from "./fixtures/planilha-enf-2026.json";
import { construirPlanilhaCandidatos, construirPlanilhaResultado, construirPdfResultado, construirPdfInscricoes, slugArquivo } from "../exportacao.js";
import { classificar } from "../classificacao.js";
import { MODALIDADES_PADRAO, VAGAS_PADRAO } from "../padrao.js";

const estrutura = {
  cursos: [{ id: "ENF", nome: "Enfermagem", ordem: 1 }],
  modalidades: MODALIDADES_PADRAO,
  vagas: Object.entries(VAGAS_PADRAO).map(([modalidade_codigo, quantidade]) => ({ curso_id: "ENF", modalidade_codigo, quantidade })),
};
const processo = { id: "p", nome: "Seleção 2027", regras: {} };
const candidatos = fixture.candidatos.map((c) => ({ ...c, curso_id: "ENF", situacao_inscricao: "deferida", data_recebimento_documentacao: "2026-12-02" }));
const resultado = classificar({ ...estrutura, candidatos });
const snapshot = { versao: 1, etapa: "previa", publicada: false, regras: resultado.regras, motor_versao: resultado.motor_versao, resultado };

describe("exportação Excel", () => {
  it("candidatos: aba geral + abas por modalidade no layout da planilha", async () => {
    const wb = construirPlanilhaCandidatos({ processo, estrutura, candidatos });
    const nomes = wb.worksheets.map((w) => w.name);
    expect(nomes[0]).toBe("Candidatos");
    expect(nomes).toEqual(expect.arrayContaining(["Enfermagem AMPLA_PUB", "Enfermagem PCD"]));
    const geral = wb.getWorksheet("Candidatos");
    expect(geral.rowCount).toBe(113);
    const aba = wb.getWorksheet("Enfermagem AMPLA_PUB");
    expect(aba.getCell(2, 5).value).toBe("LÍNGUA PORTUGUESA");
    expect(aba.getCell(3, 5).value).toBe("6º");
    expect(aba.getCell(2, 41).value).toBe("PONTOS");
    expect(aba.getCell(2, 42).value).toBe("MÉD FINAL");
    // média exportada = média da planilha original (4 casas)
    const primeira = candidatos.find((c) => c.modalidade_codigo === "AMPLA_PUB");
    expect(aba.getCell(4, 42).value).toBeCloseTo(primeira.media_planilha, 4);
    const buffer = await wb.xlsx.writeBuffer();
    const relido = new ExcelJS.Workbook();
    await relido.xlsx.load(buffer);
    expect(relido.worksheets.length).toBe(wb.worksheets.length);
  });

  it("resultado: resumo + aba do curso com classificados e classificáveis", async () => {
    const wb = construirPlanilhaResultado({ processo, snapshot });
    expect(wb.worksheets.map((w) => w.name)).toEqual(["Resumo", "Enfermagem"]);
    const valores = [];
    wb.getWorksheet("Enfermagem").eachRow((r) => valores.push(r.values.join("|")));
    const texto = valores.join("\n");
    expect(texto).toMatch(/Classificados/);
    expect(texto).toMatch(/Classificáveis \(lista de espera\)/);
    expect(texto).toMatch(/Cotista \(não selecionado na cota\)/);
    expect((await wb.xlsx.writeBuffer()).byteLength).toBeGreaterThan(5000);
  });
});

describe("exportação PDF", () => {
  it("resultado marca prévia não publicada e tem páginas", () => {
    const doc = construirPdfResultado({ processo, snapshot, escolaNome: "EEEP Teste" });
    expect(doc.getNumberOfPages()).toBeGreaterThanOrEqual(2);
    const bytes = doc.output("arraybuffer");
    expect(new TextDecoder().decode(new Uint8Array(bytes).slice(0, 5))).toBe("%PDF-");
  });
  it("relatório de inscrições gera PDF", () => {
    const doc = construirPdfInscricoes({ processo, estrutura, candidatos, classificacao: resultado.candidatos, escolaNome: "EEEP Teste" });
    expect(doc.getNumberOfPages()).toBeGreaterThanOrEqual(2);
  });
  it("nome de arquivo seguro", () => {
    expect(slugArquivo("Seleção 2027 — Enfermagem")).toBe("selecao-2027-enfermagem");
  });
});
