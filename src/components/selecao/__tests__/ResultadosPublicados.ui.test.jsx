// @vitest-environment jsdom
import { describe, expect, it, vi, afterEach } from "vitest";
import { render, screen, cleanup, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { classificar } from "../../../utils/selecao/classificacao";
import { MODALIDADES_PADRAO, VAGAS_PADRAO } from "../../../utils/selecao/padrao";

vi.mock("../../../utils/notify", () => ({ notify: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() } }));
const carregar = vi.fn();
vi.mock("../../../services/selecaoService", async () => {
  const real = await vi.importActual("../../../services/selecaoService");
  return { ...real, carregarSnapshot: (id) => carregar(id), salvarSnapshot: vi.fn(), publicarSnapshot: vi.fn(), excluirSnapshot: vi.fn() };
});
import { ClassificacaoSelecao } from "../ClassificacaoSelecao";

afterEach(() => { cleanup(); carregar.mockReset(); });

const cursos = [{ id: "ENF", nome: "Enfermagem", ordem: 1 }, { id: "IA", nome: "IA", ordem: 2 }];
const vagas = cursos.flatMap((c) => Object.entries(VAGAS_PADRAO).map(([modalidade_codigo, quantidade]) => ({ curso_id: c.id, modalidade_codigo, quantidade })));
const resultado = classificar({ cursos, modalidades: MODALIDADES_PADRAO, vagas, candidatos: [] });
const estrutura = { processo: { id: "p", escola_id: "esc", regras: {} }, cursos, modalidades: MODALIDADES_PADRAO, vagas };
const snapshots = [
  { id: "v3", versao: 3, etapa: "final", publicada: true, publicada_em: "2026-12-20T12:00:00Z", gerada_em: "2026-12-20T11:00:00Z", resumo: { aprovados: 5 } },
  { id: "v2", versao: 2, etapa: "preliminar", publicada: true, publicada_em: "2026-12-10T12:00:00Z", gerada_em: "2026-12-10T11:00:00Z", resumo: { aprovados: 5 } },
  { id: "v1", versao: 1, etapa: "previa", publicada: false, gerada_em: "2026-12-05T11:00:00Z", resumo: { concorrentes: 3, aprovados: 2 } },
];
const salvoNoBanco = (s) => ({ ...s, regras: resultado.regras, resultado: { cursos: resultado.cursos, candidatos: {}, empates: [] } });

describe("resultados publicados", () => {
  it("exporta preliminar e final separadamente, cada um da sua versão publicada", async () => {
    const user = userEvent.setup();
    const exportar = vi.fn();
    carregar.mockImplementation(async (id) => salvoNoBanco(snapshots.find((s) => s.id === id)));
    render(<ClassificacaoSelecao dados={{ estrutura, previa: { resultado }, snapshots, recarregarSnapshots: vi.fn() }} podeGerir onExportarResultado={exportar} exportando={false} />);

    await user.click(screen.getByRole("button", { name: "PDF do resultado preliminar" }));
    await waitFor(() => expect(exportar).toHaveBeenCalledTimes(1));
    expect(carregar).toHaveBeenCalledWith("v2");
    expect(exportar.mock.calls[0][0]).toMatchObject({ id: "v2", etapa: "preliminar" });
    expect(exportar.mock.calls[0][1]).toBe("pdf");

    await user.click(screen.getByRole("button", { name: "Excel do resultado final" }));
    await waitFor(() => expect(exportar).toHaveBeenCalledTimes(2));
    expect(exportar.mock.calls[1][0]).toMatchObject({ id: "v3", etapa: "final" });
    expect(exportar.mock.calls[1][1]).toBe("excel");

    await user.click(screen.getAllByTitle("Somente Enfermagem")[0]);
    await waitFor(() => expect(exportar).toHaveBeenCalledTimes(3));
    expect(exportar.mock.calls[2][2]).toBe("ENF");
  });

  it("abrir uma versão salva (resumo fora do resultado) não quebra a tela", async () => {
    const user = userEvent.setup();
    const { normalizarSnapshot } = await vi.importActual("../../../services/selecaoService");
    carregar.mockImplementation(async (id) => normalizarSnapshot(salvoNoBanco(snapshots.find((s) => s.id === id))));
    render(<ClassificacaoSelecao dados={{ estrutura, previa: { resultado }, snapshots, recarregarSnapshots: vi.fn() }} podeGerir onExportarResultado={vi.fn()} exportando={false} />);
    await user.click(screen.getAllByRole("button", { name: /Ver/ })[2]);
    expect(await screen.findByText(/Versão 1 — salva para conferência/)).toBeTruthy();
    expect(screen.getByText("concorrendo").previousSibling.textContent).toBe("3");
  });

  it("sem publicação, explica o que falta", () => {
    render(<ClassificacaoSelecao dados={{ estrutura, previa: { resultado }, snapshots: [], recarregarSnapshots: vi.fn() }} podeGerir onExportarResultado={vi.fn()} exportando={false} />);
    expect(screen.getAllByText("não publicado")).toHaveLength(2);
    expect(screen.getByText(/Publique uma versão como resultado final/)).toBeTruthy();
  });
});
