// @vitest-environment jsdom
import { describe, expect, it, vi, afterEach } from "vitest";
import { render, screen, cleanup, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Modal } from "../Modal";

vi.mock("../../../utils/supabase", () => ({
  supabase: {
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { nome: "EEEP Teste" } }) }) }) }),
  },
}));

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  document.body.style.overflow = "";
});

describe("Modal", () => {
  it("abre já montado, trava a rolagem e desmonta após a animação de saída", () => {
    vi.useFakeTimers();
    const { rerender } = render(<Modal isOpen title="Teste"><p>conteúdo</p></Modal>);
    expect(screen.getByText("conteúdo")).toBeTruthy();
    expect(document.body.style.overflow).toBe("hidden");

    rerender(<Modal isOpen={false} title="Teste"><p>conteúdo</p></Modal>);
    expect(document.body.style.overflow).toBe("");
    expect(screen.getByText("conteúdo")).toBeTruthy(); // ainda animando a saída
    act(() => { vi.advanceTimersByTime(250); });
    expect(screen.queryByText("conteúdo")).toBeNull();

    rerender(<Modal isOpen title="Teste"><p>conteúdo</p></Modal>);
    expect(screen.getByText("conteúdo")).toBeTruthy();
  });

  it("fechado desde o início não renderiza nada", () => {
    render(<Modal isOpen={false} title="Teste"><p>oculto</p></Modal>);
    expect(screen.queryByText("oculto")).toBeNull();
  });
});

describe("SuspensionDecisionPopup", () => {
  const item = (id, extra = {}) => ({
    occurrence: { id, escola_id: null, professor_nome: "Prof" },
    aluno: { nome: `Aluno ${id}` },
    turma: { nome: "1A" },
    suspensoes: 0,
    ...extra,
  });

  it("reinicia os dias ao passar para a próxima suspensão pendente", async () => {
    const { SuspensionDecisionPopup } = await import("../SuspensionDecisionPopup");
    const user = userEvent.setup();
    const { rerender } = render(<SuspensionDecisionPopup items={[item("a"), item("b")]} />);
    const campo = () => screen.getByRole("spinbutton");
    expect(campo().value).toBe("1");

    await user.clear(campo());
    await user.type(campo(), "4");
    expect(campo().value).toBe("4");

    rerender(<SuspensionDecisionPopup items={[item("a"), item("b")]} />);
    expect(campo().value).toBe("4"); // mesma pendência: mantém o que foi digitado

    rerender(<SuspensionDecisionPopup items={[item("b")]} />);
    expect(campo().value).toBe("1");

    rerender(<SuspensionDecisionPopup items={[item("c", { alreadyApplied: true, days: 3, startDate: "2026-12-01" })]} />);
    expect(campo().value).toBe("3");
  });
});
