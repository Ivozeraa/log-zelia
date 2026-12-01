// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { useState } from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const atualizar = vi.fn();
vi.mock("../../../services/selecaoService", () => ({
  atualizarCandidato: (...a) => atualizar(...a),
  atualizarDocumento: vi.fn(), excluirCandidato: vi.fn(), listarHistorico: vi.fn(async () => []), marcarTodosDocumentos: vi.fn(),
}));
vi.mock("../../../utils/notify", () => ({ notify: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() } }));

import { CandidatoDetalhe } from "../CandidatoDetalhe";

const base = { id: "c1", processo_id: "p1", numero_inscricao: 7, nome: "Ana", curso_id: "k1", modalidade_codigo: "AMPLA_PUB", situacao_inscricao: "em_analise", notas: {}, notas_historico: {} };
const estrutura = { processo: { regras: {} }, cursos: [{ id: "k1", nome: "Enfermagem" }], modalidades: [{ codigo: "AMPLA_PUB", nome: "Ampla" }], tiposDocumento: [] };

function Tela() {
  const [lista, setLista] = useState([base]);
  const [abertoId, setAbertoId] = useState("c1");
  const det = lista.find((c) => c.id === abertoId) || null;
  return (
    <CandidatoDetalhe open={Boolean(det)} onClose={() => setAbertoId(null)} candidato={det} estrutura={estrutura}
      docInfo={{ situacao: "completa", itens: [], pendentes: 0, correcao: 0 }} calc={{ completo: true, media: 8 }}
      classificacao={{}} onEdit={vi.fn()} onChanged={(c) => setLista((l) => l.map((x) => (x.id === c.id ? c : x)))}
      onDeleted={vi.fn()} onDocsChanged={vi.fn()} />
  );
}

describe("deferir", () => {
  it("defere no primeiro clique e a tela mostra a nova situação", async () => {
    atualizar.mockImplementation(async (id, d) => ({ ...base, ...d }));
    const user = userEvent.setup();
    render(<Tela />);
    await user.click(screen.getByRole("button", { name: /^deferir$/i }));
    const confirmar = await screen.findByRole("button", { name: /^confirmar$/i });
    await user.click(confirmar);
    await waitFor(() => expect(atualizar).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.queryByRole("button", { name: /^deferir$/i })).toBeNull());
    expect(screen.getAllByText(/deferida/i).length).toBeGreaterThan(0);
  });
});
