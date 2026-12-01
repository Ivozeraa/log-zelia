// @vitest-environment jsdom
import { describe, expect, it, vi, afterEach } from "vitest";
import { render, screen, cleanup, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const update = vi.fn();
vi.mock("../../../utils/supabase", () => ({
  supabase: {
    from: () => ({
      update: (payload) => {
        update(payload);
        return { eq: () => ({ select: async () => ({ data: [{ id: "o1", ...payload }], error: null }) }) };
      },
    }),
  },
}));
vi.mock("../../../utils/notify", () => ({ notify: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));
vi.mock("../../../utils/ocorrenciasLista", () => ({ criarNotificacaoSuspensao: vi.fn() }));

import { ModalEditarOcorrencia } from "../ModalEditarOcorrencia";

afterEach(() => { cleanup(); update.mockClear(); });

const ocorrencia = {
  id: "o1", aluno_id: "a1", escola_id: "e1", categoria: "ocorrencia", tipo: "indisciplina",
  descricao: "Conversa em sala", data_ocorrido: "2026-11-30", professor_nome: "Prof. Ana",
};

describe("ModalEditarOcorrencia", () => {
  it("abre com os dados da ocorrência, salva o que mudou e avisa a tela", async () => {
    const user = userEvent.setup();
    const onSalvo = vi.fn();
    render(<ModalEditarOcorrencia aberto ocorrencia={ocorrencia} alunos={[]} user={{ nome: "Diretor" }} onFechar={vi.fn()} onSalvo={onSalvo} />);

    const descricao = screen.getByDisplayValue("Conversa em sala");
    expect(screen.getByDisplayValue("2026-11-30")).toBeTruthy();
    await user.clear(descricao);
    await user.type(descricao, "Uso de celular");
    await user.click(screen.getByRole("button", { name: /salvar alterações/i }));

    await waitFor(() => expect(onSalvo).toHaveBeenCalled());
    expect(update).toHaveBeenCalledWith(expect.objectContaining({
      categoria: "ocorrencia", tipo: "indisciplina", descricao: "Uso de celular",
      data_ocorrido: "2026-11-30", professor_nome: "Prof. Ana", data_inicio: null, data_fim: null,
    }));
    expect(onSalvo).toHaveBeenCalledWith("o1", expect.objectContaining({ descricao: "Uso de celular" }));
  });
});
