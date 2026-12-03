// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";

vi.mock("../../../utils/supabase", () => ({ supabase: {}, supabasePublico: {} }));
vi.mock("../../../hooks/useAuth", () => ({ useAuth: () => ({ user: null }) }));
const { StudentDashboard } = await import("../../../pages/StudentDashboard");
const { agruparFrequencia, montarGradeAluno } = await import("../../../services/portalAluno");

const result = {
  aluno: { aluno_id: "a1", aluno_nome: "Maria Clara", matricula: "2026001", turma_nome: "2º Informática", escola_nome: "EEEP Ana Zélia" },
  ocorrencias: [
    { ocorrencia_id: "o1", categoria: "ocorrencia", tipo: "atraso", descricao: "Chegou atrasada", data_ocorrido: "2026-11-10", professor_nome: "Bruno" },
    { ocorrencia_id: "o2", categoria: "suspensao", tipo: "outro", descricao: "Briga", data_ocorrido: "2026-10-01", data_inicio: "2026-10-02", data_fim: "2026-10-03" },
  ],
};

function portalFalso(extra = {}) {
  return {
    horario: vi.fn(async () => [
      { dia: 1, aula: 1, disciplina: "Matemática", professor: "Ana", tipo: "aula", configuracao: "Horário 2026.2" },
      { dia: 1, aula: 7, disciplina: "Formação para a Cidadania", professor: "Bruno", tipo: "fc", configuracao: "Horário 2026.2" },
    ]),
    frequencia: vi.fn(async () => [
      { data: "2026-11-30", tipo: "entrada", registrado_em: "2026-11-30T10:20:00Z", metodo: "facial", saida_antecipada: false },
      { data: "2026-11-30", tipo: "saida", registrado_em: "2026-11-30T16:00:00Z", metodo: "manual", saida_antecipada: true, motivo: "Consulta médica" },
    ]),
    avisos: vi.fn(async () => [{ id: "v1", titulo: "Reunião de pais", conteudo: "Sexta às 18h", inicio_em: "2026-12-01", fim_em: null }]),
    revisoes: vi.fn(async () => [{ id: "r1", ocorrencia_id: "o2", mensagem: "Não participei da briga", status: "recusada", resposta: "Testemunhas confirmaram." }]),
    pedirRevisao: vi.fn(async () => ({ sucesso: true, mensagem: "Pedido enviado." })),
    ...extra,
  };
}

const abrir = (portal) => render(<MemoryRouter><StudentDashboard result={result} portal={portal} onNewConsultation={vi.fn()} onRefresh={vi.fn()} onChangePassword={vi.fn()} onEmailAction={vi.fn(async () => ({ verificado: false, envio_disponivel: true }))} /></MemoryRouter>);
afterEach(cleanup);

describe("Portal do aluno", () => {
  it("mostra a resposta de uma revisão e envia um novo pedido", async () => {
    const user = userEvent.setup();
    const portal = portalFalso();
    abrir(portal);
    expect(await screen.findByText("Revisão recusada")).toBeTruthy();
    expect(screen.getByText(/Testemunhas confirmaram/)).toBeTruthy();
    await user.click(screen.getByRole("button", { name: /Pedir revisão/ }));
    await user.type(screen.getByLabelText(/O que está incorreto/), "Cheguei no horário, o portão estava fechado.");
    await user.click(screen.getByRole("button", { name: "Enviar pedido" }));
    await waitFor(() => expect(portal.pedirRevisao).toHaveBeenCalledWith("o1", "Cheguei no horário, o portão estava fechado."));
    expect(portal.revisoes).toHaveBeenCalledTimes(2);
  });

  it("abas de horário, frequência e avisos carregam ao abrir", async () => {
    const user = userEvent.setup();
    const portal = portalFalso();
    abrir(portal);
    expect(portal.horario).not.toHaveBeenCalled();
    await user.click(screen.getByRole("tab", { name: /Horário/ }));
    expect((await screen.findAllByText("Matemática")).length).toBeGreaterThan(0);
    await user.click(screen.getByRole("tab", { name: /Frequência/ }));
    expect(await screen.findByText(/Saída antecipada · Consulta médica/)).toBeTruthy();
    await user.click(screen.getByRole("tab", { name: /Avisos/ }));
    expect(await screen.findByText("Reunião de pais")).toBeTruthy();
    await user.click(screen.getByRole("tab", { name: /Minha conta/ }));
    expect(screen.getByText("Segurança da conta")).toBeTruthy();
  });

  it("mostra estado vazio quando o horário não foi publicado", async () => {
    const user = userEvent.setup();
    abrir(portalFalso({ horario: vi.fn(async () => []) }));
    await user.click(screen.getByRole("tab", { name: /Horário/ }));
    expect(await screen.findByText("Horário ainda não publicado")).toBeTruthy();
  });

  it("agrupa a frequência por dia e monta a grade", () => {
    const dias = agruparFrequencia([
      { data: "2026-11-29", tipo: "entrada", registrado_em: "2026-11-29T10:00:00Z" },
      { data: "2026-11-30", tipo: "entrada", registrado_em: "2026-11-30T10:30:00Z" },
      { data: "2026-11-30", tipo: "entrada", registrado_em: "2026-11-30T10:10:00Z" },
    ]);
    expect(dias.map((d) => d.data)).toEqual(["2026-11-30", "2026-11-29"]);
    expect(dias[0].entrada).toBe("2026-11-30T10:10:00Z");
    const { grade, aulas } = montarGradeAluno([{ dia: 2, aula: 3, disciplina: "Física" }]);
    expect(grade[2][3].disciplina).toBe("Física");
    expect(aulas).toHaveLength(9);
  });
});
