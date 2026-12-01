import { describe, it, expect, vi } from "vitest";
import { gerarPdfUsuarios } from "../pdfUsuarios";

describe("gerarPdfUsuarios", () => {
  it("gera o relatório com todas as linhas e o nome da escola no arquivo", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { doc, nomeArquivo } = await gerarPdfUsuarios(
      [
        ["Ana", "ana@x.com", "Professor", "EEEP Ana Zélia", "Sim", "01/12/2026"],
        ["Bruno", "b@x.com", "Secretaria", "EEEP Ana Zélia", "Não", "—"],
      ],
      { salvar: false },
    );
    expect(nomeArquivo).toBe("Relatório de Usuários - EEEP Ana Zélia.pdf");
    expect(doc.lastAutoTable.body).toHaveLength(2);
  });
});
